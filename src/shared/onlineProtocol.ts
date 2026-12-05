import type {
  BreathingStyleId,
  CharacterAppearance,
  EquippedWeaponId,
  RuinRank,
} from '../types/game';
import type { SharedRuinId } from './worldZones';

/**
 * Single source of truth for the latest game version & Online Server Protocol.
 * Both the browser client and the authoritative Express/WebSocket server validate
 * against these constants so the Online Mode ONLY runs on the latest game version.
 */
export const GAME_VERSION = '2.4.0';
export const ONLINE_PROTOCOL_VERSION = 5;

export const ONLINE_SERVER_ID = 'servidor-unico-taisho';
export const ONLINE_SERVER_NAME = 'Servidor Único · Era Taishō';
export const MIN_ONLINE_PLAYERS = 10;
export const MAX_ONLINE_PLAYERS = 24;

export const PVP_KNOCKOUT_DURATION_MS = 6_000;
export const PVP_RECOVERY_SHIELD_MS = 3_000;
export const TREE_RESPAWN_DURATION_MS = 24_000;

export const WS_CLOSE_VERSION_MISMATCH = 4001;
export const WS_CLOSE_SERVER_FULL = 4002;
export const WS_CLOSE_INVALID_HANDSHAKE = 4003;

export type WorldMode = 'offline' | 'online';
export type SharedWeatherType = 'clear' | 'fog' | 'rain';

export type OnlineActionState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'fall'
  | 'roll'
  | 'attack'
  | 'heavy_attack'
  | 'running_attack'
  | 'jump_attack'
  | 'guard'
  | 'guard_counter'
  | 'guard_break'
  | 'hit_stagger'
  | 'parry'
  | 'riposte'
  | 'execute_finisher'
  | 'exercise'
  | 'breathing'
  | 'knocked_out'
  | 'dead';

/** Compact bitmask flags packed into OnlineTickPlayerDelta.f */
export const PLAYER_FLAG_GROUNDED = 1 << 0;
export const PLAYER_FLAG_SPRINTING = 1 << 1;
export const PLAYER_FLAG_BREATHING = 1 << 2;
export const PLAYER_FLAG_GUARDING = 1 << 3;
export const PLAYER_FLAG_SHEATHED = 1 << 4;
export const PLAYER_FLAG_SAFE_ZONE = 1 << 5;

export function packPlayerFlags(flags: {
  isGrounded: boolean;
  isSprinting: boolean;
  isBreathing: boolean;
  isGuarding: boolean;
  isKatanaSheathed: boolean;
  inSafeZone: boolean;
}): number {
  let mask = 0;
  if (flags.isGrounded) mask |= PLAYER_FLAG_GROUNDED;
  if (flags.isSprinting) mask |= PLAYER_FLAG_SPRINTING;
  if (flags.isBreathing) mask |= PLAYER_FLAG_BREATHING;
  if (flags.isGuarding) mask |= PLAYER_FLAG_GUARDING;
  if (flags.isKatanaSheathed) mask |= PLAYER_FLAG_SHEATHED;
  if (flags.inSafeZone) mask |= PLAYER_FLAG_SAFE_ZONE;
  return mask;
}

export type OnlineSkillStyleKey = 'thunder' | 'flame' | 'water';

export interface OnlinePlayerProfile {
  name: string;
  appearance: CharacterAppearance;
  equippedWeapon: EquippedWeaponId;
  nichirinBladeColorHex?: string;
  equippedLantern: boolean;
  learnedBreathingStyle: BreathingStyleId | null;
  geralPower: number;
  slayerRankLabel: string;
  isCorpsUniform: boolean;
}

export interface OnlinePlayerStateUpdate {
  x: number;
  y: number;
  z: number;
  yaw: number;
  vx: number;
  vy: number;
  vz: number;
  forwardSpeed: number;
  isGrounded: boolean;
  isSprinting: boolean;
  isBreathing: boolean;
  isGuarding: boolean;
  isKatanaSheathed: boolean;
  actionState: OnlineActionState;
  comboStep: number;
  hp: number;
  maxHp: number;
  /** Optional active Breathing Form choreography sync (omitted when idle to save bandwidth) */
  skillStyle?: OnlineSkillStyleKey | null;
  skillForm?: number;
  /** Normalized progress 0..100 integer percent */
  skillProg?: number;
}

export interface OnlinePlayerSnapshot extends OnlinePlayerStateUpdate {
  id: string;
  profile: OnlinePlayerProfile;
  partyId: string | null;
  inSafeZone: boolean;
  knockedOutUntilMs: number;
  pvpShieldUntilMs: number;
  joinedAt: number;
  lastSeenAt: number;
}

/** Compact delta sent inside 20 Hz batched world ticks for nearby players */
export interface OnlineTickPlayerDelta {
  id: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  vx: number;
  vy?: number; // omitted when 0 (grounded steady)
  vz: number;
  fs: number; // forwardSpeed
  f: number; // bitmask of PLAYER_FLAG_*
  act: OnlineActionState;
  cs?: number; // comboStep (omitted when 0)
  hp: number;
  mhp: number;
  ko?: number; // knockedOutUntilMs (omitted when awake/0)
  pid?: string | null; // partyId (omitted when null)
  sks?: OnlineSkillStyleKey; // active breathing style key (omitted when idle)
  skf?: number; // active breathing form index 1..10
  skp?: number; // active breathing form progress 0..100
}

export interface OnlinePartySnapshot {
  id: string;
  leaderId: string;
  memberIds: string[];
  createdAt: number;
}

export interface OnlinePartyInvite {
  inviteId: string;
  partyId: string;
  fromPlayerId: string;
  fromPlayerName: string;
  expiresAt: number;
}

export type SharedOniTier = 'Menor' | 'Rastreador' | 'Lua Inferior' | 'Lua Superior';
export type SharedOniStateKind =
  | 'spawning'
  | 'patrol'
  | 'chase'
  | 'attack'
  | 'posture_broken'
  | 'downed'
  | 'dying';

export interface OnlineOniSnapshot {
  id: string;
  name: string;
  tier: SharedOniTier;
  ruinId?: SharedRuinId;
  ruinRank?: RuinRank;
  isRuinBoss?: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  posture: number;
  maxPosture: number;
  powerLevel: number;
  expReward: number;
  state: SharedOniStateKind;
  targetPlayerId: string | null;
  attackTick: number;
}

/** Compact dynamic delta sent inside 20 Hz batched world ticks for known nearby Onis */
export interface OnlineTickOniDelta {
  id: string;
  x: number;
  z: number;
  yaw: number;
  hp: number;
  p: number; // posture
  st: SharedOniStateKind;
  atk: number; // attackTick
  tgt: string | null; // targetPlayerId
}

export interface OnlineRuinSnapshot {
  ruinId: SharedRuinId;
  currentRank: RuinRank;
  nextRankChangeAt: number;
  bossDefeated: boolean;
  openedChestIds: string[];
  nextResetAt: number;
  cycleEpoch: number;
}

export interface OnlineChoppedTree {
  treeId: string;
  fallDirYaw: number;
  respawnAtMs: number;
}

export type OnlineVfxKind =
  | 'slash_basic'
  | 'breathing_form'
  | 'dodge_roll'
  | 'impact_burst'
  | 'parry_flash'
  | 'guard_block'
  | 'katana_ground'
  | 'oni_death'
  | 'oni_sunburn'
  | 'oni_feast'
  | 'pvp_hit'
  | 'knockout'
  | 'tree_chop';

export interface OnlineVfxEvent {
  kind: OnlineVfxKind;
  sourceId: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  style?: string | null;
  formIndex?: number;
  comboStep?: number;
  heavy?: boolean;
  targetX?: number;
  targetY?: number;
  targetZ?: number;
  durationSec?: number;
}

export interface OnlineChatMessage {
  id: string;
  playerId: string;
  senderName: string;
  text: string;
  timestamp: number;
  system?: boolean;
}

export interface ServerStatusResponse {
  serverId: string;
  serverName: string;
  latestVersion: string;
  protocolVersion: number;
  onlineCount: number;
  maxPlayers: number;
  minSupportedPlayers: number;
  compatible: boolean;
  reason?: 'version_mismatch' | 'server_full' | 'ok';
  serverTimeMs: number;
}

export type ClientToServerMessage =
  | {
      type: 'join';
      clientVersion: string;
      protocolVersion: number;
      resumeToken?: string;
      profile: OnlinePlayerProfile;
      state: OnlinePlayerStateUpdate;
    }
  | {
      type: 'state';
      state: OnlinePlayerStateUpdate;
    }
  | {
      type: 'profile';
      profile: OnlinePlayerProfile;
    }
  | {
      type: 'chat';
      text: string;
    }
  | {
      type: 'ping';
      clientTimeMs: number;
    }
  | {
      type: 'vfx';
      event: Omit<OnlineVfxEvent, 'sourceId'>;
    }
  | {
      type: 'pvp:attack';
      targetId: string;
      damage: number;
      knockbackX: number;
      knockbackZ: number;
      heavy: boolean;
      style?: string | null;
      formIndex?: number;
    }
  | {
      type: 'oni:hit';
      oniId: string;
      damage: number;
      postureDamage: number;
      heavy: boolean;
      knockbackX: number;
      knockbackZ: number;
    }
  | {
      type: 'oni:execute';
      oniId: string;
    }
  | {
      type: 'ruin:chest_open';
      ruinId: SharedRuinId;
      chestId: string;
    }
  | {
      type: 'tree:chop';
      treeId: string;
      fallDirYaw: number;
      felled: boolean;
    }
  | {
      type: 'party:create';
    }
  | {
      type: 'party:invite';
      targetPlayerId: string;
    }
  | {
      type: 'party:respond';
      inviteId: string;
      accept: boolean;
    }
  | {
      type: 'party:leave';
    }
  | {
      type: 'party:kick';
      targetPlayerId: string;
    };

export type ServerToClientMessage =
  | {
      type: 'init';
      selfId: string;
      sessionToken: string;
      resumed?: boolean;
      serverId: string;
      serverName: string;
      latestVersion: string;
      maxPlayers: number;
      minSupportedPlayers: number;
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
  | {
      type: 'world:tick';
      tick: number;
      serverTimeMs: number;
      weather: SharedWeatherType;
      players: OnlineTickPlayerDelta[];
      oniSpawns?: OnlineOniSnapshot[];
      onis: OnlineTickOniDelta[];
      oniRemoved?: string[];
    }
  | {
      type: 'player:joined';
      player: OnlinePlayerSnapshot;
      onlineCount: number;
    }
  | {
      type: 'player:left';
      playerId: string;
      onlineCount: number;
    }
  | {
      type: 'player:state';
      playerId: string;
      state: OnlinePlayerStateUpdate;
    }
  | {
      type: 'player:profile';
      playerId: string;
      profile: OnlinePlayerProfile;
    }
  | {
      type: 'vfx:event';
      event: OnlineVfxEvent;
    }
  | {
      type: 'pvp:damaged';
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
  | {
      type: 'pvp:recovered';
      playerId: string;
      hp: number;
      maxHp: number;
      shieldUntilMs: number;
    }
  | {
      type: 'pvp:blocked';
      reason: 'safe_zone' | 'same_party' | 'knocked_out' | 'shielded' | 'out_of_range';
      message: string;
    }
  | {
      type: 'oni:reward';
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
  | {
      type: 'ruin:update';
      ruin: OnlineRuinSnapshot;
    }
  | {
      type: 'tree:update';
      treeId: string;
      chopped: boolean;
      fallDirYaw: number;
      respawnAtMs: number;
      byPlayerId?: string;
    }
  | {
      type: 'party:sync';
      parties: OnlinePartySnapshot[];
    }
  | {
      type: 'party:invite';
      invite: OnlinePartyInvite;
    }
  | {
      type: 'party:notice';
      message: string;
    }
  | {
      type: 'chat:message';
      message: OnlineChatMessage;
    }
  | {
      type: 'pong';
      clientTimeMs: number;
      serverTimeMs: number;
    }
  | {
      type: 'version_mismatch';
      requiredVersion: string;
      clientVersion: string;
      message: string;
    }
  | {
      type: 'server_full';
      onlineCount: number;
      maxPlayers: number;
      message: string;
    }
  | {
      type: 'error';
      code: string;
      message: string;
    };

const VALID_ACTIONS: ReadonlySet<string> = new Set<OnlineActionState>([
  'idle',
  'walk',
  'run',
  'jump',
  'fall',
  'roll',
  'attack',
  'heavy_attack',
  'running_attack',
  'jump_attack',
  'guard',
  'guard_counter',
  'guard_break',
  'hit_stagger',
  'parry',
  'riposte',
  'execute_finisher',
  'exercise',
  'breathing',
  'knocked_out',
  'dead',
]);

const VALID_SKILL_STYLES: ReadonlySet<string> = new Set<OnlineSkillStyleKey>([
  'thunder',
  'flame',
  'water',
]);

const VALID_WEAPONS: ReadonlySet<string> = new Set<EquippedWeaponId>([
  'none',
  'katana_bamboo',
  'katana_wood',
  'katana_iron',
  'katana_steel',
  'katana_nichirin_slayer',
  'katana_thunder_ruin',
  'katana_flame_ruin',
  'katana_water_ruin',
  'katana_black_ruin',
  'axe_woodcutter',
]);

const VALID_VFX_KINDS: ReadonlySet<string> = new Set<OnlineVfxKind>([
  'slash_basic',
  'breathing_form',
  'dodge_roll',
  'impact_burst',
  'parry_flash',
  'guard_block',
  'katana_ground',
  'oni_death',
  'oni_sunburn',
  'oni_feast',
  'pvp_hit',
  'knockout',
  'tree_chop',
]);

const VALID_RUIN_IDS: ReadonlySet<string> = new Set<SharedRuinId>([
  'raiko',
  'narukami',
  'emmei',
  'kagutsuchi',
  'mizuchi',
  'wadatsumi',
]);

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const SAFE_ID_RE = /^[a-zA-Z0-9_-]{1,64}$/;

export function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function sanitizePlainText(input: unknown, maxLen: number, fallback = ''): string {
  if (typeof input !== 'string') return fallback;
  const cleaned = input
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : fallback;
}

export function clampFinite(value: unknown, min: number, max: number, fallback = 0): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function isValidRuinId(input: unknown): input is SharedRuinId {
  return typeof input === 'string' && VALID_RUIN_IDS.has(input);
}

export function sanitizeSafeId(input: unknown, fallback = ''): string {
  if (typeof input === 'string' && SAFE_ID_RE.test(input)) return input;
  return fallback;
}

function sanitizeHexColor(input: unknown, fallback: string): string {
  if (typeof input === 'string' && HEX_COLOR_RE.test(input)) return input;
  return fallback;
}

function sanitizeOptionalHexColor(input: unknown): string | undefined {
  if (typeof input === 'string' && HEX_COLOR_RE.test(input)) return input;
  return undefined;
}

function sanitizeOptionalSafeId(input: unknown): string | undefined {
  if (typeof input === 'string' && SAFE_ID_RE.test(input)) return input;
  return undefined;
}

export function sanitizeAppearance(input: unknown): CharacterAppearance {
  const raw = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  return {
    skinTone: sanitizeHexColor(raw.skinTone, '#f5d0b5'),
    hairColor: sanitizeHexColor(raw.hairColor, '#1e1b24'),
    eyeColor: sanitizeHexColor(raw.eyeColor, '#dc2626'),
    hairStyle: sanitizeSafeId(raw.hairStyle, 'spiky_slayer') as CharacterAppearance['hairStyle'],
    clothingStyle: sanitizeSafeId(
      raw.clothingStyle,
      'villager_indigo_hemp'
    ) as CharacterAppearance['clothingStyle'],
    faceStyle: sanitizeSafeId(raw.faceStyle, 'face_01_determined') as CharacterAppearance['faceStyle'],
    eyeStyle: sanitizeOptionalSafeId(raw.eyeStyle) as CharacterAppearance['eyeStyle'],
    browStyle: sanitizeOptionalSafeId(raw.browStyle) as CharacterAppearance['browStyle'],
    noseStyle: sanitizeOptionalSafeId(raw.noseStyle) as CharacterAppearance['noseStyle'],
    mouthStyle: sanitizeOptionalSafeId(raw.mouthStyle) as CharacterAppearance['mouthStyle'],
    specialMark: sanitizeOptionalSafeId(raw.specialMark) as CharacterAppearance['specialMark'],
    storeOutfitId: sanitizeOptionalSafeId(raw.storeOutfitId),
    storeHaoriId: sanitizeOptionalSafeId(raw.storeHaoriId),
  };
}

export function sanitizeOnlineProfile(input: unknown): OnlinePlayerProfile {
  const raw = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const weaponStr =
    typeof raw.equippedWeapon === 'string' && VALID_WEAPONS.has(raw.equippedWeapon)
      ? (raw.equippedWeapon as EquippedWeaponId)
      : 'none';
  const breathingClean = sanitizePlainText(raw.learnedBreathingStyle, 44, '');
  const breathingStr: BreathingStyleId | null = breathingClean.length > 0 ? breathingClean : null;

  return {
    name: sanitizePlainText(raw.name, 26, 'Caçador Anônimo'),
    appearance: sanitizeAppearance(raw.appearance),
    equippedWeapon: weaponStr,
    nichirinBladeColorHex: sanitizeOptionalHexColor(raw.nichirinBladeColorHex),
    equippedLantern: Boolean(raw.equippedLantern),
    learnedBreathingStyle: breathingStr,
    geralPower: Math.round(clampFinite(raw.geralPower, 1, 9_999_999, 100)),
    slayerRankLabel: sanitizePlainText(raw.slayerRankLabel, 24, 'Jovem da Vila'),
    isCorpsUniform: Boolean(raw.isCorpsUniform),
  };
}

export function sanitizeOnlineState(input: unknown): OnlinePlayerStateUpdate {
  const raw = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const actionStr =
    typeof raw.actionState === 'string' && VALID_ACTIONS.has(raw.actionState)
      ? (raw.actionState as OnlineActionState)
      : 'idle';
  const maxHp = Math.round(clampFinite(raw.maxHp, 50, 250_000, 120));
  const hp = Math.round(clampFinite(raw.hp, 0, maxHp, maxHp));
  const skillStyle =
    typeof raw.skillStyle === 'string' && VALID_SKILL_STYLES.has(raw.skillStyle)
      ? (raw.skillStyle as OnlineSkillStyleKey)
      : null;
  const skillForm = skillStyle ? Math.round(clampFinite(raw.skillForm, 0, 10, 0)) : 0;
  const skillProg =
    skillStyle && skillForm > 0 ? Math.round(clampFinite(raw.skillProg, 0, 100, 0)) : 0;

  return {
    x: round2(clampFinite(raw.x, -12000, 12000, 0)),
    y: round2(clampFinite(raw.y, -200, 2000, 0)),
    z: round2(clampFinite(raw.z, -12000, 12000, 0)),
    yaw: round2(clampFinite(raw.yaw, -Math.PI * 4, Math.PI * 4, 0)),
    vx: round1(clampFinite(raw.vx, -60, 60, 0)),
    vy: round1(clampFinite(raw.vy, -60, 60, 0)),
    vz: round1(clampFinite(raw.vz, -60, 60, 0)),
    forwardSpeed: round1(clampFinite(raw.forwardSpeed, 0, 45, 0)),
    isGrounded: raw.isGrounded !== false,
    isSprinting: Boolean(raw.isSprinting),
    isBreathing: Boolean(raw.isBreathing),
    isGuarding: Boolean(raw.isGuarding),
    isKatanaSheathed: raw.isKatanaSheathed !== false,
    actionState: actionStr,
    comboStep: Math.round(clampFinite(raw.comboStep, 0, 5, 0)),
    hp,
    maxHp,
    ...(skillStyle && skillForm > 0 ? { skillStyle, skillForm, skillProg } : {}),
  };
}

export function sanitizeVfxEvent(
  input: unknown,
  sourceId: string
): OnlineVfxEvent | null {
  if (!input || typeof input !== 'object') return null;
  const raw = input as Record<string, unknown>;
  if (typeof raw.kind !== 'string' || !VALID_VFX_KINDS.has(raw.kind)) return null;
  return {
    kind: raw.kind as OnlineVfxKind,
    sourceId,
    x: round2(clampFinite(raw.x, -12000, 12000, 0)),
    y: round2(clampFinite(raw.y, -200, 2000, 0)),
    z: round2(clampFinite(raw.z, -12000, 12000, 0)),
    yaw: round2(clampFinite(raw.yaw, -Math.PI * 4, Math.PI * 4, 0)),
    style:
      typeof raw.style === 'string' && raw.style.trim()
        ? sanitizePlainText(raw.style, 44, '')
        : null,
    formIndex:
      typeof raw.formIndex === 'number'
        ? Math.round(clampFinite(raw.formIndex, 1, 12, 1))
        : undefined,
    comboStep:
      typeof raw.comboStep === 'number'
        ? Math.round(clampFinite(raw.comboStep, 0, 5, 0))
        : undefined,
    heavy: Boolean(raw.heavy),
    targetX:
      typeof raw.targetX === 'number'
        ? round2(clampFinite(raw.targetX, -12000, 12000, 0))
        : undefined,
    targetY:
      typeof raw.targetY === 'number'
        ? round2(clampFinite(raw.targetY, -200, 2000, 0))
        : undefined,
    targetZ:
      typeof raw.targetZ === 'number'
        ? round2(clampFinite(raw.targetZ, -12000, 12000, 0))
        : undefined,
    durationSec:
      typeof raw.durationSec === 'number'
        ? round2(clampFinite(raw.durationSec, 0.1, 8.0, 0.5))
        : undefined,
  };
}
