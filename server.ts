import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import {
  clampFinite,
  GAME_VERSION,
  isValidRuinId,
  MAX_ONLINE_PLAYERS,
  MIN_ONLINE_PLAYERS,
  ONLINE_PROTOCOL_VERSION,
  ONLINE_SERVER_ID,
  ONLINE_SERVER_NAME,
  packPlayerFlags,
  PVP_KNOCKOUT_DURATION_MS,
  PVP_RECOVERY_SHIELD_MS,
  round1,
  round2,
  sanitizeOnlineProfile,
  sanitizeOnlineState,
  sanitizePlainText,
  sanitizeSafeId,
  sanitizeVfxEvent,
  TREE_RESPAWN_DURATION_MS,
  WS_CLOSE_INVALID_HANDSHAKE,
  WS_CLOSE_SERVER_FULL,
  WS_CLOSE_VERSION_MISMATCH,
  type ClientToServerMessage,
  type OnlineChatMessage,
  type OnlineChoppedTree,
  type OnlineOniSnapshot,
  type OnlinePartyInvite,
  type OnlinePartySnapshot,
  type OnlinePlayerSnapshot,
  type OnlineRuinSnapshot,
  type OnlineTickOniDelta,
  type OnlineTickPlayerDelta,
  type OnlineVfxEvent,
  type ServerStatusResponse,
  type ServerToClientMessage,
  type SharedOniTier,
  type SharedWeatherType,
} from './src/shared/onlineProtocol.ts';
import {
  computeOnlineWorldCycle,
  getSharedRuinRankSpec,
  isInsideSafeVillageZone,
  isValidWildOniSpawnPoint,
  rollSharedRuinRank,
  SHARED_RUIN_CONFIGS,
  SHARED_RUIN_ENCOUNTER_RESET_MS,
  SHARED_RUIN_RANK_ROTATION_MS,
  type SharedRuinId,
} from './src/shared/worldZones.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolveServerPort(isProd: boolean): number {
  const portFlagIdx = process.argv.indexOf('--port');
  if (portFlagIdx !== -1 && process.argv[portFlagIdx + 1]) {
    const cliPort = Number(process.argv[portFlagIdx + 1]);
    if (Number.isInteger(cliPort) && cliPort > 0 && cliPort < 65536) {
      return cliPort;
    }
  }
  if (isProd && process.env.PORT) {
    const envPort = Number(process.env.PORT);
    if (Number.isInteger(envPort) && envPort > 0 && envPort < 65536) {
      return envPort;
    }
  }
  return 3000;
}

const IS_PROD = process.env.NODE_ENV === 'production';
const PORT = resolveServerPort(IS_PROD);

// Authoritative latest version required by the single online server.
const REQUIRED_GAME_VERSION = GAME_VERSION;

// Single authoritative server world clock anchor so Day/Night & Weather align across online players.
const WORLD_CLOCK_BASE_MS = Date.now();
const MAX_CHAT_HISTORY = 40;
const MAX_WS_PAYLOAD_BYTES = 16 * 1024;
const HEARTBEAT_INTERVAL_MS = 10_000;
const CLIENT_STALE_TIMEOUT_MS = 26_000;
const WORLD_TICK_MS = 50; // 20 Hz batched authoritative world tick
const MAX_VOLATILE_BUFFERED_BYTES = 32 * 1024; // Drop stale volatile ticks/VFX if client socket backs up
const CRITICAL_BUFFERED_BYTES = 256 * 1024;
const MAX_BACKED_UP_MS = 8_000;

// Spatial interest management radii (meters)
const PLAYER_INTEREST_RADIUS = 215;
const ONI_INTEREST_RADIUS = 195;
const ONI_GRID_CELL_SIZE = 260; // >= ONI_INTEREST_RADIUS so 3x3 cell neighborhood covers full radius
const VFX_INTEREST_RADIUS = 145;
const TREE_INTEREST_RADIUS = 200;
const ONI_POSTURE_BREAK_DURATION_MS = 4_500;

// Non-burst per-socket cooldowns (ms)
const MIN_PROFILE_INTERVAL_MS = 320;
const MIN_CHAT_INTERVAL_MS = 1_050;
const MIN_TREE_CHOP_INTERVAL_MS = 100;
const MIN_PARTY_ACTION_INTERVAL_MS = 240;
const MAX_PENDING_HANDSHAKES = 48;
const SESSION_RESUME_WINDOW_MS = 12_000;
const MAX_DISCONNECTED_SESSIONS = 64;

interface TokenBucket {
  tokens: number;
  maxTokens: number;
  refillPerSec: number;
  lastRefillMs: number;
}

function createTokenBucket(maxTokens: number, refillPerSec: number, now: number): TokenBucket {
  return { tokens: maxTokens, maxTokens, refillPerSec, lastRefillMs: now };
}

function consumeToken(bucket: TokenBucket, now: number, cost = 1): boolean {
  const elapsedSec = Math.max(0, (now - bucket.lastRefillMs) / 1000);
  if (elapsedSec > 0) {
    bucket.tokens = Math.min(bucket.maxTokens, bucket.tokens + elapsedSec * bucket.refillPerSec);
    bucket.lastRefillMs = now;
  }
  if (bucket.tokens < cost) return false;
  bucket.tokens -= cost;
  return true;
}

interface ConnectedClient {
  id: string;
  sessionToken: string;
  ws: WebSocket;
  snapshot: OnlinePlayerSnapshot;
  lastHeartbeatAt: number;
  lastStateAt: number;
  lastProfileAt: number;
  lastChatAt: number;
  lastPvpBlockNoticeAt: number;
  lastTreeChopAt: number;
  lastPartyActionAt: number;
  stateBucket: TokenBucket;
  vfxBucket: TokenBucket;
  pvpBucket: TokenBucket;
  oniHitBucket: TokenBucket;
  knownOniIds: Set<string>;
  lastSentOniSig: Map<string, string>;
  lastSentPlayerSig: Map<string, string>;
  needsFullBaseline: boolean;
  backedUpSinceMs: number;
}

interface ServerOniEntity {
  snapshot: OnlineOniSnapshot;
  homeX: number;
  homeZ: number;
  speed: number;
  patrolAngle: number;
  stateEndsAtMs: number;
  attackCooldownUntilMs: number;
  lastSunVfxAtMs: number;
  postureDecayAccum: number;
  sunDamageAccum: number;
  /** Tracks active combat participants (playerId -> cumulative damage dealt) for fair XP sharing */
  contributors: Map<string, number>;
}

interface ServerPartyRecord {
  id: string;
  leaderId: string;
  memberIds: Set<string>;
  createdAt: number;
}

interface ServerPartyInviteRecord {
  invite: OnlinePartyInvite;
  targetPlayerId: string;
  createdAt: number;
}

let pendingHandshakes = 0;
let serverTickCounter = 0;
let currentWeather: SharedWeatherType = 'clear';
let nextWeatherChangeMs = Date.now() + 105_000;
let lastWildSpawnAtMs = 0;

interface DisconnectedSessionRecord {
  oldPlayerId: string;
  partyId: string | null;
  wasPartyLeader: boolean;
  soloParty: boolean;
  expiresAtMs: number;
}

// Single authoritative room for the entire game
const onlineClients = new Map<string, ConnectedClient>();
const disconnectedSessions = new Map<string, DisconnectedSessionRecord>();
const recentChat: OnlineChatMessage[] = [];
const parties = new Map<string, ServerPartyRecord>();
const pendingInvites = new Map<string, ServerPartyInviteRecord>();
const sharedOnis = new Map<string, ServerOniEntity>();
const choppedTrees = new Map<string, OnlineChoppedTree>();
const sharedRuins = new Map<SharedRuinId, OnlineRuinSnapshot>();

// Reusable zero-GC scratch containers for the 20 Hz authoritative world tick
interface TickPlayerEntry {
  client: ConnectedClient;
  delta: OnlineTickPlayerDelta;
  sig: string;
}
interface TickOniEntry {
  full: OnlineOniSnapshot;
  delta: OnlineTickOniDelta;
  sig: string;
}
const allOniScratch: ServerOniEntity[] = [];
const allPlayerEntriesScratch: TickPlayerEntry[] = [];
const oniSpatialGrid = new Map<string, TickOniEntry[]>();
const oniCellArrayPool: TickOniEntry[][] = [];
const nearbyPlayersScratch: OnlineTickPlayerDelta[] = [];
const oniSpawnsScratch: OnlineOniSnapshot[] = [];
const nearbyOnisScratch: OnlineTickOniDelta[] = [];
const oniRemovedScratch: string[] = [];
const currentlyInRangeScratch = new Set<string>();

function oniCellKey(cx: number, cz: number): string {
  return `${cx},${cz}`;
}

// Initialize all 6 shared Ruins deterministically on startup
function initSharedRuins(now: number) {
  for (const cfg of SHARED_RUIN_CONFIGS) {
    sharedRuins.set(cfg.id, {
      ruinId: cfg.id,
      currentRank: rollSharedRuinRank(),
      nextRankChangeAt: now + SHARED_RUIN_RANK_ROTATION_MS,
      bossDefeated: false,
      openedChestIds: [],
      nextResetAt: now + SHARED_RUIN_ENCOUNTER_RESET_MS,
      cycleEpoch: 1,
    });
  }
}
initSharedRuins(Date.now());

function distSqXZ(ax: number, az: number, bx: number, bz: number): number {
  const dx = ax - bx;
  const dz = az - bz;
  return dx * dx + dz * dz;
}

function sendJson(ws: WebSocket, payload: ServerToClientMessage, volatile = false): boolean {
  if (ws.readyState !== WebSocket.OPEN) return false;
  if (volatile && ws.bufferedAmount > MAX_VOLATILE_BUFFERED_BYTES) {
    return false;
  }
  try {
    ws.send(JSON.stringify(payload));
    return true;
  } catch {
    // Ignore transient closed-socket write races
    return false;
  }
}

function broadcast(payload: ServerToClientMessage, excludeId?: string, volatile = false) {
  const encoded = JSON.stringify(payload);
  for (const [id, client] of onlineClients.entries()) {
    if (excludeId && id === excludeId) continue;
    if (client.ws.readyState !== WebSocket.OPEN) continue;
    if (volatile && client.ws.bufferedAmount > MAX_VOLATILE_BUFFERED_BYTES) continue;
    try {
      client.ws.send(encoded);
    } catch {
      // Heartbeat will prune broken socket
    }
  }
}

function broadcastNear(
  payload: ServerToClientMessage,
  originX: number,
  originZ: number,
  radius: number,
  excludeId?: string,
  volatile = false
) {
  const rSq = radius * radius;
  const encoded = JSON.stringify(payload);
  for (const [id, client] of onlineClients.entries()) {
    if (excludeId && id === excludeId) continue;
    if (client.ws.readyState !== WebSocket.OPEN) continue;
    if (volatile && client.ws.bufferedAmount > MAX_VOLATILE_BUFFERED_BYTES) continue;
    if (distSqXZ(client.snapshot.x, client.snapshot.z, originX, originZ) > rSq) continue;
    try {
      client.ws.send(encoded);
    } catch {
      // Ignore
    }
  }
}

function serializeParties(): OnlinePartySnapshot[] {
  const out: OnlinePartySnapshot[] = [];
  for (const party of parties.values()) {
    out.push({
      id: party.id,
      leaderId: party.leaderId,
      memberIds: Array.from(party.memberIds),
      createdAt: party.createdAt,
    });
  }
  return out;
}

function broadcastParties() {
  broadcast({ type: 'party:sync', parties: serializeParties() });
}

function areInSameParty(playerA: ConnectedClient, playerB: ConnectedClient): boolean {
  return Boolean(playerA.snapshot.partyId && playerA.snapshot.partyId === playerB.snapshot.partyId);
}

function removePlayerFromCurrentParty(playerId: string, notifyParty = true) {
  const client = onlineClients.get(playerId);
  const partyId = client?.snapshot.partyId;
  if (!partyId) return;

  const party = parties.get(partyId);
  if (client) {
    client.snapshot.partyId = null;
  }
  if (!party) return;

  party.memberIds.delete(playerId);
  if (party.memberIds.size === 0) {
    parties.delete(partyId);
  } else {
    if (party.leaderId === playerId) {
      const nextLeader = party.memberIds.values().next().value as string | undefined;
      if (nextLeader) {
        party.leaderId = nextLeader;
        const leaderClient = onlineClients.get(nextLeader);
        if (leaderClient && notifyParty) {
          sendJson(leaderClient.ws, {
            type: 'party:notice',
            message: 'Você agora é o líder da Party.',
          });
        }
      }
    }
    if (notifyParty && client) {
      for (const mid of party.memberIds) {
        const mc = onlineClients.get(mid);
        if (mc) {
          sendJson(mc.ws, {
            type: 'party:notice',
            message: `${client.snapshot.profile.name} saiu da Party.`,
          });
        }
      }
    }
  }
  broadcastParties();
}

function pushChatMessage(msg: OnlineChatMessage) {
  recentChat.push(msg);
  if (recentChat.length > MAX_CHAT_HISTORY) {
    recentChat.splice(0, recentChat.length - MAX_CHAT_HISTORY);
  }
  broadcast({ type: 'chat:message', message: msg });
}

function removePlayer(playerId: string) {
  const existing = onlineClients.get(playerId);
  if (!existing) return;

  const oldPartyId = existing.snapshot.partyId;
  const oldParty = oldPartyId ? parties.get(oldPartyId) : undefined;
  const wasPartyLeader = Boolean(oldParty && oldParty.leaderId === playerId);
  const soloParty = Boolean(oldParty && oldParty.memberIds.size <= 1);

  let hasOniContribution = false;
  for (const oni of sharedOnis.values()) {
    if ((oni.contributors.get(playerId) ?? 0) > 0) {
      hasOniContribution = true;
    }
    if (oni.snapshot.targetPlayerId === playerId) {
      oni.snapshot.targetPlayerId = null;
    }
  }

  // Reserve a short 12s grace window so transient disconnects keep Party & Oni XP credit
  const preserveGrace = Boolean(oldPartyId || hasOniContribution);
  if (preserveGrace) {
    if (disconnectedSessions.size >= MAX_DISCONNECTED_SESSIONS) {
      const oldestKey = disconnectedSessions.keys().next().value as string | undefined;
      if (oldestKey) {
        const evicted = disconnectedSessions.get(oldestKey);
        disconnectedSessions.delete(oldestKey);
        if (evicted) {
          for (const oni of sharedOnis.values()) {
            oni.contributors.delete(evicted.oldPlayerId);
          }
        }
      }
    }
    disconnectedSessions.set(existing.sessionToken, {
      oldPlayerId: playerId,
      partyId: oldPartyId,
      wasPartyLeader,
      soloParty,
      expiresAtMs: Date.now() + SESSION_RESUME_WINDOW_MS,
    });
  } else {
    for (const oni of sharedOnis.values()) {
      oni.contributors.delete(playerId);
    }
  }

  removePlayerFromCurrentParty(playerId, true);

  for (const [invId, rec] of pendingInvites.entries()) {
    if (rec.targetPlayerId === playerId || rec.invite.fromPlayerId === playerId) {
      pendingInvites.delete(invId);
    }
  }

  onlineClients.delete(playerId);
  for (const other of onlineClients.values()) {
    other.lastSentPlayerSig.delete(playerId);
  }
  broadcast({
    type: 'player:left',
    playerId,
    onlineCount: onlineClients.size,
  });
}

const WILD_ONI_NAMES = [
  'Oni da Névoa',
  'Oni Errante',
  'Oni Presas Rubras',
  'Oni Sombrio',
  'Oni Devorador',
  'Oni da Floresta',
];

const RUIN_BOSS_TITLES: Record<SharedRuinId, string> = {
  raiko: 'Kaminari-no-Oni (Chefe Raiko)',
  narukami: 'Narukami-no-Kishin (Chefe Narukami)',
  emmei: 'Enma-no-Kagero (Chefe Emmei)',
  kagutsuchi: 'Kagutsuchi-no-Oni (Chefe Kagutsuchi)',
  mizuchi: 'Mizuchi-no-Suijin (Chefe Mizuchi)',
  wadatsumi: 'Wadatsumi-no-Ryūoni (Chefe Wadatsumi)',
};

function computeOniExp(powerLevel: number): number {
  return Math.max(920, Math.round(920 + Math.max(0, powerLevel - 3000) * 0.215));
}

function clearRuinOnis(ruinId: SharedRuinId) {
  for (const [id, oni] of sharedOnis.entries()) {
    if (oni.snapshot.ruinId === ruinId) {
      sharedOnis.delete(id);
    }
  }
}

function spawnRuinEncounterOnServer(ruinId: SharedRuinId, now: number) {
  const ruin = sharedRuins.get(ruinId);
  const cfg = SHARED_RUIN_CONFIGS.find((c) => c.id === ruinId);
  if (!ruin || !cfg || ruin.bossDefeated) return;

  // Check if this epoch already has living Onis for this ruin
  for (const oni of sharedOnis.values()) {
    if (oni.snapshot.ruinId === ruinId && oni.snapshot.state !== 'dying') {
      return;
    }
  }

  const spec = getSharedRuinRankSpec(ruin.currentRank);
  for (let i = 0; i < spec.normalOniCount; i++) {
    const spot = cfg.guardSpots[i % cfg.guardSpots.length];
    const jitterX = i >= cfg.guardSpots.length ? (Math.random() - 0.5) * 3.0 : 0;
    const jitterZ = i >= cfg.guardSpots.length ? (Math.random() - 0.5) * 3.0 : 0;
    const sx = round2(spot.x + jitterX);
    const sz = round2(spot.z + jitterZ);
    const tier: SharedOniTier = spec.index >= 4 ? 'Rastreador' : i % 2 === 0 ? 'Rastreador' : 'Menor';
    const id = `srv_${ruinId}_g_${ruin.cycleEpoch}_${i}`;
    sharedOnis.set(id, {
      snapshot: {
        id,
        name: `Guardião da ${cfg.name}`,
        tier,
        ruinId,
        ruinRank: ruin.currentRank,
        isRuinBoss: false,
        x: sx,
        y: 0,
        z: sz,
        yaw: 0,
        hp: spec.guardHp,
        maxHp: spec.guardHp,
        posture: 0,
        maxPosture: 120 + spec.index * 18,
        powerLevel: spec.guardPower,
        expReward: computeOniExp(spec.guardPower),
        state: 'patrol',
        targetPlayerId: null,
        attackTick: 0,
      },
      homeX: sx,
      homeZ: sz,
      speed: 4.5 + Math.min(2.2, spec.index * 0.14),
      patrolAngle: Math.random() * Math.PI * 2,
      stateEndsAtMs: 0,
      attackCooldownUntilMs: 0,
      lastSunVfxAtMs: 0,
      postureDecayAccum: 0,
      sunDamageAccum: 0,
      contributors: new Map(),
    });
  }

  const bossTier: SharedOniTier = spec.isUpperMoonTier ? 'Lua Superior' : 'Lua Inferior';
  const bossId = `srv_${ruinId}_boss_${ruin.cycleEpoch}`;
  sharedOnis.set(bossId, {
    snapshot: {
      id: bossId,
      name: RUIN_BOSS_TITLES[ruinId],
      tier: bossTier,
      ruinId,
      ruinRank: ruin.currentRank,
      isRuinBoss: true,
      x: cfg.bossX,
      y: 0,
      z: cfg.bossZ,
      yaw: 0,
      hp: spec.bossHp,
      maxHp: spec.bossHp,
      posture: 0,
      maxPosture: 180 + spec.index * 28,
      powerLevel: spec.bossPower,
      expReward: Math.round(computeOniExp(spec.bossPower) * 1.45),
      state: 'patrol',
      targetPlayerId: null,
      attackTick: 0,
    },
    homeX: cfg.bossX,
    homeZ: cfg.bossZ,
    speed: 5.2 + Math.min(2.5, spec.index * 0.15),
    patrolAngle: Math.random() * Math.PI * 2,
    stateEndsAtMs: 0,
    attackCooldownUntilMs: 0,
    lastSunVfxAtMs: 0,
    postureDecayAccum: 0,
    sunDamageAccum: 0,
    contributors: new Map(),
  });
}

function finalizeOniDeathAndReward(
  oni: ServerOniEntity,
  killedByName: string,
  now: number,
  emitDeathVfx = true
) {
  if (oni.snapshot.state === 'dying') return;
  oni.snapshot.hp = 0;
  oni.snapshot.state = 'dying';
  oni.stateEndsAtMs = now + 1_250;

  if (emitDeathVfx) {
    const deathEvent: OnlineVfxEvent = {
      kind: 'oni_death',
      sourceId: oni.snapshot.id,
      x: oni.snapshot.x,
      y: oni.snapshot.y + 1.0,
      z: oni.snapshot.z,
      yaw: oni.snapshot.yaw,
    };
    broadcastNear(
      { type: 'vfx:event', event: deathEvent },
      oni.snapshot.x,
      oni.snapshot.z,
      VFX_INTEREST_RADIUS,
      undefined,
      true
    );
  }

  // If this was a Ruin Boss, mark the shared Ruin defeated for everyone!
  if (oni.snapshot.isRuinBoss && oni.snapshot.ruinId) {
    const ruin = sharedRuins.get(oni.snapshot.ruinId);
    if (ruin && !ruin.bossDefeated) {
      ruin.bossDefeated = true;
      ruin.nextResetAt = now + SHARED_RUIN_ENCOUNTER_RESET_MS;
      broadcast({ type: 'ruin:update', ruin });
    }
  }

  // Distribute shared XP ONLY to players who actively participated in this combat
  const participants: ConnectedClient[] = [];
  for (const [pid, dmg] of oni.contributors.entries()) {
    if (dmg <= 0) continue;
    const c = onlineClients.get(pid);
    if (c) participants.push(c);
  }
  if (participants.length === 0) return;

  // Count how many participants share a party
  const partyCounts = new Map<string, number>();
  for (const p of participants) {
    if (p.snapshot.partyId) {
      partyCounts.set(p.snapshot.partyId, (partyCounts.get(p.snapshot.partyId) ?? 0) + 1);
    }
  }

  for (const p of participants) {
    const partyId = p.snapshot.partyId;
    const partyCountInCombat = partyId ? (partyCounts.get(partyId) ?? 1) : 1;
    const partyShared = partyCountInCombat >= 2;
    // Slight co-op bonus when fighting alongside party members in the same combat
    const coopMult = partyShared ? 1.15 : participants.length >= 2 ? 1.05 : 1.0;
    const grantedExp = Math.round(oni.snapshot.expReward * coopMult);
    sendJson(p.ws, {
      type: 'oni:reward',
      oniId: oni.snapshot.id,
      oniName: oni.snapshot.name,
      isRuinBoss: Boolean(oni.snapshot.isRuinBoss),
      ruinId: oni.snapshot.ruinId,
      expReward: grantedExp,
      powerLevel: oni.snapshot.powerLevel,
      participantCount: participants.length,
      partyShared,
      killedByName,
    });
  }
}

function stepAuthoritativeWorld(now: number, dt: number) {
  // 1. Shared weather transition
  if (now >= nextWeatherChangeMs) {
    const r = Math.random();
    if (currentWeather === 'clear') {
      currentWeather = r < 0.52 ? 'rain' : 'fog';
    } else {
      currentWeather = r < 0.65 ? 'clear' : currentWeather === 'rain' ? 'fog' : 'rain';
    }
    nextWeatherChangeMs = now + 95_000 + Math.random() * 45_000;
  }

  // 2. Expire old party invites & transient disconnect grace sessions
  for (const [invId, rec] of pendingInvites.entries()) {
    if (now >= rec.invite.expiresAt) {
      pendingInvites.delete(invId);
    }
  }
  for (const [token, rec] of disconnectedSessions.entries()) {
    if (now >= rec.expiresAtMs) {
      disconnectedSessions.delete(token);
      for (const oni of sharedOnis.values()) {
        oni.contributors.delete(rec.oldPlayerId);
      }
    }
  }

  // 3. Recover knocked-out PvP players after 6 seconds in place
  for (const client of onlineClients.values()) {
    if (client.snapshot.knockedOutUntilMs > 0 && now >= client.snapshot.knockedOutUntilMs) {
      client.snapshot.knockedOutUntilMs = 0;
      client.snapshot.hp = client.snapshot.maxHp;
      client.snapshot.actionState = 'idle';
      client.snapshot.pvpShieldUntilMs = now + PVP_RECOVERY_SHIELD_MS;
      broadcast({
        type: 'pvp:recovered',
        playerId: client.id,
        hp: client.snapshot.hp,
        maxHp: client.snapshot.maxHp,
        shieldUntilMs: client.snapshot.pvpShieldUntilMs,
      });
    }
  }

  // 4. Respawn chopped trees whose server timer expired
  for (const [treeId, tree] of choppedTrees.entries()) {
    if (now >= tree.respawnAtMs) {
      choppedTrees.delete(treeId);
      broadcast({
        type: 'tree:update',
        treeId,
        chopped: false,
        fallDirYaw: tree.fallDirYaw,
        respawnAtMs: 0,
      });
    }
  }

  // 5. Update 6 Shared Ruins (rank rotation, 5-min reset, proximity encounter spawn)
  for (const cfg of SHARED_RUIN_CONFIGS) {
    const ruin = sharedRuins.get(cfg.id);
    if (!ruin) continue;
    let changed = false;

    if (now >= ruin.nextRankChangeAt) {
      ruin.currentRank = rollSharedRuinRank(ruin.currentRank);
      ruin.nextRankChangeAt = now + SHARED_RUIN_RANK_ROTATION_MS;
      ruin.bossDefeated = false;
      ruin.openedChestIds = [];
      ruin.nextResetAt = now + SHARED_RUIN_ENCOUNTER_RESET_MS;
      ruin.cycleEpoch += 1;
      clearRuinOnis(cfg.id);
      changed = true;
    } else if (now >= ruin.nextResetAt) {
      ruin.bossDefeated = false;
      ruin.openedChestIds = [];
      ruin.nextResetAt = now + SHARED_RUIN_ENCOUNTER_RESET_MS;
      ruin.cycleEpoch += 1;
      clearRuinOnis(cfg.id);
      changed = true;
    }

    if (changed) {
      broadcast({ type: 'ruin:update', ruin });
    }

    if (!ruin.bossDefeated && onlineClients.size > 0) {
      let playerNearRuin = false;
      for (const c of onlineClients.values()) {
        if (distSqXZ(c.snapshot.x, c.snapshot.z, cfg.centerX, cfg.centerZ) <= 155 * 155) {
          playerNearRuin = true;
          break;
        }
      }
      if (playerNearRuin) {
        spawnRuinEncounterOnServer(cfg.id, now);
      }
    }
  }

  // 6. Wild Night Oni spawning around players outside Safe Zones
  const { isNight } = computeOnlineWorldCycle(WORLD_CLOCK_BASE_MS, now);
  if (isNight && onlineClients.size > 0 && now - lastWildSpawnAtMs >= 3_200) {
    let wildCount = 0;
    for (const o of sharedOnis.values()) {
      if (!o.snapshot.ruinId && o.snapshot.state !== 'dying') wildCount += 1;
    }
    const maxWildGlobal = Math.min(24, Math.max(6, onlineClients.size * 3));
    if (wildCount < maxWildGlobal) {
      lastWildSpawnAtMs = now;
      const clientList = Array.from(onlineClients.values());
      const anchor = clientList[Math.floor(Math.random() * clientList.length)];
      if (anchor && !anchor.snapshot.inSafeZone) {
        let nearbyWild = 0;
        for (const o of sharedOnis.values()) {
          if (
            !o.snapshot.ruinId &&
            o.snapshot.state !== 'dying' &&
            distSqXZ(o.snapshot.x, o.snapshot.z, anchor.snapshot.x, anchor.snapshot.z) < 95 * 95
          ) {
            nearbyWild += 1;
          }
        }
        if (nearbyWild < 4) {
          for (let attempt = 0; attempt < 12; attempt++) {
            const ang = Math.random() * Math.PI * 2;
            const rad = 24 + Math.random() * 44;
            const sx = round2(anchor.snapshot.x + Math.cos(ang) * rad);
            const sz = round2(anchor.snapshot.z + Math.sin(ang) * rad);
            if (!isValidWildOniSpawnPoint(sx, sz)) continue;
            const isRastreador = Math.random() < 0.35;
            const tier: SharedOniTier = isRastreador ? 'Rastreador' : 'Menor';
            const basePower = Math.max(
              380,
              Math.round(anchor.snapshot.profile.geralPower * (isRastreador ? 0.92 : 0.68))
            );
            const maxHp = Math.min(24_000, Math.max(260, Math.round(basePower * (isRastreador ? 0.42 : 0.3))));
            const id = `srv_wild_${crypto.randomUUID().slice(0, 8)}`;
            sharedOnis.set(id, {
              snapshot: {
                id,
                name: WILD_ONI_NAMES[Math.floor(Math.random() * WILD_ONI_NAMES.length)],
                tier,
                x: sx,
                y: anchor.snapshot.y,
                z: sz,
                yaw: round2(Math.random() * Math.PI * 2),
                hp: maxHp,
                maxHp,
                posture: 0,
                maxPosture: isRastreador ? 130 : 95,
                powerLevel: basePower,
                expReward: computeOniExp(basePower),
                state: 'spawning',
                targetPlayerId: null,
                attackTick: 0,
              },
              homeX: sx,
              homeZ: sz,
              speed: isRastreador ? 5.3 : 4.6,
              patrolAngle: Math.random() * Math.PI * 2,
              stateEndsAtMs: now + 1_150,
              attackCooldownUntilMs: 0,
              lastSunVfxAtMs: 0,
              postureDecayAccum: 0,
              sunDamageAccum: 0,
              contributors: new Map(),
            });
            break;
          }
        }
      }
    }
  }

  // 7. Update all Shared Onis (AI movement, sunburn, downed wakeup, dying cleanup)
  const sunBurnsWildOnis = !isNight && currentWeather !== 'rain';
  for (const [id, oni] of sharedOnis.entries()) {
    const snap = oni.snapshot;

    if (snap.state === 'dying') {
      if (now >= oni.stateEndsAtMs) {
        sharedOnis.delete(id);
      }
      continue;
    }

    // Despawn distant wild Onis if no player is within 240m
    if (!snap.ruinId) {
      let anyNear = false;
      for (const c of onlineClients.values()) {
        if (distSqXZ(c.snapshot.x, c.snapshot.z, snap.x, snap.z) <= 240 * 240) {
          anyNear = true;
          break;
        }
      }
      if (!anyNear) {
        sharedOnis.delete(id);
        continue;
      }
    }

    // Daytime sunburn for wild Onis (fractional accumulator prevents 20 Hz rounding stall)
    if (!snap.ruinId && sunBurnsWildOnis) {
      const sunDps = Math.max(14, snap.maxHp * 0.095);
      oni.sunDamageAccum += sunDps * dt;
      if (oni.sunDamageAccum >= 1) {
        const sunStep = Math.floor(oni.sunDamageAccum);
        oni.sunDamageAccum -= sunStep;
        snap.hp = Math.max(0, snap.hp - sunStep);
      }
      if (now - oni.lastSunVfxAtMs > 550) {
        oni.lastSunVfxAtMs = now;
        broadcastNear(
          {
            type: 'vfx:event',
            event: {
              kind: 'oni_sunburn',
              sourceId: snap.id,
              x: snap.x,
              y: snap.y + 1.0,
              z: snap.z,
              yaw: snap.yaw,
            },
          },
          snap.x,
          snap.z,
          110,
          undefined,
          true
        );
      }
      if (snap.hp <= 0) {
        finalizeOniDeathAndReward(oni, 'Luz do Sol', now, true);
        continue;
      }
    }

    if (snap.state === 'spawning') {
      if (now >= oni.stateEndsAtMs) {
        snap.state = 'patrol';
      }
      continue;
    }

    if (snap.state === 'posture_broken') {
      if (now >= oni.stateEndsAtMs) {
        snap.posture = 0;
        oni.postureDecayAccum = 0;
        snap.state = 'patrol';
      }
      continue;
    }

    if (snap.state === 'downed') {
      if (now >= oni.stateEndsAtMs) {
        // Wake up with 10% HP if not executed in time
        snap.hp = Math.max(1, Math.round(snap.maxHp * 0.1));
        snap.posture = 0;
        oni.postureDecayAccum = 0;
        snap.state = 'patrol';
      }
      continue;
    }

    // Passive posture decay (fractional accumulator avoids Math.round(p - 0.4) === p stall at 20 Hz)
    if (snap.posture > 0) {
      oni.postureDecayAccum += 8 * dt;
      if (oni.postureDecayAccum >= 1) {
        const decayStep = Math.floor(oni.postureDecayAccum);
        oni.postureDecayAccum -= decayStep;
        snap.posture = Math.max(0, snap.posture - decayStep);
        if (snap.posture === 0) oni.postureDecayAccum = 0;
      }
    } else {
      oni.postureDecayAccum = 0;
    }

    // Acquire nearest living, awake player outside safe zones
    let nearestTarget: ConnectedClient | null = null;
    let nearestDistSq = snap.ruinId ? 68 * 68 : 54 * 54;
    for (const c of onlineClients.values()) {
      if (c.snapshot.inSafeZone || c.snapshot.knockedOutUntilMs > now || c.snapshot.actionState === 'dead') {
        continue;
      }
      const dSq = distSqXZ(c.snapshot.x, c.snapshot.z, snap.x, snap.z);
      if (dSq < nearestDistSq) {
        nearestDistSq = dSq;
        nearestTarget = c;
      }
    }

    if (nearestTarget) {
      snap.targetPlayerId = nearestTarget.id;
      const dx = nearestTarget.snapshot.x - snap.x;
      const dz = nearestTarget.snapshot.z - snap.z;
      const dist = Math.hypot(dx, dz);
      snap.yaw = round2(Math.atan2(dx, dz));

      if (dist <= 3.1) {
        if (now >= oni.attackCooldownUntilMs) {
          snap.state = 'attack';
          snap.attackTick += 1;
          oni.attackCooldownUntilMs = now + (snap.isRuinBoss ? 1_450 : 1_850);
          oni.stateEndsAtMs = now + 520;
        } else if (now >= oni.stateEndsAtMs) {
          snap.state = 'chase';
        }
      } else {
        snap.state = 'chase';
        const step = Math.min(dist - 2.3, oni.speed * dt);
        const nx = snap.x + (dx / Math.max(0.001, dist)) * step;
        const nz = snap.z + (dz / Math.max(0.001, dist)) * step;
        // Never walk into Safe Villages; Ruin residents stay near their chamber
        const withinRuinLeash =
          !snap.ruinId || distSqXZ(nx, nz, oni.homeX, oni.homeZ) <= 44 * 44;
        if (withinRuinLeash && !isInsideSafeVillageZone(nx, nz, 2.0)) {
          snap.x = round2(nx);
          snap.z = round2(nz);
        }
      }
    } else {
      snap.targetPlayerId = null;
      snap.state = 'patrol';
      oni.patrolAngle += dt * 0.45;
      const targetPx = oni.homeX + Math.cos(oni.patrolAngle) * 4.5;
      const targetPz = oni.homeZ + Math.sin(oni.patrolAngle) * 4.5;
      const dx = targetPx - snap.x;
      const dz = targetPz - snap.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.2) {
        const step = Math.min(dist, oni.speed * 0.35 * dt);
        snap.x = round2(snap.x + (dx / dist) * step);
        snap.z = round2(snap.z + (dz / dist) * step);
        snap.yaw = round2(Math.atan2(dx, dz));
      }
    }
  }

  // 7b. Gentle Oni-to-Oni horizontal separation (zero-GC scratch list)
  allOniScratch.length = 0;
  for (const oni of sharedOnis.values()) {
    allOniScratch.push(oni);
  }
  const minOniSep = 1.65;
  const minOniSepSq = minOniSep * minOniSep;
  for (let i = 0; i < allOniScratch.length; i++) {
    const a = allOniScratch[i].snapshot;
    if (a.state === 'dying' || a.state === 'downed') continue;
    for (let j = i + 1; j < allOniScratch.length; j++) {
      const b = allOniScratch[j].snapshot;
      if (b.state === 'dying' || b.state === 'downed') continue;
      const dx = a.x - b.x;
      const dz = a.z - b.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < minOniSepSq) {
        const d = Math.sqrt(Math.max(1e-4, dSq));
        const push = (minOniSep - d) * 0.35;
        const nx = dSq > 1e-4 ? dx / d : 1;
        const nz = dSq > 1e-4 ? dz / d : 0;
        const ax = round2(a.x + nx * push);
        const az = round2(a.z + nz * push);
        const bx = round2(b.x - nx * push);
        const bz = round2(b.z - nz * push);
        if (!isInsideSafeVillageZone(ax, az, 1.5)) {
          a.x = ax;
          a.z = az;
        }
        if (!isInsideSafeVillageZone(bx, bz, 1.5)) {
          b.x = bx;
          b.z = bz;
        }
      }
    }
  }

  // 8. Dispatch batched 20 Hz delta-compressed, spatially indexed snapshots with backpressure protection
  serverTickCounter += 1;
  if (onlineClients.size === 0) return;

  // Reliable TCP transport only needs periodic keyframes every 4s (80 ticks) instead of 1s
  const isKeyframeTick = serverTickCounter % 80 === 0;
  const isKeepaliveTick = serverTickCounter % 4 === 0;
  const pInterestSq = PLAYER_INTEREST_RADIUS * PLAYER_INTEREST_RADIUS;
  const oInterestSq = ONI_INTEREST_RADIUS * ONI_INTEREST_RADIUS;

  // Pre-build compact bitmask-packed player delta + dirty signature once per tick
  allPlayerEntriesScratch.length = 0;
  for (const c of onlineClients.values()) {
    const s = c.snapshot;
    const ko = s.knockedOutUntilMs > now ? s.knockedOutUntilMs : 0;
    const hasSkill = Boolean(s.skillStyle && s.skillForm && s.skillForm > 0);
    const flags = packPlayerFlags({
      isGrounded: s.isGrounded,
      isSprinting: s.isSprinting,
      isBreathing: s.isBreathing,
      isGuarding: s.isGuarding,
      isKatanaSheathed: s.isKatanaSheathed,
      inSafeZone: s.inSafeZone,
    });
    const delta: OnlineTickPlayerDelta = {
      id: s.id,
      x: s.x,
      y: s.y,
      z: s.z,
      yaw: s.yaw,
      vx: s.vx,
      ...(s.vy !== 0 ? { vy: s.vy } : {}),
      vz: s.vz,
      fs: s.forwardSpeed,
      f: flags,
      act: s.actionState,
      ...(s.comboStep > 0 ? { cs: s.comboStep } : {}),
      hp: s.hp,
      mhp: s.maxHp,
      ...(ko > 0 ? { ko } : {}),
      ...(s.partyId ? { pid: s.partyId } : {}),
      ...(hasSkill ? { sks: s.skillStyle!, skf: s.skillForm!, skp: s.skillProg ?? 0 } : {}),
    };
    const sig = `${s.x},${s.y},${s.z},${s.yaw},${s.vx},${s.vy},${s.vz},${s.forwardSpeed},${flags},${s.actionState},${s.comboStep},${s.hp},${ko},${s.partyId ?? ''},${hasSkill ? `${s.skillStyle}:${s.skillForm}:${s.skillProg ?? 0}` : ''}`;
    allPlayerEntriesScratch.push({ client: c, delta, sig });
  }

  // Re-index shared Onis into a 2D spatial hash grid (recycling bucket arrays to keep GC near zero)
  for (const bucket of oniSpatialGrid.values()) {
    bucket.length = 0;
    oniCellArrayPool.push(bucket);
  }
  oniSpatialGrid.clear();

  for (let i = 0; i < allOniScratch.length; i++) {
    const oSnap = allOniScratch[i].snapshot;
    const delta: OnlineTickOniDelta = {
      id: oSnap.id,
      x: oSnap.x,
      z: oSnap.z,
      yaw: oSnap.yaw,
      hp: oSnap.hp,
      p: oSnap.posture,
      st: oSnap.state,
      atk: oSnap.attackTick,
      tgt: oSnap.targetPlayerId,
    };
    const sig = `${oSnap.x},${oSnap.z},${oSnap.yaw},${oSnap.hp},${oSnap.posture},${oSnap.state},${oSnap.attackTick},${oSnap.targetPlayerId ?? ''}`;
    const cx = Math.floor(oSnap.x / ONI_GRID_CELL_SIZE);
    const cz = Math.floor(oSnap.z / ONI_GRID_CELL_SIZE);
    const key = oniCellKey(cx, cz);
    let cell = oniSpatialGrid.get(key);
    if (!cell) {
      cell = oniCellArrayPool.pop() ?? [];
      oniSpatialGrid.set(key, cell);
    }
    cell.push({ full: oSnap, delta, sig });
  }

  for (const recipient of onlineClients.values()) {
    if (recipient.ws.readyState !== WebSocket.OPEN) continue;

    // Backpressure guard: never queue stale 20 Hz ticks behind a congested TCP socket
    const bufBytes = recipient.ws.bufferedAmount;
    if (bufBytes > MAX_VOLATILE_BUFFERED_BYTES) {
      recipient.needsFullBaseline = true;
      if (bufBytes > CRITICAL_BUFFERED_BYTES) {
        if (recipient.backedUpSinceMs === 0) {
          recipient.backedUpSinceMs = now;
        } else if (now - recipient.backedUpSinceMs > MAX_BACKED_UP_MS) {
          try {
            recipient.ws.terminate();
          } catch {
            // ignore
          }
          removePlayer(recipient.id);
        }
      }
      continue;
    }
    recipient.backedUpSinceMs = 0;

    const forceBaseline = isKeyframeTick || recipient.needsFullBaseline;
    const rx = recipient.snapshot.x;
    const rz = recipient.snapshot.z;
    const rParty = recipient.snapshot.partyId;

    nearbyPlayersScratch.length = 0;
    for (let i = 0; i < allPlayerEntriesScratch.length; i++) {
      const entry = allPlayerEntriesScratch[i];
      if (entry.client.id === recipient.id) continue;
      const isPartyMate = Boolean(rParty && entry.client.snapshot.partyId === rParty);
      if (isPartyMate || distSqXZ(rx, rz, entry.delta.x, entry.delta.z) <= pInterestSq) {
        const prevSig = recipient.lastSentPlayerSig.get(entry.client.id);
        if (forceBaseline || prevSig !== entry.sig) {
          recipient.lastSentPlayerSig.set(entry.client.id, entry.sig);
          nearbyPlayersScratch.push(entry.delta);
        }
      } else if (recipient.lastSentPlayerSig.has(entry.client.id)) {
        // Flush one final delta with the player's true far position before ceasing ticks so no ghost avatar freezes in view
        nearbyPlayersScratch.push(entry.delta);
        recipient.lastSentPlayerSig.delete(entry.client.id);
      }
    }

    oniSpawnsScratch.length = 0;
    nearbyOnisScratch.length = 0;
    currentlyInRangeScratch.clear();

    // Query only the 3x3 spatial cells surrounding the recipient
    const rcx = Math.floor(rx / ONI_GRID_CELL_SIZE);
    const rcz = Math.floor(rz / ONI_GRID_CELL_SIZE);
    for (let dxCell = -1; dxCell <= 1; dxCell++) {
      for (let dzCell = -1; dzCell <= 1; dzCell++) {
        const cell = oniSpatialGrid.get(oniCellKey(rcx + dxCell, rcz + dzCell));
        if (!cell) continue;
        for (let i = 0; i < cell.length; i++) {
          const entry = cell[i];
          if (distSqXZ(rx, rz, entry.full.x, entry.full.z) <= oInterestSq) {
            const oid = entry.full.id;
            currentlyInRangeScratch.add(oid);
            if (!recipient.knownOniIds.has(oid)) {
              recipient.knownOniIds.add(oid);
              recipient.lastSentOniSig.set(oid, entry.sig);
              oniSpawnsScratch.push(entry.full);
            } else {
              const prevSig = recipient.lastSentOniSig.get(oid);
              if (forceBaseline || prevSig !== entry.sig) {
                recipient.lastSentOniSig.set(oid, entry.sig);
                nearbyOnisScratch.push(entry.delta);
              }
            }
          }
        }
      }
    }

    oniRemovedScratch.length = 0;
    for (const prevId of recipient.knownOniIds) {
      if (!currentlyInRangeScratch.has(prevId)) {
        recipient.knownOniIds.delete(prevId);
        recipient.lastSentOniSig.delete(prevId);
        oniRemovedScratch.push(prevId);
      }
    }

    const hasPayload =
      nearbyPlayersScratch.length > 0 ||
      nearbyOnisScratch.length > 0 ||
      oniSpawnsScratch.length > 0 ||
      oniRemovedScratch.length > 0;

    if (!hasPayload && !isKeepaliveTick && !forceBaseline) {
      continue;
    }

    const tickMsg: ServerToClientMessage = {
      type: 'world:tick',
      tick: serverTickCounter,
      serverTimeMs: now,
      weather: currentWeather,
      players: nearbyPlayersScratch,
      onis: nearbyOnisScratch,
      ...(oniSpawnsScratch.length > 0 ? { oniSpawns: oniSpawnsScratch } : {}),
      ...(oniRemovedScratch.length > 0 ? { oniRemoved: oniRemovedScratch } : {}),
    };

    if (sendJson(recipient.ws, tickMsg, true)) {
      recipient.needsFullBaseline = false;
    }
  }
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  // Authoritative read-only status & latest-version gate endpoint
  app.get('/api/server/status', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    const clientVersion =
      typeof req.query.clientVersion === 'string' ? req.query.clientVersion.trim() : '';
    const protocolQuery =
      typeof req.query.protocolVersion === 'string' ? Number(req.query.protocolVersion) : null;

    const versionMatches =
      (!clientVersion || clientVersion === REQUIRED_GAME_VERSION) &&
      (protocolQuery === null || protocolQuery === ONLINE_PROTOCOL_VERSION);
    const hasCapacity = onlineClients.size < MAX_ONLINE_PLAYERS;

    const reason: ServerStatusResponse['reason'] = !versionMatches
      ? 'version_mismatch'
      : !hasCapacity
      ? 'server_full'
      : 'ok';

    const payload: ServerStatusResponse = {
      serverId: ONLINE_SERVER_ID,
      serverName: ONLINE_SERVER_NAME,
      latestVersion: REQUIRED_GAME_VERSION,
      protocolVersion: ONLINE_PROTOCOL_VERSION,
      onlineCount: onlineClients.size,
      maxPlayers: MAX_ONLINE_PLAYERS,
      minSupportedPlayers: MIN_ONLINE_PLAYERS,
      compatible: versionMatches && hasCapacity,
      reason,
      serverTimeMs: Date.now(),
    };
    res.json(payload);
  });

  // Lightweight health endpoint that responds immediately on cold start
  app.get('/api/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, serverId: ONLINE_SERVER_ID, version: REQUIRED_GAME_VERSION });
  });

  // Mount Vite dev middleware in development (initialized asynchronously so port 3000 binds immediately),
  // or built static bundle in production.
  let viteMiddleware: express.RequestHandler | null = null;
  let viteReadyPromise: Promise<void> | null = null;

  if (!IS_PROD) {
    viteReadyPromise = (async () => {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: {
          middlewareMode: true,
          hmr: false,
          watch: process.env.DISABLE_HMR === 'true' ? null : undefined,
        },
        appType: 'spa',
      });
      viteMiddleware = vite.middlewares;
    })();
    viteReadyPromise.catch((err) => {
      console.error('[Dev Server] Falha ao inicializar Vite middleware:', err);
    });

    app.use((req, res, next) => {
      if (viteMiddleware) {
        viteMiddleware(req, res, next);
        return;
      }
      if (!viteReadyPromise) {
        next();
        return;
      }
      viteReadyPromise
        .then(() => {
          if (viteMiddleware) {
            viteMiddleware(req, res, next);
          } else {
            next();
          }
        })
        .catch(next);
    });
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const httpServer = http.createServer(app);

  // Single authoritative WebSocket endpoint strictly on /ws/online
  // Disable perMessageDeflate to avoid zlib CPU spikes & memory fragmentation on 20 Hz loops
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: MAX_WS_PAYLOAD_BYTES,
    perMessageDeflate: false,
    clientTracking: false,
  });

  httpServer.on('upgrade', (request, socket, head) => {
    try {
      const host = request.headers.host || 'localhost:3000';
      const parsedUrl = new URL(request.url || '/', `http://${host}`);
      if (parsedUrl.pathname !== '/ws/online') {
        socket.destroy();
        return;
      }
      // Disable Nagle's algorithm so tiny 20 Hz gameplay frames flush immediately without 40ms TCP buffering
      if ('setNoDelay' in socket && typeof socket.setNoDelay === 'function') {
        socket.setNoDelay(true);
      }
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } catch {
      socket.destroy();
    }
  });

  wss.on('connection', (ws) => {
    if (pendingHandshakes >= MAX_PENDING_HANDSHAKES) {
      ws.close(WS_CLOSE_SERVER_FULL, 'Too many pending connections');
      return;
    }
    pendingHandshakes += 1;
    let isPending = true;
    const releasePending = () => {
      if (isPending) {
        isPending = false;
        pendingHandshakes = Math.max(0, pendingHandshakes - 1);
      }
    };

    let joinedId: string | null = null;
    const handshakeDeadline = setTimeout(() => {
      if (!joinedId && ws.readyState === WebSocket.OPEN) {
        releasePending();
        sendJson(ws, {
          type: 'error',
          code: 'HANDSHAKE_TIMEOUT',
          message: 'Tempo limite de conexão ao servidor esgotado.',
        });
        ws.close(WS_CLOSE_INVALID_HANDSHAKE, 'Handshake timeout');
      }
    }, 8_000);

    ws.on('pong', () => {
      if (!joinedId) return;
      const client = onlineClients.get(joinedId);
      if (client) {
        client.lastHeartbeatAt = Date.now();
      }
    });

    ws.on('message', (rawData) => {
      let msg: ClientToServerMessage;
      try {
        const text = typeof rawData === 'string' ? rawData : rawData.toString('utf8');
        const parsed = JSON.parse(text);
        if (!parsed || typeof parsed !== 'object' || typeof parsed.type !== 'string') {
          return;
        }
        msg = parsed as ClientToServerMessage;
      } catch {
        return;
      }

      const now = Date.now();

      // 1. Mandatory initial JOIN handshake with strict latest-version validation
      if (!joinedId) {
        if (msg.type !== 'join') {
          sendJson(ws, {
            type: 'error',
            code: 'JOIN_REQUIRED',
            message: 'Autenticação inicial obrigatória antes de enviar dados.',
          });
          ws.close(WS_CLOSE_INVALID_HANDSHAKE, 'Join required');
          return;
        }

        clearTimeout(handshakeDeadline);
        releasePending();

        const clientVersion =
          typeof msg.clientVersion === 'string' ? msg.clientVersion.trim() : 'desconhecida';
        const clientProto =
          typeof msg.protocolVersion === 'number' ? msg.protocolVersion : -1;

        if (clientVersion !== REQUIRED_GAME_VERSION || clientProto !== ONLINE_PROTOCOL_VERSION) {
          sendJson(ws, {
            type: 'version_mismatch',
            requiredVersion: REQUIRED_GAME_VERSION,
            clientVersion,
            message: `O modo online exige a versão mais recente do jogo (v${REQUIRED_GAME_VERSION}). Sua versão atual é v${clientVersion}.`,
          });
          ws.close(WS_CLOSE_VERSION_MISMATCH, 'Outdated game version');
          return;
        }

        if (onlineClients.size >= MAX_ONLINE_PLAYERS) {
          sendJson(ws, {
            type: 'server_full',
            onlineCount: onlineClients.size,
            maxPlayers: MAX_ONLINE_PLAYERS,
            message: `O servidor único está lotado no momento (${onlineClients.size}/${MAX_ONLINE_PLAYERS} jogadores). Tente novamente em breve.`,
          });
          ws.close(WS_CLOSE_SERVER_FULL, 'Server full');
          return;
        }

        const playerId = crypto.randomUUID();
        const sessionToken = crypto.randomBytes(16).toString('hex');
        const profile = sanitizeOnlineProfile(msg.profile);
        const state = sanitizeOnlineState(msg.state);
        const snapshot: OnlinePlayerSnapshot = {
          id: playerId,
          profile,
          ...state,
          partyId: null,
          inSafeZone: isInsideSafeVillageZone(state.x, state.z),
          knockedOutUntilMs: 0,
          pvpShieldUntilMs: now + 2_500,
          joinedAt: now,
          lastSeenAt: now,
        };

        // Check optional transient-disconnect session resume token (single-use, 12s TTL)
        let resumed = false;
        let resumedPartyId: string | null = null;
        const cleanResumeToken = sanitizeSafeId(msg.resumeToken);
        if (cleanResumeToken.length >= 16) {
          const prevSession = disconnectedSessions.get(cleanResumeToken);
          if (prevSession) {
            disconnectedSessions.delete(cleanResumeToken);
            if (now <= prevSession.expiresAtMs) {
              resumed = true;
              // Transfer active Oni combat damage credit so co-op XP is never lost on reconnect
              for (const oni of sharedOnis.values()) {
                const prevDmg = oni.contributors.get(prevSession.oldPlayerId);
                if (typeof prevDmg === 'number' && prevDmg > 0) {
                  oni.contributors.delete(prevSession.oldPlayerId);
                  oni.contributors.set(playerId, (oni.contributors.get(playerId) ?? 0) + prevDmg);
                }
              }
              // Restore Party membership seamlessly if still valid
              if (prevSession.partyId) {
                const existingParty = parties.get(prevSession.partyId);
                if (existingParty) {
                  existingParty.memberIds.add(playerId);
                  snapshot.partyId = existingParty.id;
                  resumedPartyId = existingParty.id;
                } else if (prevSession.soloParty) {
                  parties.set(prevSession.partyId, {
                    id: prevSession.partyId,
                    leaderId: playerId,
                    memberIds: new Set([playerId]),
                    createdAt: now,
                  });
                  snapshot.partyId = prevSession.partyId;
                  resumedPartyId = prevSession.partyId;
                }
              }
            }
          }
        }

        const knownOniIds = new Set<string>();
        const nearbyOnis: OnlineOniSnapshot[] = [];
        const oRadSq = ONI_INTEREST_RADIUS * ONI_INTEREST_RADIUS;
        for (const o of sharedOnis.values()) {
          if (distSqXZ(state.x, state.z, o.snapshot.x, o.snapshot.z) <= oRadSq) {
            nearbyOnis.push(o.snapshot);
            knownOniIds.add(o.snapshot.id);
          }
        }

        const record: ConnectedClient = {
          id: playerId,
          sessionToken,
          ws,
          snapshot,
          lastHeartbeatAt: now,
          lastStateAt: now,
          lastProfileAt: 0,
          lastChatAt: 0,
          lastPvpBlockNoticeAt: 0,
          lastTreeChopAt: 0,
          lastPartyActionAt: 0,
          stateBucket: createTokenBucket(10, 32, now),
          vfxBucket: createTokenBucket(14, 24, now),
          pvpBucket: createTokenBucket(4, 12, now),
          oniHitBucket: createTokenBucket(10, 24, now),
          knownOniIds,
          lastSentOniSig: new Map(),
          lastSentPlayerSig: new Map(),
          needsFullBaseline: true,
          backedUpSinceMs: 0,
        };

        onlineClients.set(playerId, record);
        joinedId = playerId;

        const existingPlayers: OnlinePlayerSnapshot[] = [];
        for (const c of onlineClients.values()) {
          existingPlayers.push(c.snapshot);
        }

        sendJson(ws, {
          type: 'init',
          selfId: playerId,
          sessionToken,
          ...(resumed ? { resumed: true } : {}),
          serverId: ONLINE_SERVER_ID,
          serverName: ONLINE_SERVER_NAME,
          latestVersion: REQUIRED_GAME_VERSION,
          maxPlayers: MAX_ONLINE_PLAYERS,
          minSupportedPlayers: MIN_ONLINE_PLAYERS,
          serverTimeMs: now,
          worldClockBaseMs: WORLD_CLOCK_BASE_MS,
          weather: currentWeather,
          players: existingPlayers,
          parties: serializeParties(),
          ruins: Array.from(sharedRuins.values()),
          onis: nearbyOnis,
          choppedTrees: Array.from(choppedTrees.values()),
          recentChat: recentChat.slice(-20),
        });

        broadcast(
          {
            type: 'player:joined',
            player: snapshot,
            onlineCount: onlineClients.size,
          },
          playerId
        );

        if (resumedPartyId) {
          const party = parties.get(resumedPartyId);
          if (party) {
            for (const mid of party.memberIds) {
              if (mid === playerId) continue;
              const mc = onlineClients.get(mid);
              if (mc) {
                sendJson(mc.ws, {
                  type: 'party:notice',
                  message: `${profile.name} reconectou à Party.`,
                });
              }
            }
          }
          broadcastParties();
        }
        return;
      }

      const client = onlineClients.get(joinedId);
      if (!client) return;
      client.lastHeartbeatAt = now;

      if (msg.type === 'ping') {
        sendJson(ws, {
          type: 'pong',
          clientTimeMs: typeof msg.clientTimeMs === 'number' ? msg.clientTimeMs : now,
          serverTimeMs: now,
        });
        return;
      }

      if (msg.type === 'state') {
        if (!consumeToken(client.stateBucket, now)) return;
        const dtStateSec = Math.max(0.016, Math.min(0.5, (now - client.lastStateAt) / 1000));
        client.lastStateAt = now;
        const nextState = sanitizeOnlineState(msg.state);
        const isKo = client.snapshot.knockedOutUntilMs > now;
        const prevX = client.snapshot.x;
        const prevZ = client.snapshot.z;
        const prevHp = client.snapshot.hp;
        const prevMaxHp = client.snapshot.maxHp;

        // Server-side velocity fallback if client reported zero velocity despite actual displacement
        if (
          Math.abs(nextState.vx) < 0.05 &&
          Math.abs(nextState.vz) < 0.05 &&
          dtStateSec < 0.35
        ) {
          const dx = nextState.x - prevX;
          const dz = nextState.z - prevZ;
          if (dx * dx + dz * dz > 0.0025 && dx * dx + dz * dz < 225) {
            nextState.vx = round1(clampFinite(dx / dtStateSec, -45, 45, 0));
            nextState.vz = round1(clampFinite(dz / dtStateSec, -45, 45, 0));
          }
        }

        // Clear stale optional skill fields before assigning nextState
        client.snapshot.skillStyle = undefined;
        client.snapshot.skillForm = undefined;
        client.snapshot.skillProg = undefined;
        Object.assign(client.snapshot, nextState);
        if (isKo) {
          client.snapshot.hp = 0;
          client.snapshot.actionState = 'knocked_out';
          client.snapshot.forwardSpeed = 0;
          client.snapshot.vx = 0;
          client.snapshot.vz = 0;
          client.snapshot.skillStyle = undefined;
          client.snapshot.skillForm = undefined;
          client.snapshot.skillProg = undefined;
        } else {
          client.snapshot.maxHp = Math.max(50, nextState.maxHp || prevMaxHp);
          client.snapshot.hp = Math.min(client.snapshot.maxHp, Math.max(0, nextState.hp ?? prevHp));
        }
        client.snapshot.inSafeZone = isInsideSafeVillageZone(client.snapshot.x, client.snapshot.z);
        client.snapshot.lastSeenAt = now;
        return;
      }

      if (msg.type === 'profile') {
        if (now - client.lastProfileAt < MIN_PROFILE_INTERVAL_MS) return;
        client.lastProfileAt = now;
        const nextProfile = sanitizeOnlineProfile(msg.profile);
        client.snapshot.profile = nextProfile;
        client.snapshot.lastSeenAt = now;
        broadcast(
          {
            type: 'player:profile',
            playerId: joinedId,
            profile: nextProfile,
          },
          joinedId
        );
        return;
      }

      if (msg.type === 'chat') {
        if (now - client.lastChatAt < MIN_CHAT_INTERVAL_MS) return;
        const safeText = sanitizePlainText(msg.text, 160, '');
        if (!safeText) return;
        client.lastChatAt = now;
        const chatMsg: OnlineChatMessage = {
          id: crypto.randomUUID(),
          playerId: joinedId,
          senderName: client.snapshot.profile.name,
          text: safeText,
          timestamp: now,
        };
        pushChatMessage(chatMsg);
        return;
      }

      if (msg.type === 'vfx') {
        if (!consumeToken(client.vfxBucket, now)) return;
        const cleanVfx = sanitizeVfxEvent(msg.event, joinedId);
        if (!cleanVfx) return;
        // Anchor VFX near sender to prevent remote coordinate spoofing
        if (distSqXZ(cleanVfx.x, cleanVfx.z, client.snapshot.x, client.snapshot.z) > 40 * 40) {
          cleanVfx.x = client.snapshot.x;
          cleanVfx.y = client.snapshot.y;
          cleanVfx.z = client.snapshot.z;
        }
        broadcastNear(
          { type: 'vfx:event', event: cleanVfx },
          cleanVfx.x,
          cleanVfx.z,
          VFX_INTEREST_RADIUS,
          joinedId,
          true
        );
        return;
      }

      if (msg.type === 'tree:chop') {
        if (now - client.lastTreeChopAt < MIN_TREE_CHOP_INTERVAL_MS) return;
        client.lastTreeChopAt = now;
        const treeId = sanitizeSafeId(msg.treeId);
        if (!treeId) return;
        const fallDirYaw = round2(clampFinite(msg.fallDirYaw, -Math.PI * 4, Math.PI * 4, 0));

        // Relay wood chip VFX to nearby players
        broadcastNear(
          {
            type: 'vfx:event',
            event: {
              kind: 'tree_chop',
              sourceId: joinedId,
              x: client.snapshot.x,
              y: client.snapshot.y + 1.1,
              z: client.snapshot.z,
              yaw: fallDirYaw,
            },
          },
          client.snapshot.x,
          client.snapshot.z,
          100,
          joinedId,
          true
        );

        if (msg.felled && !choppedTrees.has(treeId) && choppedTrees.size < 250) {
          const respawnAtMs = now + TREE_RESPAWN_DURATION_MS;
          choppedTrees.set(treeId, { treeId, fallDirYaw, respawnAtMs });
          broadcastNear(
            {
              type: 'tree:update',
              treeId,
              chopped: true,
              fallDirYaw,
              respawnAtMs,
              byPlayerId: joinedId,
            },
            client.snapshot.x,
            client.snapshot.z,
            TREE_INTEREST_RADIUS,
            joinedId
          );
        }
        return;
      }

      if (msg.type === 'oni:hit') {
        if (!consumeToken(client.oniHitBucket, now)) return;
        if (client.snapshot.knockedOutUntilMs > now) return;

        const oniId = sanitizeSafeId(msg.oniId);
        const oni = sharedOnis.get(oniId);
        if (!oni || oni.snapshot.state === 'dying' || oni.snapshot.state === 'downed') return;

        // Latency-compensated reach validation (supports fast breathing dashes/waves without remote spoofing)
        const speedLead = Math.min(3.0, Math.hypot(client.snapshot.vx, client.snapshot.vz) * 0.16);
        const maxOniReach = 22.5 + speedLead;
        if (distSqXZ(client.snapshot.x, client.snapshot.z, oni.snapshot.x, oni.snapshot.z) > maxOniReach * maxOniReach) {
          return;
        }

        // Authoritatively bound damage based on player's geralPower (higher ceiling for heavy/riposte strikes)
        const maxReasonableDmg = Math.max(
          220,
          Math.round(client.snapshot.profile.geralPower * (msg.heavy ? 1.15 : 0.65) + 220)
        );
        const dealtDmg = Math.round(clampFinite(msg.damage, 1, maxReasonableDmg, 15));
        const postureGain = Math.round(clampFinite(msg.postureDamage, 0, 120, 15));

        const wasPostureBroken = oni.snapshot.state === 'posture_broken';
        oni.snapshot.hp = Math.max(0, oni.snapshot.hp - dealtDmg);
        if (!wasPostureBroken) {
          oni.snapshot.posture = Math.min(oni.snapshot.maxPosture, oni.snapshot.posture + postureGain);
          oni.postureDecayAccum = 0;
        }
        oni.snapshot.targetPlayerId = joinedId;
        oni.contributors.set(joinedId, (oni.contributors.get(joinedId) ?? 0) + dealtDmg);

        // Apply small server-validated knockback
        const kbX = clampFinite(msg.knockbackX, -2.5, 2.5, 0);
        const kbZ = clampFinite(msg.knockbackZ, -2.5, 2.5, 0);
        const nx = oni.snapshot.x + kbX * 0.4;
        const nz = oni.snapshot.z + kbZ * 0.4;
        if (!isInsideSafeVillageZone(nx, nz, 1.5)) {
          oni.snapshot.x = round2(nx);
          oni.snapshot.z = round2(nz);
        }

        if (oni.snapshot.hp <= 0) {
          oni.snapshot.hp = 0;
          oni.snapshot.state = 'downed';
          oni.stateEndsAtMs = now + 10_000;
          if (oni.snapshot.isRuinBoss && oni.snapshot.ruinId) {
            const ruin = sharedRuins.get(oni.snapshot.ruinId);
            if (ruin && !ruin.bossDefeated) {
              ruin.bossDefeated = true;
              ruin.nextResetAt = now + SHARED_RUIN_ENCOUNTER_RESET_MS;
              broadcast({ type: 'ruin:update', ruin });
            }
          }
        } else if (wasPostureBroken && msg.heavy) {
          // Consume posture_broken on a heavy/riposte strike so players cannot chain infinite ripostes
          oni.snapshot.posture = 0;
          oni.postureDecayAccum = 0;
          oni.snapshot.state = 'chase';
          oni.stateEndsAtMs = 0;
        } else if (
          oni.snapshot.posture >= oni.snapshot.maxPosture &&
          oni.snapshot.state !== 'posture_broken'
        ) {
          oni.snapshot.posture = oni.snapshot.maxPosture;
          oni.postureDecayAccum = 0;
          oni.snapshot.state = 'posture_broken';
          oni.stateEndsAtMs = now + ONI_POSTURE_BREAK_DURATION_MS;
        }
        return;
      }

      if (msg.type === 'oni:execute') {
        if (client.snapshot.knockedOutUntilMs > now) return;
        const oniId = sanitizeSafeId(msg.oniId);
        const oni = sharedOnis.get(oniId);
        if (!oni || oni.snapshot.state !== 'downed') return;
        if (distSqXZ(client.snapshot.x, client.snapshot.z, oni.snapshot.x, oni.snapshot.z) > 9 * 9) {
          return;
        }
        oni.contributors.set(joinedId, (oni.contributors.get(joinedId) ?? 0) + 1);
        finalizeOniDeathAndReward(oni, client.snapshot.profile.name, now, true);
        return;
      }

      if (msg.type === 'ruin:chest_open') {
        if (!isValidRuinId(msg.ruinId)) return;
        const chestId = sanitizeSafeId(msg.chestId);
        if (chestId !== 'chest_1' && chestId !== 'chest_2' && chestId !== 'chest_3') return;
        const ruin = sharedRuins.get(msg.ruinId);
        if (!ruin || !ruin.bossDefeated) return;
        const cfg = SHARED_RUIN_CONFIGS.find((c) => c.id === msg.ruinId);
        if (!cfg || distSqXZ(client.snapshot.x, client.snapshot.z, cfg.centerX, cfg.centerZ) > 85 * 85) {
          return;
        }
        if (!ruin.openedChestIds.includes(chestId)) {
          ruin.openedChestIds.push(chestId);
          broadcast({ type: 'ruin:update', ruin });
        }
        return;
      }

      if (msg.type === 'pvp:attack') {
        if (!consumeToken(client.pvpBucket, now)) return;

        const targetId = sanitizeSafeId(msg.targetId);
        if (!targetId || targetId === joinedId) return;
        const target = onlineClients.get(targetId);
        if (!target) return;

        const sendBlockedNotice = (
          reason: 'safe_zone' | 'same_party' | 'knocked_out' | 'shielded' | 'out_of_range',
          message: string
        ) => {
          if (now - client.lastPvpBlockNoticeAt < 1_400) return;
          client.lastPvpBlockNoticeAt = now;
          sendJson(ws, { type: 'pvp:blocked', reason, message });
        };

        // 1. Neither player may be knocked out
        if (client.snapshot.knockedOutUntilMs > now) return;
        if (target.snapshot.knockedOutUntilMs > now) {
          sendBlockedNotice('knocked_out', 'Este jogador já está nocauteado.');
          return;
        }

        // 2. Party friendly-fire strictly disabled!
        if (areInSameParty(client, target)) {
          sendBlockedNotice('same_party', 'Membros da mesma Party não causam dano entre si.');
          return;
        }

        // 3. Authoritative Village Safe Zone check on BOTH attacker and target
        const attackerSafe = isInsideSafeVillageZone(client.snapshot.x, client.snapshot.z);
        const targetSafe = isInsideSafeVillageZone(target.snapshot.x, target.snapshot.z);
        client.snapshot.inSafeZone = attackerSafe;
        target.snapshot.inSafeZone = targetSafe;
        if (attackerSafe || targetSafe) {
          sendBlockedNotice('safe_zone', 'Zona Segura da Vila: PvP desativado dentro das vilas.');
          return;
        }

        // 4. Recovery shield check
        if (target.snapshot.pvpShieldUntilMs > now) {
          sendBlockedNotice('shielded', 'Jogador recém-levantado está brevemente protegido.');
          return;
        }

        // 5. Latency-compensated reach validation (allows breathing form waves up to ~17.5m)
        const speedLead = Math.min(2.2, Math.hypot(client.snapshot.vx, client.snapshot.vz) * 0.14);
        const maxReach = (msg.formIndex ? 15.8 : 5.8) + speedLead;
        if (distSqXZ(client.snapshot.x, client.snapshot.z, target.snapshot.x, target.snapshot.z) > maxReach * maxReach) {
          return;
        }

        // 6. Server-authoritative PvP damage clamping (prevents cheated instant-kills while respecting power)
        const targetMaxHp = Math.max(80, target.snapshot.maxHp);
        const requested = clampFinite(msg.damage, 5, 50_000, 20);
        const powerRatio = clampFinite(
          client.snapshot.profile.geralPower / Math.max(100, target.snapshot.profile.geralPower),
          0.45,
          2.2,
          1.0
        );
        const capFraction = msg.heavy || msg.formIndex ? 0.36 : 0.22;
        const guardMult = target.snapshot.isGuarding ? 0.38 : 1.0;
        const finalDamage = Math.max(
          6,
          Math.round(Math.min(requested * 0.45 * powerRatio, targetMaxHp * capFraction) * guardMult)
        );

        target.snapshot.hp = Math.max(0, target.snapshot.hp - finalDamage);
        const knockedOut = target.snapshot.hp <= 0;
        let knockoutUntilMs = 0;
        if (knockedOut) {
          knockoutUntilMs = now + PVP_KNOCKOUT_DURATION_MS;
          target.snapshot.knockedOutUntilMs = knockoutUntilMs;
          target.snapshot.actionState = 'knocked_out';
          target.snapshot.forwardSpeed = 0;
        }

        const kbX = round2(clampFinite(msg.knockbackX, -14, 14, 0));
        const kbZ = round2(clampFinite(msg.knockbackZ, -14, 14, 0));
        const styleStr =
          typeof msg.style === 'string' && msg.style.trim()
            ? sanitizePlainText(msg.style, 44, '')
            : null;

        const wasGuarded = Boolean(target.snapshot.isGuarding);
        broadcastNear(
          {
            type: 'pvp:damaged',
            attackerId: joinedId,
            attackerName: client.snapshot.profile.name,
            targetId,
            damage: finalDamage,
            targetHp: target.snapshot.hp,
            targetMaxHp,
            knockbackX: kbX,
            knockbackZ: kbZ,
            knockedOut,
            knockoutUntilMs,
            heavy: Boolean(msg.heavy),
            guarded: wasGuarded,
            style: styleStr,
          },
          target.snapshot.x,
          target.snapshot.z,
          VFX_INTEREST_RADIUS
        );

        broadcastNear(
          {
            type: 'vfx:event',
            event: {
              kind: knockedOut ? 'knockout' : 'pvp_hit',
              sourceId: joinedId,
              x: target.snapshot.x,
              y: target.snapshot.y + 1.15,
              z: target.snapshot.z,
              yaw: client.snapshot.yaw,
              style: styleStr,
              heavy: Boolean(msg.heavy),
            },
          },
          target.snapshot.x,
          target.snapshot.z,
          VFX_INTEREST_RADIUS,
          undefined,
          true
        );
        return;
      }

      // --- UNLIMITED PARTY SYSTEM ---
      if (
        msg.type === 'party:create' ||
        msg.type === 'party:invite' ||
        msg.type === 'party:respond' ||
        msg.type === 'party:leave' ||
        msg.type === 'party:kick'
      ) {
        if (now - client.lastPartyActionAt < MIN_PARTY_ACTION_INTERVAL_MS) return;
        client.lastPartyActionAt = now;

        if (msg.type === 'party:create') {
          if (client.snapshot.partyId) {
            removePlayerFromCurrentParty(joinedId, true);
          }
          const partyId = `pty_${crypto.randomUUID().slice(0, 8)}`;
          parties.set(partyId, {
            id: partyId,
            leaderId: joinedId,
            memberIds: new Set([joinedId]),
            createdAt: now,
          });
          client.snapshot.partyId = partyId;
          sendJson(ws, {
            type: 'party:notice',
            message: 'Party criada! Convide quantos jogadores quiser — fogo amigo desativado.',
          });
          broadcastParties();
          return;
        }

        if (msg.type === 'party:invite') {
          const targetId = sanitizeSafeId(msg.targetPlayerId);
          if (!targetId || targetId === joinedId) return;
          const target = onlineClients.get(targetId);
          if (!target) {
            sendJson(ws, { type: 'party:notice', message: 'Jogador não está mais online.' });
            return;
          }

          // Auto-create party if inviter isn't in one yet
          let partyId = client.snapshot.partyId;
          if (!partyId || !parties.has(partyId)) {
            partyId = `pty_${crypto.randomUUID().slice(0, 8)}`;
            parties.set(partyId, {
              id: partyId,
              leaderId: joinedId,
              memberIds: new Set([joinedId]),
              createdAt: now,
            });
            client.snapshot.partyId = partyId;
            broadcastParties();
          }
          const party = parties.get(partyId)!;
          if (party.leaderId !== joinedId) {
            sendJson(ws, {
              type: 'party:notice',
              message: 'Apenas o líder da Party pode enviar convites.',
            });
            return;
          }
          if (party.memberIds.has(targetId)) {
            sendJson(ws, {
              type: 'party:notice',
              message: `${target.snapshot.profile.name} já faz parte da sua Party.`,
            });
            return;
          }

          // Deduplicate pending invites for the same (party, target) pair with a short cooldown
          for (const [existingId, existingRec] of pendingInvites.entries()) {
            if (existingRec.invite.partyId === partyId && existingRec.targetPlayerId === targetId) {
              if (now - existingRec.createdAt < 2_500) {
                sendJson(ws, {
                  type: 'party:notice',
                  message: `Convite já enviado para ${target.snapshot.profile.name}. Aguarde resposta.`,
                });
                return;
              }
              pendingInvites.delete(existingId);
            }
          }
          if (pendingInvites.size >= 200) {
            const oldestKey = pendingInvites.keys().next().value;
            if (oldestKey) pendingInvites.delete(oldestKey);
          }

          const inviteId = `inv_${crypto.randomUUID().slice(0, 10)}`;
          const invite: OnlinePartyInvite = {
            inviteId,
            partyId,
            fromPlayerId: joinedId,
            fromPlayerName: client.snapshot.profile.name,
            expiresAt: now + 30_000,
          };
          pendingInvites.set(inviteId, { invite, targetPlayerId: targetId, createdAt: now });
          sendJson(target.ws, { type: 'party:invite', invite });
          sendJson(ws, {
            type: 'party:notice',
            message: `Convite de Party enviado para ${target.snapshot.profile.name}.`,
          });
          return;
        }

        if (msg.type === 'party:respond') {
          const inviteId = sanitizeSafeId(msg.inviteId);
          const rec = pendingInvites.get(inviteId);
          if (!rec || rec.targetPlayerId !== joinedId) return;
          pendingInvites.delete(inviteId);

          if (now >= rec.invite.expiresAt) {
            sendJson(ws, { type: 'party:notice', message: 'O convite de Party expirou.' });
            return;
          }

          const inviter = onlineClients.get(rec.invite.fromPlayerId);
          if (!msg.accept) {
            if (inviter) {
              sendJson(inviter.ws, {
                type: 'party:notice',
                message: `${client.snapshot.profile.name} recusou o convite da Party.`,
              });
            }
            return;
          }

          const party = parties.get(rec.invite.partyId);
          if (!party) {
            sendJson(ws, { type: 'party:notice', message: 'Essa Party não existe mais.' });
            return;
          }

          if (client.snapshot.partyId && client.snapshot.partyId !== party.id) {
            removePlayerFromCurrentParty(joinedId, true);
          }

          party.memberIds.add(joinedId);
          client.snapshot.partyId = party.id;
          for (const mid of party.memberIds) {
            const mc = onlineClients.get(mid);
            if (mc) {
              sendJson(mc.ws, {
                type: 'party:notice',
                message:
                  mid === joinedId
                    ? `Você entrou na Party de ${rec.invite.fromPlayerName}!`
                    : `${client.snapshot.profile.name} entrou na Party!`,
              });
            }
          }
          broadcastParties();
          return;
        }

        if (msg.type === 'party:leave') {
          if (!client.snapshot.partyId) return;
          removePlayerFromCurrentParty(joinedId, true);
          sendJson(ws, { type: 'party:notice', message: 'Você saiu da Party.' });
          return;
        }

        if (msg.type === 'party:kick') {
          const targetId = sanitizeSafeId(msg.targetPlayerId);
          if (!targetId || targetId === joinedId) return;
          const partyId = client.snapshot.partyId;
          if (!partyId) return;
          const party = parties.get(partyId);
          if (!party || party.leaderId !== joinedId || !party.memberIds.has(targetId)) return;
          removePlayerFromCurrentParty(targetId, false);
          const kicked = onlineClients.get(targetId);
          if (kicked) {
            sendJson(kicked.ws, {
              type: 'party:notice',
              message: 'Você foi removido da Party pelo líder.',
            });
          }
          sendJson(ws, {
            type: 'party:notice',
            message: `${kicked?.snapshot.profile.name || 'Jogador'} foi removido da Party.`,
          });
        }
      }
    });

    ws.on('close', () => {
      clearTimeout(handshakeDeadline);
      releasePending();
      if (joinedId) {
        removePlayer(joinedId);
        joinedId = null;
      }
    });

    ws.on('error', () => {
      clearTimeout(handshakeDeadline);
      releasePending();
      if (joinedId) {
        removePlayer(joinedId);
        joinedId = null;
      }
    });
  });

  // 20 Hz Authoritative Simulation & Batched Snapshot Loop
  let lastTickAt = Date.now();
  const worldTickTimer = setInterval(() => {
    const now = Date.now();
    const dt = Math.min(0.15, Math.max(0.01, (now - lastTickAt) / 1000));
    lastTickAt = now;
    stepAuthoritativeWorld(now, dt);
  }, WORLD_TICK_MS);

  // Periodic heartbeat to evict stale/disconnected sockets cleanly
  const heartbeatTimer = setInterval(() => {
    const now = Date.now();
    for (const [id, client] of onlineClients.entries()) {
      if (
        client.ws.readyState !== WebSocket.OPEN ||
        now - client.lastHeartbeatAt > CLIENT_STALE_TIMEOUT_MS
      ) {
        try {
          client.ws.terminate();
        } catch {
          // ignore
        }
        removePlayer(id);
        continue;
      }
      try {
        client.ws.ping();
      } catch {
        removePlayer(id);
      }
    }
  }, HEARTBEAT_INTERVAL_MS);

  httpServer.on('close', () => {
    clearInterval(worldTickTimer);
    clearInterval(heartbeatTimer);
    wss.close();
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(
      `[Online Server] ${ONLINE_SERVER_NAME} (v${REQUIRED_GAME_VERSION}, protocolo ${ONLINE_PROTOCOL_VERSION}, capacidade ${MAX_ONLINE_PLAYERS} jogadores) ativo na porta ${PORT}`
    );
  });
}

startServer().catch((err) => {
  console.error('[Online Server] Falha ao iniciar servidor:', err);
  process.exit(1);
});
