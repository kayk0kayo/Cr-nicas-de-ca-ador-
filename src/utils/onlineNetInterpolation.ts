/**
 * Zero-GC Snapshot Interpolation, Adaptive Jitter Delay & Dead-Reckoning Engine
 * for smooth 3D WebSocket multiplayer movement (players & shared Onis).
 *
 * Implements industry-standard Valve/SnapNet snapshot buffering:
 * - Pre-allocated fixed-size circular buffers (no per-tick allocations)
 * - Adaptive interpolation delay that expands under network jitter and contracts when stable
 * - Velocity-informed cubic Hermite interpolation for continuous motion
 * - Clamped, damped short dead-reckoning during minor packet delays (prevents rubber-banding)
 */

export interface RemotePlayerSample {
  timeMs: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  vx: number;
  vy: number;
  vz: number;
  forwardSpeed: number;
  isGrounded: boolean;
}

export interface RemotePlayerSampleOut {
  x: number;
  y: number;
  z: number;
  yaw: number;
  vx: number;
  vy: number;
  vz: number;
  forwardSpeed: number;
  isGrounded: boolean;
  snapped: boolean;
  extrapolating: boolean;
}

export interface RemoteOniSample {
  timeMs: number;
  x: number;
  z: number;
  yaw: number;
}

export interface RemoteOniSampleOut {
  x: number;
  z: number;
  yaw: number;
  snapped: boolean;
}

const PLAYER_BUF_SIZE = 10;
const ONI_BUF_SIZE = 8;
const SNAP_TELEPORT_DIST_SQ = 24 * 24;
const MAX_EXTRAPOLATION_SEC = 0.145;

export function shortestAngleDelta(from: number, to: number): number {
  let diff = to - from;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export function lerpAngle(a: number, b: number, t: number): number {
  return a + shortestAngleDelta(a, b) * t;
}

function hermite1D(p0: number, v0: number, p1: number, v1: number, dtSec: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  const h00 = 2 * t3 - 3 * t2 + 1;
  const h10 = t3 - 2 * t2 + t;
  const h01 = -2 * t3 + 3 * t2;
  const h11 = t3 - t2;
  return h00 * p0 + h10 * dtSec * v0 + h01 * p1 + h11 * dtSec * v1;
}

/**
 * Dynamically adapts interpolation delay based on observed arrival jitter of 20 Hz ticks.
 * Keeps movement responsive (~72ms delay) on clean links and smoothly buffers spikes up to ~185ms.
 */
export class AdaptiveInterpClock {
  private lastArrivalLocalMs = 0;
  private lastTickServerMs = 0;
  private jitterEwmaMs = 8;
  public currentDelayMs = 82;

  public reset() {
    this.lastArrivalLocalMs = 0;
    this.lastTickServerMs = 0;
    this.jitterEwmaMs = 8;
    this.currentDelayMs = 82;
  }

  public recordTickArrival(serverTimeMs: number, localNowMs: number) {
    if (this.lastArrivalLocalMs > 0 && serverTimeMs > this.lastTickServerMs) {
      const localDelta = localNowMs - this.lastArrivalLocalMs;
      const serverDelta = serverTimeMs - this.lastTickServerMs;
      // Ignore massive pauses (e.g., background tab sleep > 1.5s)
      if (localDelta > 0 && localDelta < 1500 && serverDelta > 0 && serverDelta < 1500) {
        const instantJitter = Math.abs(localDelta - serverDelta);
        // Fast attack on jitter spikes, gentle decay when network stabilizes
        const alpha = instantJitter > this.jitterEwmaMs ? 0.24 : 0.06;
        this.jitterEwmaMs = this.jitterEwmaMs * (1 - alpha) + instantJitter * alpha;
      }
    }
    this.lastArrivalLocalMs = localNowMs;
    this.lastTickServerMs = serverTimeMs;

    // Target delay = 1.28 tick intervals (64ms) + 2.1x smoothed jitter, clamped [68, 185]ms
    const targetDelay = Math.max(68, Math.min(185, 64 + this.jitterEwmaMs * 2.1));
    const blend = targetDelay > this.currentDelayMs ? 0.18 : 0.05;
    this.currentDelayMs += (targetDelay - this.currentDelayMs) * blend;
  }

  public getRenderServerTimeMs(estimatedServerNowMs: number): number {
    return estimatedServerNowMs - this.currentDelayMs;
  }
}

export class RemotePlayerInterpBuffer {
  private readonly samples: RemotePlayerSample[];
  private head = 0; // Index of oldest valid sample
  private count = 0;
  private lastPushedTimeMs = -Infinity;

  constructor(
    x: number,
    y: number,
    z: number,
    yaw: number,
    timeMs: number,
    isGrounded = true
  ) {
    this.samples = new Array<RemotePlayerSample>(PLAYER_BUF_SIZE);
    for (let i = 0; i < PLAYER_BUF_SIZE; i++) {
      this.samples[i] = {
        timeMs: 0,
        x: 0,
        y: 0,
        z: 0,
        yaw: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        forwardSpeed: 0,
        isGrounded: true,
      };
    }
    this.reset(x, y, z, yaw, timeMs, isGrounded);
  }

  public reset(
    x: number,
    y: number,
    z: number,
    yaw: number,
    timeMs: number,
    isGrounded = true
  ) {
    this.head = 0;
    this.count = 1;
    this.lastPushedTimeMs = timeMs;
    const s = this.samples[0];
    s.timeMs = timeMs;
    s.x = x;
    s.y = y;
    s.z = z;
    s.yaw = yaw;
    s.vx = 0;
    s.vy = 0;
    s.vz = 0;
    s.forwardSpeed = 0;
    s.isGrounded = isGrounded;
  }

  public push(
    timeMs: number,
    x: number,
    y: number,
    z: number,
    yaw: number,
    vx: number,
    vy: number,
    vz: number,
    forwardSpeed: number,
    isGrounded: boolean
  ) {
    if (this.count > 0 && timeMs <= this.lastPushedTimeMs) {
      // Update latest sample in-place if same timestamp arrived
      if (timeMs === this.lastPushedTimeMs) {
        const latestIdx = (this.head + this.count - 1) % PLAYER_BUF_SIZE;
        const s = this.samples[latestIdx];
        s.x = x;
        s.y = y;
        s.z = z;
        s.yaw = yaw;
        s.vx = vx;
        s.vy = vy;
        s.vz = vz;
        s.forwardSpeed = forwardSpeed;
        s.isGrounded = isGrounded;
      }
      return;
    }

    // Detect huge teleport/respawn gap and flush stale history immediately
    if (this.count > 0) {
      const latestIdx = (this.head + this.count - 1) % PLAYER_BUF_SIZE;
      const prev = this.samples[latestIdx];
      const dx = x - prev.x;
      const dy = y - prev.y;
      const dz = z - prev.z;
      if (dx * dx + dy * dy + dz * dz > SNAP_TELEPORT_DIST_SQ) {
        this.reset(x, y, z, yaw, timeMs, isGrounded);
        return;
      }
    }

    let writeIdx: number;
    if (this.count < PLAYER_BUF_SIZE) {
      writeIdx = (this.head + this.count) % PLAYER_BUF_SIZE;
      this.count += 1;
    } else {
      writeIdx = this.head;
      this.head = (this.head + 1) % PLAYER_BUF_SIZE;
    }

    const s = this.samples[writeIdx];
    s.timeMs = timeMs;
    s.x = x;
    s.y = y;
    s.z = z;
    s.yaw = yaw;
    s.vx = vx;
    s.vy = vy;
    s.vz = vz;
    s.forwardSpeed = forwardSpeed;
    s.isGrounded = isGrounded;
    this.lastPushedTimeMs = timeMs;
  }

  public sample(renderTimeMs: number, out: RemotePlayerSampleOut): boolean {
    if (this.count === 0) return false;

    const oldest = this.samples[this.head];
    const newest = this.samples[(this.head + this.count - 1) % PLAYER_BUF_SIZE];

    // Before oldest sample: hold oldest
    if (this.count === 1 || renderTimeMs <= oldest.timeMs) {
      out.x = oldest.x;
      out.y = oldest.y;
      out.z = oldest.z;
      out.yaw = oldest.yaw;
      out.vx = oldest.vx;
      out.vy = oldest.vy;
      out.vz = oldest.vz;
      out.forwardSpeed = oldest.forwardSpeed;
      out.isGrounded = oldest.isGrounded;
      out.snapped = false;
      out.extrapolating = false;
      return true;
    }

    // Beyond newest sample: short velocity-damped dead-reckoning (capped at 145ms)
    if (renderTimeMs >= newest.timeMs) {
      const rawExtraSec = (renderTimeMs - newest.timeMs) / 1000;
      const extraSec = Math.min(MAX_EXTRAPOLATION_SEC, rawExtraSec);
      // Exponential velocity decay integral so entity decelerates smoothly instead of stopping dead or overshooting
      const decayFactor = extraSec > 0 ? (1 - Math.exp(-5.0 * extraSec)) / 5.0 : 0;
      const velDecay = Math.exp(-5.0 * extraSec);
      out.x = newest.x + newest.vx * decayFactor;
      out.y = newest.isGrounded ? newest.y : newest.y + newest.vy * decayFactor;
      out.z = newest.z + newest.vz * decayFactor;
      out.yaw = newest.yaw;
      out.vx = rawExtraSec > 0.35 ? 0 : newest.vx * velDecay;
      out.vy = newest.isGrounded || rawExtraSec > 0.35 ? 0 : newest.vy * velDecay;
      out.vz = rawExtraSec > 0.35 ? 0 : newest.vz * velDecay;
      out.forwardSpeed = rawExtraSec > 0.35 ? 0 : newest.forwardSpeed * Math.exp(-3.5 * extraSec);
      out.isGrounded = newest.isGrounded;
      out.snapped = false;
      out.extrapolating = rawExtraSec > 0.01;
      return true;
    }

    // Find bracketing pair [s0, s1] such that s0.timeMs <= renderTimeMs <= s1.timeMs
    let s0 = oldest;
    let s1 = newest;
    for (let i = 0; i < this.count - 1; i++) {
      const a = this.samples[(this.head + i) % PLAYER_BUF_SIZE];
      const b = this.samples[(this.head + i + 1) % PLAYER_BUF_SIZE];
      if (renderTimeMs >= a.timeMs && renderTimeMs <= b.timeMs) {
        s0 = a;
        s1 = b;
        break;
      }
    }

    const spanMs = Math.max(1, s1.timeMs - s0.timeMs);
    const t = Math.max(0, Math.min(1, (renderTimeMs - s0.timeMs) / spanMs));
    const dtSec = spanMs / 1000;

    const dx = s1.x - s0.x;
    const dy = s1.y - s0.y;
    const dz = s1.z - s0.z;
    const segDistSq = dx * dx + dy * dy + dz * dz;

    // Teleport/snap safeguard
    if (segDistSq > SNAP_TELEPORT_DIST_SQ) {
      out.x = s1.x;
      out.y = s1.y;
      out.z = s1.z;
      out.yaw = s1.yaw;
      out.vx = s1.vx;
      out.vy = s1.vy;
      out.vz = s1.vz;
      out.forwardSpeed = s1.forwardSpeed;
      out.isGrounded = s1.isGrounded;
      out.snapped = true;
      out.extrapolating = false;
      return true;
    }

    // Use cubic Hermite on short continuous segments (< 350ms) when velocities are consistent,
    // preventing overshoot by clamping velocities against chord length
    const maxV = Math.max(18, (Math.sqrt(segDistSq) / Math.max(0.02, dtSec)) * 1.4);
    const useHermite = dtSec <= 0.35 && segDistSq > 0.0004;
    if (useHermite) {
      const v0x = Math.max(-maxV, Math.min(maxV, s0.vx));
      const v1x = Math.max(-maxV, Math.min(maxV, s1.vx));
      const v0z = Math.max(-maxV, Math.min(maxV, s0.vz));
      const v1z = Math.max(-maxV, Math.min(maxV, s1.vz));
      out.x = hermite1D(s0.x, v0x, s1.x, v1x, dtSec, t);
      out.z = hermite1D(s0.z, v0z, s1.z, v1z, dtSec, t);
    } else {
      out.x = s0.x + dx * t;
      out.z = s0.z + dz * t;
    }

    // Parabolic cubic Hermite on Y while airborne so remote jumps & falls arc smoothly
    if ((!s0.isGrounded || !s1.isGrounded) && dtSec <= 0.35) {
      const maxVy = Math.max(22, (Math.abs(dy) / Math.max(0.02, dtSec)) * 1.5);
      const v0y = Math.max(-maxVy, Math.min(maxVy, s0.vy));
      const v1y = Math.max(-maxVy, Math.min(maxVy, s1.vy));
      out.y = hermite1D(s0.y, v0y, s1.y, v1y, dtSec, t);
    } else {
      out.y = s0.y + dy * t;
    }

    out.yaw = lerpAngle(s0.yaw, s1.yaw, t);
    out.vx = s0.vx + (s1.vx - s0.vx) * t;
    out.vy = s0.vy + (s1.vy - s0.vy) * t;
    out.vz = s0.vz + (s1.vz - s0.vz) * t;
    out.forwardSpeed = s0.forwardSpeed + (s1.forwardSpeed - s0.forwardSpeed) * t;
    out.isGrounded = t < 0.5 ? s0.isGrounded : s1.isGrounded;
    out.snapped = false;
    out.extrapolating = false;
    return true;
  }
}

export class RemoteOniInterpBuffer {
  private readonly samples: RemoteOniSample[];
  private head = 0;
  private count = 0;
  private lastPushedTimeMs = -Infinity;

  constructor(x: number, z: number, yaw: number, timeMs: number) {
    this.samples = new Array<RemoteOniSample>(ONI_BUF_SIZE);
    for (let i = 0; i < ONI_BUF_SIZE; i++) {
      this.samples[i] = { timeMs: 0, x: 0, z: 0, yaw: 0 };
    }
    this.reset(x, z, yaw, timeMs);
  }

  public reset(x: number, z: number, yaw: number, timeMs: number) {
    this.head = 0;
    this.count = 1;
    this.lastPushedTimeMs = timeMs;
    const s = this.samples[0];
    s.timeMs = timeMs;
    s.x = x;
    s.z = z;
    s.yaw = yaw;
  }

  public push(timeMs: number, x: number, z: number, yaw: number) {
    if (this.count > 0 && timeMs <= this.lastPushedTimeMs) {
      if (timeMs === this.lastPushedTimeMs) {
        const latestIdx = (this.head + this.count - 1) % ONI_BUF_SIZE;
        const s = this.samples[latestIdx];
        s.x = x;
        s.z = z;
        s.yaw = yaw;
      }
      return;
    }

    if (this.count > 0) {
      const latestIdx = (this.head + this.count - 1) % ONI_BUF_SIZE;
      const prev = this.samples[latestIdx];
      const dx = x - prev.x;
      const dz = z - prev.z;
      if (dx * dx + dz * dz > SNAP_TELEPORT_DIST_SQ) {
        this.reset(x, z, yaw, timeMs);
        return;
      }
    }

    let writeIdx: number;
    if (this.count < ONI_BUF_SIZE) {
      writeIdx = (this.head + this.count) % ONI_BUF_SIZE;
      this.count += 1;
    } else {
      writeIdx = this.head;
      this.head = (this.head + 1) % ONI_BUF_SIZE;
    }

    const s = this.samples[writeIdx];
    s.timeMs = timeMs;
    s.x = x;
    s.z = z;
    s.yaw = yaw;
    this.lastPushedTimeMs = timeMs;
  }

  public sample(renderTimeMs: number, out: RemoteOniSampleOut): boolean {
    if (this.count === 0) return false;
    const oldest = this.samples[this.head];
    const newest = this.samples[(this.head + this.count - 1) % ONI_BUF_SIZE];

    if (this.count === 1 || renderTimeMs <= oldest.timeMs) {
      out.x = oldest.x;
      out.z = oldest.z;
      out.yaw = oldest.yaw;
      out.snapped = false;
      return true;
    }

    if (renderTimeMs >= newest.timeMs) {
      // Short linear velocity continuation from last two samples (capped at 100ms)
      if (this.count >= 2) {
        const prev = this.samples[(this.head + this.count - 2) % ONI_BUF_SIZE];
        const spanSec = Math.max(0.025, (newest.timeMs - prev.timeMs) / 1000);
        const extraSec = Math.min(0.1, (renderTimeMs - newest.timeMs) / 1000);
        const decay = (1 - Math.exp(-6.0 * extraSec)) / 6.0;
        const vx = Math.max(-14, Math.min(14, (newest.x - prev.x) / spanSec));
        const vz = Math.max(-14, Math.min(14, (newest.z - prev.z) / spanSec));
        out.x = newest.x + vx * decay;
        out.z = newest.z + vz * decay;
      } else {
        out.x = newest.x;
        out.z = newest.z;
      }
      out.yaw = newest.yaw;
      out.snapped = false;
      return true;
    }

    let s0 = oldest;
    let s1 = newest;
    for (let i = 0; i < this.count - 1; i++) {
      const a = this.samples[(this.head + i) % ONI_BUF_SIZE];
      const b = this.samples[(this.head + i + 1) % ONI_BUF_SIZE];
      if (renderTimeMs >= a.timeMs && renderTimeMs <= b.timeMs) {
        s0 = a;
        s1 = b;
        break;
      }
    }

    const spanMs = Math.max(1, s1.timeMs - s0.timeMs);
    const t = Math.max(0, Math.min(1, (renderTimeMs - s0.timeMs) / spanMs));
    const dx = s1.x - s0.x;
    const dz = s1.z - s0.z;
    if (dx * dx + dz * dz > SNAP_TELEPORT_DIST_SQ) {
      out.x = s1.x;
      out.z = s1.z;
      out.yaw = s1.yaw;
      out.snapped = true;
      return true;
    }
    out.x = s0.x + dx * t;
    out.z = s0.z + dz * t;
    out.yaw = lerpAngle(s0.yaw, s1.yaw, t);
    out.snapped = false;
    return true;
  }
}
