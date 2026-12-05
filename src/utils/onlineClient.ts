import {
  GAME_VERSION,
  ONLINE_PROTOCOL_VERSION,
  round1,
  round2,
  WS_CLOSE_SERVER_FULL,
  WS_CLOSE_VERSION_MISMATCH,
  type ClientToServerMessage,
  type OnlineChatMessage,
  type OnlineChoppedTree,
  type OnlineOniSnapshot,
  type OnlinePartyInvite,
  type OnlinePartySnapshot,
  type OnlinePlayerProfile,
  type OnlinePlayerSnapshot,
  type OnlinePlayerStateUpdate,
  type OnlineRuinSnapshot,
  type OnlineTickOniDelta,
  type OnlineTickPlayerDelta,
  type OnlineVfxEvent,
  type ServerStatusResponse,
  type ServerToClientMessage,
  type SharedWeatherType,
} from '../shared/onlineProtocol';
import type { SharedRuinId } from '../shared/worldZones';

export type OnlineConnectionStatus =
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'version_mismatch'
  | 'server_full'
  | 'disconnected';

export interface OnlineInitPayload {
  selfId: string;
  resumed?: boolean;
  serverName: string;
  latestVersion: string;
  maxPlayers: number;
  serverTimeMs: number;
  worldClockBaseMs: number;
  weather: SharedWeatherType;
  players: OnlinePlayerSnapshot[];
  parties: OnlinePartySnapshot[];
  ruins: OnlineRuinSnapshot[];
  onis: OnlineOniSnapshot[];
  choppedTrees: OnlineChoppedTree[];
  recentChat: OnlineChatMessage[];
}

export interface OnlineWorldTickPayload {
  tick: number;
  serverTimeMs: number;
  weather: SharedWeatherType;
  players: OnlineTickPlayerDelta[];
  oniSpawns?: OnlineOniSnapshot[];
  onis: OnlineTickOniDelta[];
  oniRemoved?: string[];
}

export interface OnlinePvpDamagedPayload {
  attackerId: string;
  attackerName: string;
  targetId: string;
  damage: number;
  targetHp: number;
  targetMaxHp: number;
  knockbackX: number;
  knockbackZ: number;
  knockedOut: boolean;
  knockoutUntilMs: number;
  heavy: boolean;
  guarded?: boolean;
  style?: string | null;
}

export interface OnlineOniRewardPayload {
  oniId: string;
  oniName: string;
  isRuinBoss: boolean;
  ruinId?: SharedRuinId;
  expReward: number;
  powerLevel: number;
  participantCount: number;
  partyShared: boolean;
  killedByName: string;
}

export interface OnlineClientCallbacks {
  onStatusChange?: (status: OnlineConnectionStatus, detail?: string) => void;
  onConnectionResumed?: () => void;
  onInit?: (payload: OnlineInitPayload) => void;
  onWorldTick?: (payload: OnlineWorldTickPayload) => void;
  onPlayerJoined?: (player: OnlinePlayerSnapshot, onlineCount: number) => void;
  onPlayerLeft?: (playerId: string, onlineCount: number) => void;
  onPlayerState?: (playerId: string, state: OnlinePlayerStateUpdate) => void;
  onPlayerProfile?: (playerId: string, profile: OnlinePlayerProfile) => void;
  onVfxEvent?: (event: OnlineVfxEvent) => void;
  onPvpDamaged?: (payload: OnlinePvpDamagedPayload) => void;
  onPvpRecovered?: (payload: {
    playerId: string;
    hp: number;
    maxHp: number;
    shieldUntilMs: number;
  }) => void;
  onPvpBlocked?: (reason: string, message: string) => void;
  onOniReward?: (payload: OnlineOniRewardPayload) => void;
  onRuinUpdate?: (ruin: OnlineRuinSnapshot) => void;
  onTreeUpdate?: (payload: {
    treeId: string;
    chopped: boolean;
    fallDirYaw: number;
    respawnAtMs: number;
    byPlayerId?: string;
  }) => void;
  onPartySync?: (parties: OnlinePartySnapshot[]) => void;
  onPartyInvite?: (invite: OnlinePartyInvite) => void;
  onPartyNotice?: (message: string) => void;
  onChatMessage?: (message: OnlineChatMessage) => void;
  onPingUpdate?: (rttMs: number) => void;
  onVersionMismatch?: (requiredVersion: string, message: string) => void;
  onServerFull?: (onlineCount: number, maxPlayers: number, message: string) => void;
}

const CLIENT_PING_INTERVAL_MS = 4_000;
const CLIENT_WATCHDOG_TIMEOUT_MS = 11_500;
const CLIENT_CONNECT_TIMEOUT_MS = 8_000;
const CLIENT_MAX_VOLATILE_BUFFERED_BYTES = 48 * 1024;

export async function fetchOnlineServerStatus(): Promise<ServerStatusResponse> {
  const params = new URLSearchParams({
    clientVersion: GAME_VERSION,
    protocolVersion: String(ONLINE_PROTOCOL_VERSION),
  });
  const response = await fetch(`/api/server/status?${params.toString()}`, {
    method: 'GET',
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`Status HTTP ${response.status}`);
  }
  return (await response.json()) as ServerStatusResponse;
}

function buildWebSocketUrl(): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws/online`;
}

export class OnlineMultiplayerClient {
  private ws: WebSocket | null = null;
  private disposed = false;
  private blockedByVersion = false;
  private blockedByServerFull = false;
  private reconnectAttempts = 0;
  private reconnectTimer: number | null = null;
  private pingTimer: number | null = null;
  private connectTimeoutTimer: number | null = null;
  private pendingStateFlushTimer: number | null = null;
  private lastServerMessageAtMs = 0;
  private unansweredPings = 0;
  private sessionToken: string | null = null;
  private lastStateSentAt = 0;
  private lastSentAction = 'idle';
  private lastSentCombatSig = '';
  private lastSentMoveFlagSig = '';
  private lastSentSkillSig = '';
  private lastSentX = NaN;
  private lastSentY = NaN;
  private lastSentZ = NaN;
  private lastSentYaw = NaN;
  private lastSentHp = -1;
  private bestRttMs = Infinity;
  private lastServerTick = 0;

  private currentProfile: OnlinePlayerProfile;
  private currentState: OnlinePlayerStateUpdate;
  private readonly callbacks: OnlineClientCallbacks;

  public selfId: string | null = null;
  public serverClockOffsetMs = 0;
  public rttMs = 0;

  private readonly handleBrowserOnline = () => {
    if (this.disposed || this.blockedByVersion || this.blockedByServerFull) return;
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      this.reconnectNow();
    } else {
      this.sendRaw({ type: 'ping', clientTimeMs: Date.now() });
    }
  };

  private readonly handleBrowserOffline = () => {
    if (this.disposed || this.blockedByVersion || this.blockedByServerFull) return;
    this.callbacks.onStatusChange?.('reconnecting', 'Sem conexão de rede...');
  };

  private readonly handleVisibilityChange = () => {
    if (this.disposed || this.blockedByVersion || this.blockedByServerFull) return;
    if (document.visibilityState === 'visible') {
      this.callbacks.onConnectionResumed?.();
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
        this.reconnectNow();
      } else if (Date.now() - this.lastServerMessageAtMs > CLIENT_WATCHDOG_TIMEOUT_MS) {
        this.forceResetAndReconnect();
      } else {
        this.sendRaw({ type: 'ping', clientTimeMs: Date.now() });
        this.sendState(this.currentState, true);
      }
    }
  };

  constructor(
    initialProfile: OnlinePlayerProfile,
    initialState: OnlinePlayerStateUpdate,
    callbacks: OnlineClientCallbacks
  ) {
    this.currentProfile = initialProfile;
    this.currentState = initialState;
    this.callbacks = callbacks;

    window.addEventListener('online', this.handleBrowserOnline);
    window.addEventListener('offline', this.handleBrowserOffline);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
  }

  public getEstimatedServerNowMs(): number {
    return Date.now() + this.serverClockOffsetMs;
  }

  public reconnectNow() {
    if (this.disposed || this.blockedByVersion) return;
    this.blockedByServerFull = false;
    this.reconnectAttempts = 0;
    this.forceResetAndReconnect(true);
  }

  public connect() {
    if (this.disposed || this.blockedByVersion || this.blockedByServerFull) return;
    this.clearTimers();
    this.selfId = null;

    if (this.ws) {
      const stale = this.ws;
      this.ws = null;
      try {
        stale.close(1000, 'Reconnecting');
      } catch {
        // ignore
      }
    }

    this.callbacks.onStatusChange?.(
      this.reconnectAttempts > 0 ? 'reconnecting' : 'connecting'
    );

    let ws: WebSocket;
    try {
      ws = new WebSocket(buildWebSocketUrl());
    } catch {
      this.scheduleReconnect();
      return;
    }

    this.ws = ws;
    this.lastServerMessageAtMs = Date.now();
    this.lastServerTick = 0;

    // Abort stalled handshake attempts cleanly so mobile/proxy networks recover fast
    this.connectTimeoutTimer = window.setTimeout(() => {
      if (this.disposed || this.ws !== ws) return;
      if (ws.readyState === WebSocket.CONNECTING || !this.selfId) {
        this.forceResetAndReconnect();
      }
    }, CLIENT_CONNECT_TIMEOUT_MS);

    ws.addEventListener('open', () => {
      if (this.disposed || this.ws !== ws) {
        ws.close();
        return;
      }
      this.reconnectAttempts = 0;
      this.unansweredPings = 0;
      this.lastServerMessageAtMs = Date.now();
      this.sendRaw({
        type: 'join',
        clientVersion: GAME_VERSION,
        protocolVersion: ONLINE_PROTOCOL_VERSION,
        ...(this.sessionToken ? { resumeToken: this.sessionToken } : {}),
        profile: this.currentProfile,
        state: this.currentState,
      });

      this.pingTimer = window.setInterval(() => {
        if (this.disposed || this.ws !== ws) return;
        if (ws.readyState !== WebSocket.OPEN) return;
        const silenceMs = Date.now() - this.lastServerMessageAtMs;
        if (this.unansweredPings >= 2 || silenceMs > CLIENT_WATCHDOG_TIMEOUT_MS) {
          // Silent half-open TCP socket or missed consecutive pongs -> force fast clean reconnect
          this.forceResetAndReconnect();
          return;
        }
        this.unansweredPings += 1;
        this.sendRaw({ type: 'ping', clientTimeMs: Date.now() });
      }, CLIENT_PING_INTERVAL_MS);
    });

    ws.addEventListener('message', (event) => {
      if (this.disposed || this.ws !== ws) return;
      const nowLocal = Date.now();
      this.lastServerMessageAtMs = nowLocal;

      let msg: ServerToClientMessage;
      try {
        msg = JSON.parse(String(event.data)) as ServerToClientMessage;
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;

      switch (msg.type) {
        case 'init':
          if (this.connectTimeoutTimer !== null) {
            window.clearTimeout(this.connectTimeoutTimer);
            this.connectTimeoutTimer = null;
          }
          this.selfId = msg.selfId;
          this.sessionToken = msg.sessionToken;
          this.unansweredPings = 0;
          this.bestRttMs = Infinity;
          this.lastServerTick = 0;
          this.lastSentX = NaN;
          this.serverClockOffsetMs = msg.serverTimeMs - nowLocal;
          this.callbacks.onStatusChange?.('connected');
          this.callbacks.onConnectionResumed?.();
          this.callbacks.onInit?.({
            selfId: msg.selfId,
            resumed: msg.resumed,
            serverName: msg.serverName,
            latestVersion: msg.latestVersion,
            maxPlayers: msg.maxPlayers,
            serverTimeMs: msg.serverTimeMs,
            worldClockBaseMs: msg.worldClockBaseMs,
            weather: msg.weather,
            players: msg.players,
            parties: msg.parties,
            ruins: msg.ruins,
            onis: msg.onis,
            choppedTrees: msg.choppedTrees,
            recentChat: msg.recentChat,
          });
          // Immediate ping pair for fast accurate RTT & NTP clock calibration
          this.sendRaw({ type: 'ping', clientTimeMs: Date.now() });
          break;
        case 'world:tick':
          this.unansweredPings = 0;
          if (typeof msg.tick === 'number' && msg.tick <= this.lastServerTick) {
            return;
          }
          if (typeof msg.tick === 'number') {
            this.lastServerTick = msg.tick;
          }
          this.callbacks.onWorldTick?.({
            tick: msg.tick,
            serverTimeMs: msg.serverTimeMs,
            weather: msg.weather,
            players: msg.players,
            oniSpawns: msg.oniSpawns,
            onis: msg.onis,
            oniRemoved: msg.oniRemoved,
          });
          break;
        case 'player:joined':
          this.callbacks.onPlayerJoined?.(msg.player, msg.onlineCount);
          break;
        case 'player:left':
          this.callbacks.onPlayerLeft?.(msg.playerId, msg.onlineCount);
          break;
        case 'player:state':
          this.callbacks.onPlayerState?.(msg.playerId, msg.state);
          break;
        case 'player:profile':
          this.callbacks.onPlayerProfile?.(msg.playerId, msg.profile);
          break;
        case 'vfx:event':
          this.callbacks.onVfxEvent?.(msg.event);
          break;
        case 'pvp:damaged':
          this.callbacks.onPvpDamaged?.({
            attackerId: msg.attackerId,
            attackerName: msg.attackerName,
            targetId: msg.targetId,
            damage: msg.damage,
            targetHp: msg.targetHp,
            targetMaxHp: msg.targetMaxHp,
            knockbackX: msg.knockbackX,
            knockbackZ: msg.knockbackZ,
            knockedOut: msg.knockedOut,
            knockoutUntilMs: msg.knockoutUntilMs,
            heavy: msg.heavy,
            guarded: msg.guarded,
            style: msg.style,
          });
          break;
        case 'pvp:recovered':
          this.callbacks.onPvpRecovered?.({
            playerId: msg.playerId,
            hp: msg.hp,
            maxHp: msg.maxHp,
            shieldUntilMs: msg.shieldUntilMs,
          });
          break;
        case 'pvp:blocked':
          this.callbacks.onPvpBlocked?.(msg.reason, msg.message);
          break;
        case 'oni:reward':
          this.callbacks.onOniReward?.({
            oniId: msg.oniId,
            oniName: msg.oniName,
            isRuinBoss: msg.isRuinBoss,
            ruinId: msg.ruinId,
            expReward: msg.expReward,
            powerLevel: msg.powerLevel,
            participantCount: msg.participantCount,
            partyShared: msg.partyShared,
            killedByName: msg.killedByName,
          });
          break;
        case 'ruin:update':
          this.callbacks.onRuinUpdate?.(msg.ruin);
          break;
        case 'tree:update':
          this.callbacks.onTreeUpdate?.({
            treeId: msg.treeId,
            chopped: msg.chopped,
            fallDirYaw: msg.fallDirYaw,
            respawnAtMs: msg.respawnAtMs,
            byPlayerId: msg.byPlayerId,
          });
          break;
        case 'party:sync':
          this.callbacks.onPartySync?.(msg.parties);
          break;
        case 'party:invite':
          this.callbacks.onPartyInvite?.(msg.invite);
          break;
        case 'party:notice':
          this.callbacks.onPartyNotice?.(msg.message);
          break;
        case 'chat:message':
          this.callbacks.onChatMessage?.(msg.message);
          break;
        case 'pong': {
          this.unansweredPings = 0;
          const sampleRtt = Math.max(1, Math.min(4_000, nowLocal - msg.clientTimeMs));
          this.rttMs =
            this.rttMs === 0 ? sampleRtt : Math.round(this.rttMs * 0.72 + sampleRtt * 0.28);
          // Minimum-RTT NTP offset filtering: reject transient latency spikes so interpolation clock never drifts
          if (sampleRtt < this.bestRttMs) {
            this.bestRttMs = sampleRtt;
          } else {
            this.bestRttMs = this.bestRttMs * 0.96 + sampleRtt * 0.04;
          }
          if (sampleRtt <= this.bestRttMs * 1.75 + 35) {
            const targetOffset = msg.serverTimeMs + sampleRtt * 0.5 - nowLocal;
            const offsetDiff = Math.abs(targetOffset - this.serverClockOffsetMs);
            const alpha = offsetDiff > 250 ? 0.45 : 0.18;
            this.serverClockOffsetMs =
              this.serverClockOffsetMs * (1 - alpha) + targetOffset * alpha;
          }
          this.callbacks.onPingUpdate?.(this.rttMs);
          break;
        }
        case 'version_mismatch':
          this.blockedByVersion = true;
          this.callbacks.onStatusChange?.('version_mismatch', msg.message);
          this.callbacks.onVersionMismatch?.(msg.requiredVersion, msg.message);
          break;
        case 'server_full':
          this.blockedByServerFull = true;
          this.callbacks.onStatusChange?.('server_full', msg.message);
          this.callbacks.onServerFull?.(msg.onlineCount, msg.maxPlayers, msg.message);
          break;
        default:
          break;
      }
    });

    ws.addEventListener('close', (event) => {
      if (this.ws === ws) {
        this.ws = null;
        this.selfId = null;
      }
      this.clearConnectionTimers();
      if (this.disposed) return;

      if (event.code === WS_CLOSE_VERSION_MISMATCH) {
        this.blockedByVersion = true;
        this.callbacks.onStatusChange?.(
          'version_mismatch',
          'O modo online exige a versão mais recente do jogo.'
        );
        return;
      }
      if (event.code === WS_CLOSE_SERVER_FULL) {
        this.blockedByServerFull = true;
        this.callbacks.onStatusChange?.(
          'server_full',
          'O servidor único está lotado no momento.'
        );
        return;
      }
      if (!this.blockedByVersion && !this.blockedByServerFull) {
        this.scheduleReconnect();
      }
    });

    ws.addEventListener('error', () => {
      // Browser fires 'close' immediately after 'error'
    });
  }

  public sendState(state: OnlinePlayerStateUpdate, force = false) {
    const hasSkill = Boolean(state.skillStyle && state.skillForm && state.skillForm > 0);
    const quantized: OnlinePlayerStateUpdate = {
      x: round2(state.x),
      y: round2(state.y),
      z: round2(state.z),
      yaw: round2(state.yaw),
      vx: round1(state.vx),
      vy: round1(state.vy),
      vz: round1(state.vz),
      forwardSpeed: round1(state.forwardSpeed),
      isGrounded: state.isGrounded,
      isSprinting: state.isSprinting,
      isBreathing: state.isBreathing,
      isGuarding: state.isGuarding,
      isKatanaSheathed: state.isKatanaSheathed,
      actionState: state.actionState,
      comboStep: state.comboStep,
      hp: Math.round(state.hp),
      maxHp: Math.round(state.maxHp),
      ...(hasSkill
        ? {
            skillStyle: state.skillStyle,
            skillForm: Math.round(state.skillForm!),
            skillProg: Math.max(0, Math.min(100, Math.round(state.skillProg ?? 0))),
          }
        : {}),
    };
    this.currentState = quantized;
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.selfId) return;

    // Client-side upload backpressure guard: never pile up stale movement frames
    if (!force && this.ws.bufferedAmount > CLIENT_MAX_VOLATILE_BUFFERED_BYTES) return;

    const now = performance.now();
    const combatSig = `${quantized.isBreathing ? 1 : 0}${quantized.isGuarding ? 1 : 0}${quantized.isKatanaSheathed ? 1 : 0}${quantized.comboStep}`;
    const moveFlagSig = `${quantized.isGrounded ? 1 : 0}${quantized.isSprinting ? 1 : 0}`;
    const skillSig = hasSkill ? `${quantized.skillStyle}:${quantized.skillForm}` : '';
    const combatTransition =
      quantized.actionState !== this.lastSentAction ||
      combatSig !== this.lastSentCombatSig ||
      skillSig !== this.lastSentSkillSig;
    const moveFlagChanged = moveFlagSig !== this.lastSentMoveFlagSig;
    const hpChanged = Math.abs(quantized.hp - this.lastSentHp) >= 2;
    const moved =
      Number.isNaN(this.lastSentX) ||
      Math.abs(quantized.x - this.lastSentX) > 0.025 ||
      Math.abs(quantized.y - this.lastSentY) > 0.025 ||
      Math.abs(quantized.z - this.lastSentZ) > 0.025 ||
      Math.abs(quantized.yaw - this.lastSentYaw) > 0.03;

    // 16ms floor on combat/skill/stance transitions, 35ms on ground/sprint flag changes, 20 Hz active, 1500ms stationary keepalive
    const minInterval = combatTransition
      ? 16
      : moveFlagChanged
        ? 35
        : moved || hpChanged || hasSkill
          ? 50
          : 1500;
    const elapsed = now - this.lastStateSentAt;
    if (!force && elapsed < minInterval) {
      // Trailing-edge flush: never drop rapid 1-frame combat transitions (parry, roll, slash, guard break)
      if (combatTransition && this.pendingStateFlushTimer === null) {
        this.pendingStateFlushTimer = window.setTimeout(() => {
          this.pendingStateFlushTimer = null;
          if (!this.disposed) {
            this.sendState(this.currentState, true);
          }
        }, Math.max(4, Math.ceil(minInterval - elapsed)));
      }
      return;
    }

    if (this.pendingStateFlushTimer !== null) {
      window.clearTimeout(this.pendingStateFlushTimer);
      this.pendingStateFlushTimer = null;
    }

    this.lastStateSentAt = now;
    this.lastSentAction = quantized.actionState;
    this.lastSentCombatSig = combatSig;
    this.lastSentMoveFlagSig = moveFlagSig;
    this.lastSentSkillSig = skillSig;
    this.lastSentX = quantized.x;
    this.lastSentY = quantized.y;
    this.lastSentZ = quantized.z;
    this.lastSentYaw = quantized.yaw;
    this.lastSentHp = quantized.hp;

    this.sendRaw({ type: 'state', state: quantized }, true);
  }

  public sendProfile(profile: OnlinePlayerProfile) {
    this.currentProfile = profile;
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.selfId) return;
    this.sendRaw({ type: 'profile', profile });
  }

  public sendVfx(event: Omit<OnlineVfxEvent, 'sourceId'>) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.selfId) return;
    if (this.ws.bufferedAmount > CLIENT_MAX_VOLATILE_BUFFERED_BYTES) return;
    this.sendRaw(
      {
        type: 'vfx',
        event: {
          ...event,
          x: round2(event.x),
          y: round2(event.y),
          z: round2(event.z),
          yaw: round2(event.yaw),
          ...(typeof event.durationSec === 'number'
            ? { durationSec: round2(event.durationSec) }
            : {}),
        },
      },
      true
    );
  }

  public sendPvpAttack(payload: {
    targetId: string;
    damage: number;
    knockbackX: number;
    knockbackZ: number;
    heavy: boolean;
    style?: string | null;
    formIndex?: number;
  }) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.selfId) return;
    this.sendRaw({
      type: 'pvp:attack',
      targetId: payload.targetId,
      damage: Math.round(payload.damage),
      knockbackX: round2(payload.knockbackX),
      knockbackZ: round2(payload.knockbackZ),
      heavy: payload.heavy,
      style: payload.style,
      formIndex: payload.formIndex,
    });
  }

  public sendOniHit(payload: {
    oniId: string;
    damage: number;
    postureDamage: number;
    heavy: boolean;
    knockbackX: number;
    knockbackZ: number;
  }) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.selfId) return;
    this.sendRaw({
      type: 'oni:hit',
      oniId: payload.oniId,
      damage: Math.round(payload.damage),
      postureDamage: Math.round(payload.postureDamage),
      heavy: payload.heavy,
      knockbackX: round2(payload.knockbackX),
      knockbackZ: round2(payload.knockbackZ),
    });
  }

  public sendOniExecute(oniId: string) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.selfId) return;
    this.sendRaw({ type: 'oni:execute', oniId });
  }

  public sendRuinChestOpen(ruinId: SharedRuinId, chestId: string) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.selfId) return;
    this.sendRaw({ type: 'ruin:chest_open', ruinId, chestId });
  }

  public sendTreeChop(treeId: string, fallDirYaw: number, felled: boolean) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.selfId) return;
    this.sendRaw({
      type: 'tree:chop',
      treeId,
      fallDirYaw: round2(fallDirYaw),
      felled,
    });
  }

  public createParty() {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.selfId) return;
    this.sendRaw({ type: 'party:create' });
  }

  public inviteToParty(targetPlayerId: string) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.selfId) return;
    this.sendRaw({ type: 'party:invite', targetPlayerId });
  }

  public respondPartyInvite(inviteId: string, accept: boolean) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.selfId) return;
    this.sendRaw({ type: 'party:respond', inviteId, accept });
  }

  public leaveParty() {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.selfId) return;
    this.sendRaw({ type: 'party:leave' });
  }

  public kickFromParty(targetPlayerId: string) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.selfId) return;
    this.sendRaw({ type: 'party:kick', targetPlayerId });
  }

  public sendChat(text: string): boolean {
    const trimmed = text.trim();
    if (!trimmed || !this.ws || this.ws.readyState !== WebSocket.OPEN || !this.selfId) {
      return false;
    }
    this.sendRaw({ type: 'chat', text: trimmed.slice(0, 160) });
    return true;
  }

  public disconnect() {
    this.disposed = true;
    this.clearTimers();
    window.removeEventListener('online', this.handleBrowserOnline);
    window.removeEventListener('offline', this.handleBrowserOffline);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    if (this.ws) {
      try {
        this.ws.close(1000, 'Client left online world');
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.selfId = null;
    this.sessionToken = null;
    this.callbacks.onStatusChange?.('disconnected');
  }

  private sendRaw(msg: ClientToServerMessage, volatile = false) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    if (volatile && this.ws.bufferedAmount > CLIENT_MAX_VOLATILE_BUFFERED_BYTES) return;
    try {
      this.ws.send(JSON.stringify(msg));
    } catch {
      // ignore
    }
  }

  private forceResetAndReconnect(immediate = false) {
    if (this.disposed || this.blockedByVersion || this.blockedByServerFull) return;
    this.clearTimers();
    if (this.ws) {
      const dead = this.ws;
      this.ws = null;
      try {
        dead.close(4000, 'Watchdog reconnect');
      } catch {
        // ignore
      }
    }
    this.selfId = null;
    if (immediate) {
      this.connect();
    } else {
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect() {
    if (this.disposed || this.blockedByVersion || this.blockedByServerFull) return;
    if (this.reconnectTimer !== null) return;
    this.reconnectAttempts += 1;
    const baseDelay = Math.min(6_000, 650 * Math.pow(1.45, this.reconnectAttempts - 1));
    // Jittered backoff prevents synchronized reconnect spikes across players
    const jitteredDelay = Math.round(baseDelay * (0.85 + Math.random() * 0.3));
    this.callbacks.onStatusChange?.('reconnecting');
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, jitteredDelay);
  }

  private clearConnectionTimers() {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.connectTimeoutTimer !== null) {
      window.clearTimeout(this.connectTimeoutTimer);
      this.connectTimeoutTimer = null;
    }
    if (this.pendingStateFlushTimer !== null) {
      window.clearTimeout(this.pendingStateFlushTimer);
      this.pendingStateFlushTimer = null;
    }
  }

  private clearTimers() {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.clearConnectionTimers();
  }
}
