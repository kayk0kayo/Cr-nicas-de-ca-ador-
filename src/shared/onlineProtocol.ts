import type {
  BreathingStyleId,
  CharacterAppearance,
  EquippedWeaponId,
} from '../types/game';

/**
 * Single source of truth for the latest game version & Online Server Protocol.
 * Both the browser client and the authoritative Express/WebSocket server validate
 * against these constants so the Online Mode ONLY runs on the latest game version.
 */
export const GAME_VERSION = '2.4.0';
export const ONLINE_PROTOCOL_VERSION = 1;

export const ONLINE_SERVER_ID = 'servidor-unico-taisho';
export const ONLINE_SERVER_NAME = 'Servidor Único · Era Taishō';
export const MIN_ONLINE_PLAYERS = 10;
export const MAX_ONLINE_PLAYERS = 24;

export const WS_CLOSE_VERSION_MISMATCH = 4001;
export const WS_CLOSE_SERVER_FULL = 4002;
export const WS_CLOSE_INVALID_HANDSHAKE = 4003;

export type WorldMode = 'offline' | 'online';

export type OnlineActionState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'fall'
  | 'roll'
  | 'attack'
  | 'heavy_attack'
  | 'guard'
  | 'breathing'
  | 'dead';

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
}

export interface OnlinePlayerSnapshot extends OnlinePlayerStateUpdate {
  id: string;
  profile: OnlinePlayerProfile;
  joinedAt: number;
  lastSeenAt: number;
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
    };

export type ServerToClientMessage =
  | {
      type: 'init';
      selfId: string;
      serverId: string;
      serverName: string;
      latestVersion: string;
      maxPlayers: number;
      minSupportedPlayers: number;
      serverTimeMs: number;
      worldClockBaseMs: number;
      players: OnlinePlayerSnapshot[];
      recentChat: OnlineChatMessage[];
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
  'guard',
  'breathing',
  'dead',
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

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const SAFE_ID_RE = /^[a-zA-Z0-9_-]{1,48}$/;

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

function sanitizeHexColor(input: unknown, fallback: string): string {
  if (typeof input === 'string' && HEX_COLOR_RE.test(input)) return input;
  return fallback;
}

function sanitizeOptionalHexColor(input: unknown): string | undefined {
  if (typeof input === 'string' && HEX_COLOR_RE.test(input)) return input;
  return undefined;
}

function sanitizeSafeId(input: unknown, fallback: string): string {
  if (typeof input === 'string' && SAFE_ID_RE.test(input)) return input;
  return fallback;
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

  return {
    x: clampFinite(raw.x, -12000, 12000, 0),
    y: clampFinite(raw.y, -200, 2000, 0),
    z: clampFinite(raw.z, -12000, 12000, 0),
    yaw: clampFinite(raw.yaw, -Math.PI * 4, Math.PI * 4, 0),
    vx: clampFinite(raw.vx, -60, 60, 0),
    vy: clampFinite(raw.vy, -60, 60, 0),
    vz: clampFinite(raw.vz, -60, 60, 0),
    forwardSpeed: clampFinite(raw.forwardSpeed, 0, 45, 0),
    isGrounded: raw.isGrounded !== false,
    isSprinting: Boolean(raw.isSprinting),
    isBreathing: Boolean(raw.isBreathing),
    isGuarding: Boolean(raw.isGuarding),
    isKatanaSheathed: raw.isKatanaSheathed !== false,
    actionState: actionStr,
    comboStep: Math.round(clampFinite(raw.comboStep, 0, 5, 0)),
  };
}
