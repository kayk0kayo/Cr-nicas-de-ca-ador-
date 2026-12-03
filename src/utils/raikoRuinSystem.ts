import * as THREE from 'three';
import {
  InventoryItem,
  RUIN_SPECIAL_WEAPONS,
  RuinEquipmentId,
  RuinRank,
  VillageWeaponInfo,
} from '../types/game';
import { findDisplayOutfitSpec } from './clothingStore3d';

export interface Vec2XZ {
  x: number;
  z: number;
}

export type RuinId = 'raiko' | 'narukami' | 'emmei' | 'kagutsuchi' | 'mizuchi' | 'wadatsumi';

// 1,000 m (1 km) due North (-Z) from Mount Raiko (-566, -566)
export const RAIKO_RUIN_CENTER: Vec2XZ = { x: -566, z: -1566 };
export const RAIKO_RUIN_ENTRANCE: Vec2XZ = { x: -566, z: -1506 };
export const RAIKO_RUIN_CHAMBER_CENTER: Vec2XZ = { x: -566, z: -1586 };
export const RAIKO_RUIN_BOSS_SPAWN: Vec2XZ = { x: -566, z: -1600 };

// Approximate northern search circle shown on map when player asks Mestre Jigoro before discovering
export const RAIKO_RUIN_SEARCH_CENTER: Vec2XZ = { x: -592, z: -1538 };
export const RAIKO_RUIN_SEARCH_RADIUS = 195;
export const RAIKO_RUIN_DISCOVERY_RADIUS = 72;

export const RUIN_RANK_ROTATION_MS = 10 * 60 * 1000; // 10 minutos
export const RUIN_ENCOUNTER_RESET_MS = 5 * 60 * 1000; // 5 minutos

export interface RuinChestSpot {
  id: 'chest_1' | 'chest_2' | 'chest_3';
  x: number;
  z: number;
  label: string;
}

export const RAIKO_RUIN_CHEST_SPOTS: readonly RuinChestSpot[] = [
  { id: 'chest_1', x: -571.6, z: -1613.5, label: 'Baú Ocidental da Ruína' },
  { id: 'chest_2', x: -566.0, z: -1615.8, label: 'Baú Real da Ruína Raiko' },
  { id: 'chest_3', x: -560.4, z: -1613.5, label: 'Baú Oriental da Ruína' },
];

// Ruína Narukami: 800m Northwest (-X, -Z at 45°: dx = -566, dz = -566) from Mount Raikō (-566, -566) -> (-1132, -1132)
export const NARUKAMI_RUIN_CENTER: Vec2XZ = { x: -1132, z: -1132 };
export const NARUKAMI_RUIN_ENTRANCE: Vec2XZ = { x: -1132, z: -1072 }; // Faces South (+Z) toward Mount Raikō
export const NARUKAMI_RUIN_CHAMBER_CENTER: Vec2XZ = { x: -1132, z: -1152 };
export const NARUKAMI_RUIN_BOSS_SPAWN: Vec2XZ = { x: -1132, z: -1166 };
export const NARUKAMI_RUIN_SEARCH_CENTER: Vec2XZ = { x: -1154, z: -1104 };
export const NARUKAMI_RUIN_SEARCH_RADIUS = 195;
export const NARUKAMI_RUIN_DISCOVERY_RADIUS = 76;

export const NARUKAMI_RUIN_CHEST_SPOTS: readonly RuinChestSpot[] = [
  { id: 'chest_1', x: -1137.6, z: -1179.5, label: 'Baú Ocidental da Ruína Narukami' },
  { id: 'chest_2', x: -1132.0, z: -1181.8, label: 'Baú Real da Ruína Narukami' },
  { id: 'chest_3', x: -1126.4, z: -1179.5, label: 'Baú Oriental da Ruína Narukami' },
];

// Ruína Emmei: 800m due West (-X) from Mansão das Chamas (-1500, 0)
export const EMMEI_RUIN_CENTER: Vec2XZ = { x: -2300, z: 0 };
export const EMMEI_RUIN_ENTRANCE: Vec2XZ = { x: -2240, z: 0 };
export const EMMEI_RUIN_CHAMBER_CENTER: Vec2XZ = { x: -2320, z: 0 };
export const EMMEI_RUIN_BOSS_SPAWN: Vec2XZ = { x: -2334, z: 0 };
export const EMMEI_RUIN_SEARCH_CENTER: Vec2XZ = { x: -2276, z: 18 };
export const EMMEI_RUIN_SEARCH_RADIUS = 195;
export const EMMEI_RUIN_DISCOVERY_RADIUS = 76;

export const EMMEI_RUIN_CHEST_SPOTS: readonly RuinChestSpot[] = [
  { id: 'chest_1', x: -2347.5, z: -5.6, label: 'Baú Norte da Ruína Emmei' },
  { id: 'chest_2', x: -2349.8, z: 0.0, label: 'Baú Real da Ruína Emmei' },
  { id: 'chest_3', x: -2347.5, z: 5.6, label: 'Baú Sul da Ruína Emmei' },
];

// Ruína Kagutsuchi: 800m due South (+Z) from Mansão das Chamas (-1500, 0) -> (-1500, 800)
export const KAGUTSUCHI_RUIN_CENTER: Vec2XZ = { x: -1500, z: 800 };
export const KAGUTSUCHI_RUIN_ENTRANCE: Vec2XZ = { x: -1500, z: 740 }; // Faces North (-Z) toward Mansão das Chamas
export const KAGUTSUCHI_RUIN_CHAMBER_CENTER: Vec2XZ = { x: -1500, z: 820 };
export const KAGUTSUCHI_RUIN_BOSS_SPAWN: Vec2XZ = { x: -1500, z: 834 };
export const KAGUTSUCHI_RUIN_SEARCH_CENTER: Vec2XZ = { x: -1482, z: 778 };
export const KAGUTSUCHI_RUIN_SEARCH_RADIUS = 195;
export const KAGUTSUCHI_RUIN_DISCOVERY_RADIUS = 76;

export const KAGUTSUCHI_RUIN_CHEST_SPOTS: readonly RuinChestSpot[] = [
  { id: 'chest_1', x: -1505.6, z: 847.5, label: 'Baú Ocidental da Ruína Kagutsuchi' },
  { id: 'chest_2', x: -1500.0, z: 849.8, label: 'Baú Real da Ruína Kagutsuchi' },
  { id: 'chest_3', x: -1494.4, z: 847.5, label: 'Baú Oriental da Ruína Kagutsuchi' },
];

// Ruína Mizuchi: 800m Southeast (+X, +Z) from Water Master's House (0, 1500) -> (566, 2066)
export const MIZUCHI_RUIN_CENTER: Vec2XZ = { x: 566, z: 2066 };
export const MIZUCHI_RUIN_ENTRANCE: Vec2XZ = { x: 566, z: 2006 }; // Faces North (-Z) toward Water House approach
export const MIZUCHI_RUIN_CHAMBER_CENTER: Vec2XZ = { x: 566, z: 2086 };
export const MIZUCHI_RUIN_BOSS_SPAWN: Vec2XZ = { x: 566, z: 2100 };
export const MIZUCHI_RUIN_SEARCH_CENTER: Vec2XZ = { x: 548, z: 2042 };
export const MIZUCHI_RUIN_SEARCH_RADIUS = 195;
export const MIZUCHI_RUIN_DISCOVERY_RADIUS = 76;

export const MIZUCHI_RUIN_CHEST_SPOTS: readonly RuinChestSpot[] = [
  { id: 'chest_1', x: 560.4, z: 2113.5, label: 'Baú Ocidental da Ruína Mizuchi' },
  { id: 'chest_2', x: 566.0, z: 2115.8, label: 'Baú Real da Ruína Mizuchi' },
  { id: 'chest_3', x: 571.6, z: 2113.5, label: 'Baú Oriental da Ruína Mizuchi' },
];

// Ruína Wadatsumi: 500m Southwest (-X, +Z at 45°: dx = -354, dz = +354) from Water Master's House (0, 1500) -> (-354, 1854)
export const WADATSUMI_RUIN_CENTER: Vec2XZ = { x: -354, z: 1854 };
export const WADATSUMI_RUIN_ENTRANCE: Vec2XZ = { x: -354, z: 1794 }; // Faces North (-Z) toward Water House approach
export const WADATSUMI_RUIN_CHAMBER_CENTER: Vec2XZ = { x: -354, z: 1874 };
export const WADATSUMI_RUIN_BOSS_SPAWN: Vec2XZ = { x: -354, z: 1888 };
export const WADATSUMI_RUIN_SEARCH_CENTER: Vec2XZ = { x: -338, z: 1832 };
export const WADATSUMI_RUIN_SEARCH_RADIUS = 195;
export const WADATSUMI_RUIN_DISCOVERY_RADIUS = 76;

export const WADATSUMI_RUIN_CHEST_SPOTS: readonly RuinChestSpot[] = [
  { id: 'chest_1', x: -359.6, z: 1901.5, label: 'Baú Ocidental da Ruína Wadatsumi' },
  { id: 'chest_2', x: -354.0, z: 1903.8, label: 'Baú Real da Ruína Wadatsumi' },
  { id: 'chest_3', x: -348.4, z: 1901.5, label: 'Baú Oriental da Ruína Wadatsumi' },
];

export interface RuinRankMeta {
  rank: RuinRank;
  index: number;
  kanji: string;
  rankName: string;
  requiredMinPower: number;
  colorHex: string;
  oniStrengthBonusPct: number;
  itemStatBonusPct: number;
  isUpperMoonTier: boolean;
  normalOniCount: number;
}

export const RUIN_RANK_TABLE: readonly RuinRankMeta[] = [
  { rank: 'E', index: 0, kanji: '初', rankName: 'Iniciante (Mizunoto)', requiredMinPower: 100, colorHex: '#94A3B8', oniStrengthBonusPct: 0, itemStatBonusPct: 0, isUpperMoonTier: false, normalOniCount: 3 },
  { rank: 'D', index: 1, kanji: '鍛', rankName: 'Aprendiz (Mizunoe)', requiredMinPower: 750, colorHex: '#A3E635', oniStrengthBonusPct: 12, itemStatBonusPct: 6, isUpperMoonTier: false, normalOniCount: 3 },
  { rank: 'D+', index: 2, kanji: '練', rankName: 'Aprendiz Sênior (Kanoto)', requiredMinPower: 1650, colorHex: '#84CC16', oniStrengthBonusPct: 24, itemStatBonusPct: 12, isUpperMoonTier: false, normalOniCount: 3 },
  { rank: 'C', index: 3, kanji: '剛', rankName: 'Combatente (Kanoe)', requiredMinPower: 2800, colorHex: '#34D399', oniStrengthBonusPct: 38, itemStatBonusPct: 19, isUpperMoonTier: false, normalOniCount: 4 },
  { rank: 'C+', index: 4, kanji: '勁', rankName: 'Combatente Veterano (Tsuchinoto)', requiredMinPower: 4250, colorHex: '#10B981', oniStrengthBonusPct: 54, itemStatBonusPct: 27, isUpperMoonTier: false, normalOniCount: 4 },
  { rank: 'B', index: 5, kanji: '猛', rankName: 'Caçador (Tsuchinoe)', requiredMinPower: 6000, colorHex: '#38BDF8', oniStrengthBonusPct: 75, itemStatBonusPct: 36, isUpperMoonTier: false, normalOniCount: 4 },
  { rank: 'B+', index: 6, kanji: '勇', rankName: 'Caçador de Elite (Hinoto)', requiredMinPower: 8100, colorHex: '#0EA5E9', oniStrengthBonusPct: 100, itemStatBonusPct: 46, isUpperMoonTier: false, normalOniCount: 4 },
  { rank: 'A', index: 7, kanji: '烈', rankName: 'Mestre Espadachim (Hinoe)', requiredMinPower: 10600, colorHex: '#A78BFA', oniStrengthBonusPct: 130, itemStatBonusPct: 58, isUpperMoonTier: false, normalOniCount: 5 },
  { rank: 'A+', index: 8, kanji: '傑', rankName: 'Grão-Mestre (Kinoto)', requiredMinPower: 13600, colorHex: '#8B5CF6', oniStrengthBonusPct: 165, itemStatBonusPct: 72, isUpperMoonTier: false, normalOniCount: 5 },
  { rank: 'S', index: 9, kanji: '極', rankName: 'Kinoe Supremo', requiredMinPower: 17200, colorHex: '#FACC15', oniStrengthBonusPct: 210, itemStatBonusPct: 88, isUpperMoonTier: true, normalOniCount: 5 },
  { rank: 'S+', index: 10, kanji: '覇', rankName: 'Tsuguko (Sucessor de Pilar)', requiredMinPower: 21500, colorHex: '#F59E0B', oniStrengthBonusPct: 260, itemStatBonusPct: 106, isUpperMoonTier: true, normalOniCount: 5 },
  { rank: 'SS', index: 11, kanji: '絶', rankName: 'Hashira (Pilar)', requiredMinPower: 26600, colorHex: '#FB923C', oniStrengthBonusPct: 320, itemStatBonusPct: 126, isUpperMoonTier: true, normalOniCount: 6 },
  { rank: 'SS+', index: 12, kanji: '無', rankName: 'Hashira Desperto', requiredMinPower: 32600, colorHex: '#F97316', oniStrengthBonusPct: 390, itemStatBonusPct: 148, isUpperMoonTier: true, normalOniCount: 6 },
  { rank: 'SSS', index: 13, kanji: '皇', rankName: 'Lenda da Marca do Caçador', requiredMinPower: 39800, colorHex: '#F43F5E', oniStrengthBonusPct: 470, itemStatBonusPct: 174, isUpperMoonTier: true, normalOniCount: 6 },
  { rank: 'SSS+', index: 14, kanji: '天', rankName: 'Mundo Transparente Supremo', requiredMinPower: 48500, colorHex: '#EF4444', oniStrengthBonusPct: 560, itemStatBonusPct: 205, isUpperMoonTier: true, normalOniCount: 6 },
  { rank: 'EX', index: 15, kanji: '神', rankName: 'Transcendente · Sol Primordial', requiredMinPower: 59000, colorHex: '#FDE047', oniStrengthBonusPct: 680, itemStatBonusPct: 245, isUpperMoonTier: true, normalOniCount: 6 },
];

export const VALID_RUIN_RANKS: readonly RuinRank[] = RUIN_RANK_TABLE.map((r) => r.rank);

export function getRuinRankMeta(rank: RuinRank | undefined | null): RuinRankMeta {
  if (!rank) return RUIN_RANK_TABLE[0];
  return RUIN_RANK_TABLE.find((r) => r.rank === rank) || RUIN_RANK_TABLE[0];
}

export interface RuinEntryRequirementCheck {
  allowed: boolean;
  ruinMeta: RuinRankMeta;
  playerMeta: RuinRankMeta;
  playerPower: number;
  powerDeficit: number;
}

export function checkRuinEntryRequirement(
  ruinRank: RuinRank | undefined | null,
  playerGrade: string | undefined | null,
  playerGeralPower: number
): RuinEntryRequirementCheck {
  const ruinMeta = getRuinRankMeta(ruinRank);
  const playerMeta =
    RUIN_RANK_TABLE.find((r) => r.rank === (playerGrade as RuinRank)) || RUIN_RANK_TABLE[0];
  const power = Math.max(0, Math.round(playerGeralPower || 0));
  const allowed = playerMeta.index >= ruinMeta.index && power >= ruinMeta.requiredMinPower;
  const powerDeficit = Math.max(0, ruinMeta.requiredMinPower - power);
  return {
    allowed,
    ruinMeta,
    playerMeta,
    playerPower: power,
    powerDeficit,
  };
}

export function isUpperMoonRuinRank(rank: RuinRank): boolean {
  return getRuinRankMeta(rank).isUpperMoonTier;
}

export function rollRandomRuinRank(excludeRank?: RuinRank): RuinRank {
  // Weighted distribution favoring mid/high tiers while allowing both E and EX
  const weights = [7, 8, 8, 9, 9, 10, 9, 8, 7, 7, 5, 4, 3, 2.5, 2, 1.5];
  let pool: Array<{ rank: RuinRank; w: number }> = RUIN_RANK_TABLE.map((r, i) => ({
    rank: r.rank,
    w: weights[i] ?? 5,
  }));
  if (excludeRank && pool.length > 1) {
    pool = pool.filter((p) => p.rank !== excludeRank);
  }
  const totalW = pool.reduce((acc, p) => acc + p.w, 0);
  let r = Math.random() * totalW;
  for (const entry of pool) {
    r -= entry.w;
    if (r <= 0) return entry.rank;
  }
  return pool[0].rank;
}

export interface RaikoRuinState {
  discovered: boolean;
  masterHintRevealed: boolean;
  currentRank: RuinRank;
  nextRankChangeAt: number;
  bossDefeated: boolean;
  openedChestIds: string[];
  nextResetAt: number;
  /** Monotonically incremented whenever enemies/boss/chests reset */
  cycleEpoch: number;
}

export function createInitialRaikoRuinState(now = Date.now()): RaikoRuinState {
  return {
    discovered: false,
    masterHintRevealed: false,
    currentRank: rollRandomRuinRank(),
    nextRankChangeAt: now + RUIN_RANK_ROTATION_MS,
    bossDefeated: false,
    openedChestIds: [],
    nextResetAt: now + RUIN_ENCOUNTER_RESET_MS,
    cycleEpoch: 1,
  };
}

export function sanitizeRaikoRuinState(raw: unknown, now = Date.now()): RaikoRuinState {
  if (!raw || typeof raw !== 'object') {
    return createInitialRaikoRuinState(now);
  }
  const r = raw as Partial<RaikoRuinState>;
  const validRank =
    typeof r.currentRank === 'string' && VALID_RUIN_RANKS.includes(r.currentRank as RuinRank)
      ? (r.currentRank as RuinRank)
      : rollRandomRuinRank();
  const nextRankChangeAt =
    typeof r.nextRankChangeAt === 'number' && Number.isFinite(r.nextRankChangeAt)
      ? r.nextRankChangeAt
      : now + RUIN_RANK_ROTATION_MS;
  const nextResetAt =
    typeof r.nextResetAt === 'number' && Number.isFinite(r.nextResetAt)
      ? r.nextResetAt
      : now + RUIN_ENCOUNTER_RESET_MS;
  const openedChestIds = Array.isArray(r.openedChestIds)
    ? r.openedChestIds.filter((id): id is string => typeof id === 'string')
    : [];

  return syncRaikoRuinTimers(
    {
      discovered: Boolean(r.discovered),
      masterHintRevealed: Boolean(r.masterHintRevealed),
      currentRank: validRank,
      nextRankChangeAt,
      bossDefeated: Boolean(r.bossDefeated),
      openedChestIds,
      nextResetAt,
      cycleEpoch:
        typeof r.cycleEpoch === 'number' && Number.isFinite(r.cycleEpoch) && r.cycleEpoch >= 1
          ? Math.floor(r.cycleEpoch)
          : 1,
    },
    now
  ).state;
}

export function syncRaikoRuinTimers(
  state: RaikoRuinState,
  now = Date.now()
): { state: RaikoRuinState; rankChanged: boolean; encounterReset: boolean } {
  let next = state;
  let rankChanged = false;
  let encounterReset = false;

  if (now >= next.nextRankChangeAt) {
    const newRank = rollRandomRuinRank(next.currentRank);
    // Align timer forward cleanly even if player was offline for a long time
    const stepsPassed = Math.max(1, Math.floor((now - next.nextRankChangeAt) / RUIN_RANK_ROTATION_MS) + 1);
    next = {
      ...next,
      currentRank: newRank,
      nextRankChangeAt: next.nextRankChangeAt + stepsPassed * RUIN_RANK_ROTATION_MS,
      bossDefeated: false,
      openedChestIds: [],
      nextResetAt: now + RUIN_ENCOUNTER_RESET_MS,
      cycleEpoch: next.cycleEpoch + 1,
    };
    rankChanged = true;
    encounterReset = true;
  } else if (now >= next.nextResetAt) {
    const stepsPassed = Math.max(1, Math.floor((now - next.nextResetAt) / RUIN_ENCOUNTER_RESET_MS) + 1);
    next = {
      ...next,
      bossDefeated: false,
      openedChestIds: [],
      nextResetAt: next.nextResetAt + stepsPassed * RUIN_ENCOUNTER_RESET_MS,
      cycleEpoch: next.cycleEpoch + 1,
    };
    encounterReset = true;
  }

  return { state: next, rankChanged, encounterReset };
}

export function formatCountdownMs(ms: number): string {
  const clamped = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export interface RuinBaseStatProfile {
  key: RuinEquipmentId;
  kind: 'katana' | 'outfit';
  name: string;
  weaponDamageBonus: number;
  flatDamagePct: number;
  heavyDamagePct: number;
  critChancePct: number;
  critDamagePct: number;
  speedPct: number;
  defensePct: number;
  maxHpPct: number;
  breathGainPct: number;
  staminaSavePct: number;
  regenPct: number;
}

export const RUIN_EQUIPMENT_PROFILES: Record<RuinEquipmentId, RuinBaseStatProfile> = {
  katana_thunder_ruin: {
    key: 'katana_thunder_ruin',
    kind: 'katana',
    name: 'Katana do Trovão (Raikōjin)',
    weaponDamageBonus: 42,
    flatDamagePct: 6,
    heavyDamagePct: 0,
    critChancePct: 14,
    critDamagePct: 20,
    speedPct: 12,
    defensePct: 0,
    maxHpPct: 0,
    breathGainPct: 8,
    staminaSavePct: 0,
    regenPct: 0,
  },
  katana_flame_ruin: {
    key: 'katana_flame_ruin',
    kind: 'katana',
    name: 'Katana das Chamas (Kagutsuchi)',
    weaponDamageBonus: 48,
    flatDamagePct: 10,
    heavyDamagePct: 22,
    critChancePct: 8,
    critDamagePct: 12,
    speedPct: 0,
    defensePct: 0,
    maxHpPct: 0,
    breathGainPct: 0,
    staminaSavePct: 0,
    regenPct: 0,
  },
  katana_water_ruin: {
    key: 'katana_water_ruin',
    kind: 'katana',
    name: 'Katana das Águas (Suijin)',
    weaponDamageBonus: 40,
    flatDamagePct: 6,
    heavyDamagePct: 0,
    critChancePct: 6,
    critDamagePct: 0,
    speedPct: 5,
    defensePct: 16,
    maxHpPct: 0,
    breathGainPct: 28,
    staminaSavePct: 15,
    regenPct: 10,
  },
  katana_black_ruin: {
    key: 'katana_black_ruin',
    kind: 'katana',
    name: 'Katana Negra (Kurogane no Yami)',
    weaponDamageBonus: 100,
    flatDamagePct: 18,
    heavyDamagePct: 25,
    critChancePct: 22,
    critDamagePct: 35,
    speedPct: 15,
    defensePct: 12,
    maxHpPct: 10,
    breathGainPct: 20,
    staminaSavePct: 15,
    regenPct: 15,
  },
  outfit_flames_ruin: {
    key: 'outfit_flames_ruin',
    kind: 'outfit',
    name: 'Roupa das Chamas (Pilar Ígneo)',
    weaponDamageBonus: 0,
    flatDamagePct: 12,
    heavyDamagePct: 10,
    critChancePct: 5,
    critDamagePct: 0,
    speedPct: 4,
    defensePct: 18,
    maxHpPct: 18,
    breathGainPct: 10,
    staminaSavePct: 10,
    regenPct: 25,
  },
};

export function formatRuinEquipmentStatEffect(
  key: RuinEquipmentId,
  rank: RuinRank
): string {
  const rankMeta = getRuinRankMeta(rank);
  const mult = 1 + rankMeta.itemStatBonusPct / 100;
  const p = RUIN_EQUIPMENT_PROFILES[key];
  const parts: string[] = [`Rank ${rank} (+${rankMeta.itemStatBonusPct}%)`];
  if (p.weaponDamageBonus > 0) parts.push(`+${Math.round(p.weaponDamageBonus * mult)} Dano`);
  if (key === 'katana_black_ruin' && p.flatDamagePct > 0) {
    parts.push(`+${Math.round(p.flatDamagePct * mult)}% Poder`);
  }
  if (p.heavyDamagePct > 0 && key !== 'katana_black_ruin') {
    parts.push(`+${Math.round(p.heavyDamagePct * mult)}% Pesado`);
  }
  if (p.critChancePct > 0) parts.push(`+${Math.round(p.critChancePct * mult)}% Crít.`);
  if (p.speedPct > 0) parts.push(`+${Math.round(p.speedPct * mult)}% Vel.`);
  if (p.defensePct > 0) parts.push(`+${Math.round(p.defensePct * mult)}% Def.`);
  if (p.maxHpPct > 0) parts.push(`+${Math.round(p.maxHpPct * mult)}% PV`);
  if (p.breathGainPct > 0) parts.push(`+${Math.round(p.breathGainPct * mult)}% Fôlego`);
  if (p.regenPct > 0) parts.push(`+${Math.round(p.regenPct * mult)}% Regen.`);
  return parts.slice(0, key === 'katana_black_ruin' ? 6 : 4).join(' · ');
}

export function createRuinInventoryItem(
  key: RuinEquipmentId,
  rank: RuinRank
): InventoryItem {
  const meta = getRuinRankMeta(rank);
  const uid = `ruin_${key}_${rank.replace('+', 'plus')}_${Date.now().toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 6)}`;
  const rarity: InventoryItem['rarity'] =
    meta.index >= 9 ? 'Ancestral' : meta.index >= 5 ? 'Refinado' : 'Padrao';

  if (key === 'outfit_flames_ruin') {
    const outfitSpec = findDisplayOutfitSpec('outfit_flames_ruin');
    return {
      id: uid,
      name: `${outfitSpec?.name || 'Roupa das Chamas (Pilar Ígneo)'} [${rank}]`,
      category: 'traje',
      rarity,
      quantity: 1,
      equipped: false,
      garmentSlot: 'outfit',
      storeOutfitId: 'outfit_flames_ruin',
      clothingPrimaryHex: outfitSpec?.topBase || '#1b1113',
      clothingSecondaryHex: outfitSpec?.topAccent || '#dc2626',
      itemRank: rank,
      rankBonusPct: meta.itemStatBonusPct,
      ruinItemKey: key,
      description:
        outfitSpec?.description ||
        'Traje cerimonial escarlate sem aura. Seus status base crescem em porcentagem conforme o Rank obtido no baú.',
      statEffect: formatRuinEquipmentStatEffect(key, rank),
    };
  }

  const weaponInfo: VillageWeaponInfo | undefined = RUIN_SPECIAL_WEAPONS.find((w) => w.id === key);
  return {
    id: uid,
    name: `${weaponInfo?.name || key} [${rank}]`,
    category: 'arma',
    rarity,
    quantity: 1,
    equipped: false,
    weaponId: key,
    itemRank: rank,
    rankBonusPct: meta.itemStatBonusPct,
    ruinItemKey: key,
    description:
      weaponInfo?.description ||
      'Katana lendária recuperada de um baú de Ruína. Possui status base amplificados pelo Rank.',
    statEffect: formatRuinEquipmentStatEffect(key, rank),
  };
}

/**
 * Rolls an item rank from E up to chestRank (inclusive).
 * The chest rank acts as a hard ceiling limiting rank variation.
 */
export function rollItemRankUnderChestCap(
  chestRank: RuinRank,
  playerGeralPower: number
): RuinRank {
  const chestMeta = getRuinRankMeta(chestRank);
  const maxIdx = chestMeta.index;
  if (maxIdx <= 0) return 'E';

  // Power-level luck affinity slightly improves upper-range odds while staying fair & random
  const powerNorm = Math.max(0, Math.min(1, playerGeralPower / 48000));
  const weights: number[] = [];
  let sumW = 0;
  for (let i = 0; i <= maxIdx; i++) {
    const distFromCap = maxIdx - i;
    // Lower ranks more frequent, near-cap ranks rarer (e.g. EX inside an EX chest is ~4-6%)
    const baseW = Math.max(1.2, 18 * Math.pow(0.76, distFromCap * 0.85));
    const powerShift = 1 + powerNorm * (0.55 - (distFromCap / Math.max(1, maxIdx)) * 0.45);
    const w = baseW * Math.max(0.55, powerShift);
    weights.push(w);
    sumW += w;
  }

  let r = Math.random() * sumW;
  for (let i = 0; i <= maxIdx; i++) {
    r -= weights[i];
    if (r <= 0) return RUIN_RANK_TABLE[i].rank;
  }
  return chestRank;
}

export interface RuinChestDropResult {
  chestRank: RuinRank;
  items: InventoryItem[];
  coins: number;
  oniHorns: number;
}

const ALL_RUIN_EQUIPMENT_KEYS: readonly RuinEquipmentId[] = [
  'katana_thunder_ruin',
  'katana_flame_ruin',
  'katana_water_ruin',
  'outfit_flames_ruin',
];

export const BLACK_KATANA_DROP_CHANCE = 0.01; // Exact 1% mythical chance for Katana Negra from any ruin chest
export const RAIKO_CHEST_ITEM_DROP_CHANCE = 0.05; // 5% chance to drop elemental relic equipment

export function rollRaikoChestRewards(
  chestRank: RuinRank,
  playerGeralPower: number,
  isCenterChest = false
): RuinChestDropResult {
  const chestMeta = getRuinRankMeta(chestRank);
  const items: InventoryItem[] = [];

  // Exact 1% chance for mythical Katana Negra (100 base dmg + dark aura + buffs); otherwise 5% standard ruin relic
  const dropRoll = Math.random();
  if (dropRoll < BLACK_KATANA_DROP_CHANCE) {
    const rolledRank = rollItemRankUnderChestCap(chestRank, playerGeralPower);
    items.push(createRuinInventoryItem('katana_black_ruin', rolledRank));
  } else if (dropRoll < BLACK_KATANA_DROP_CHANCE + RAIKO_CHEST_ITEM_DROP_CHANCE) {
    const pickedKey =
      ALL_RUIN_EQUIPMENT_KEYS[Math.floor(Math.random() * ALL_RUIN_EQUIPMENT_KEYS.length)];
    const rolledRank = rollItemRankUnderChestCap(chestRank, playerGeralPower);
    items.push(createRuinInventoryItem(pickedKey, rolledRank));
  }

  const rankNorm = chestMeta.index / 15; // 0.0 (E) -> 1.0 (EX)
  const rankBaseCoins = 50 + rankNorm * 180 + (isCenterChest ? 15 : 0);
  const coins =
    items.length > 0
      ? Math.max(
          50,
          Math.min(250, Math.round(rankBaseCoins * (0.94 + Math.random() * 0.12)))
        )
      : 0;
  const oniHorns =
    items.length > 0 && (chestMeta.index >= 9 || Math.random() < 0.5)
      ? chestMeta.index >= 9
        ? 2
        : 1
      : 0;

  return {
    chestRank,
    items,
    coins,
    oniHorns,
  };
}

export interface ActiveGearBuffTotals {
  weaponDamageBonusOverride: number | null;
  flatDamageBonus: number; // Additive flat damage (e.g., +10 from Kisatsutai Hunter Uniform)
  flatDamageMult: number;
  heavyDamageMult: number;
  critChanceBonus: number; // 0..1 additive
  critDamageMultBonus: number; // additive multiplier
  speedMult: number;
  defenseMult: number;
  maxHpMult: number;
  breathGainMult: number;
  staminaCostMult: number;
  regenMult: number;
  equippedWeaponRank: RuinRank | null;
  equippedOutfitRank: RuinRank | null;
}

export function computeEquippedGearBuffs(
  inventory: InventoryItem[],
  equippedWeapon: string,
  storeOutfitId: string | null | undefined
): ActiveGearBuffTotals {
  let weaponDamageBonusOverride: number | null = null;
  let flatDamageBonus = 0;
  let flatDamagePct = 0;
  let heavyDamagePct = 0;
  let critChancePct = 0;
  let critDamagePct = 0;
  let speedPct = 0;
  let defensePct = 0;
  let maxHpPct = 0;
  let breathGainPct = 0;
  let staminaSavePct = 0;
  let regenPct = 0;
  let equippedWeaponRank: RuinRank | null = null;
  let equippedOutfitRank: RuinRank | null = null;

  const applyProfile = (profile: RuinBaseStatProfile, bonusPct: number, isWeapon: boolean) => {
    const mult = 1 + Math.max(0, bonusPct) / 100;
    if (isWeapon && profile.weaponDamageBonus > 0) {
      weaponDamageBonusOverride = Math.round(profile.weaponDamageBonus * mult);
    }
    flatDamagePct += profile.flatDamagePct * mult;
    heavyDamagePct += profile.heavyDamagePct * mult;
    critChancePct += profile.critChancePct * mult;
    critDamagePct += profile.critDamagePct * mult;
    speedPct += profile.speedPct * mult;
    defensePct += profile.defensePct * mult;
    maxHpPct += profile.maxHpPct * mult;
    breathGainPct += profile.breathGainPct * mult;
    staminaSavePct += profile.staminaSavePct * mult;
    regenPct += profile.regenPct * mult;
  };

  if (
    equippedWeapon === 'katana_thunder_ruin' ||
    equippedWeapon === 'katana_flame_ruin' ||
    equippedWeapon === 'katana_water_ruin' ||
    equippedWeapon === 'katana_black_ruin'
  ) {
    const eqItem =
      inventory.find((i) => i.quantity > 0 && i.weaponId === equippedWeapon && i.equipped) ||
      inventory.find((i) => i.quantity > 0 && i.weaponId === equippedWeapon);
    const rank: RuinRank = eqItem?.itemRank || 'E';
    const pct = eqItem?.rankBonusPct ?? getRuinRankMeta(rank).itemStatBonusPct;
    equippedWeaponRank = rank;
    applyProfile(RUIN_EQUIPMENT_PROFILES[equippedWeapon], pct, true);
  }

  if (storeOutfitId === 'outfit_flames_ruin') {
    const eqOutfit =
      inventory.find(
        (i) => i.quantity > 0 && i.storeOutfitId === 'outfit_flames_ruin' && i.equipped
      ) || inventory.find((i) => i.quantity > 0 && i.storeOutfitId === 'outfit_flames_ruin');
    const rank: RuinRank = eqOutfit?.itemRank || 'E';
    const pct = eqOutfit?.rankBonusPct ?? getRuinRankMeta(rank).itemStatBonusPct;
    equippedOutfitRank = rank;
    applyProfile(RUIN_EQUIPMENT_PROFILES.outfit_flames_ruin, pct, false);
  } else if (storeOutfitId === 'outfit_kisatsutai_hunter') {
    // Official Final Selection Hunter Uniform: +10 flat damage, +8% speed, +9% crit
    flatDamageBonus += 10;
    speedPct += 8;
    critChancePct += 9;
  }

  return {
    weaponDamageBonusOverride,
    flatDamageBonus,
    flatDamageMult: 1 + flatDamagePct / 100,
    heavyDamageMult: 1 + heavyDamagePct / 100,
    critChanceBonus: Math.min(0.65, critChancePct / 100),
    critDamageMultBonus: critDamagePct / 100,
    speedMult: Math.min(1.55, 1 + speedPct / 100),
    defenseMult: 1 + defensePct / 100,
    maxHpMult: 1 + maxHpPct / 100,
    breathGainMult: 1 + breathGainPct / 100,
    staminaCostMult: Math.max(0.55, 1 - Math.min(45, staminaSavePct) / 100),
    regenMult: 1 + regenPct / 100,
    equippedWeaponRank,
    equippedOutfitRank,
  };
}

// ============================================================================
// SHARED PROCEDURAL RUIN TEXTURES & 3D ENTRANCE TIMER SIGNBOARD / BARRIER
// ============================================================================

export interface RuinTextureThemePalette {
  baseDarkHex: string;
  baseMidHex: string;
  baseLightHex: string;
  veinPrimaryHex: string;
  veinSecondaryHex: string;
  mossHex: string;
  glyphKanji?: string;
}

export function createRuinCarvedReliefTexture(
  theme: RuinTextureThemePalette,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Base stone gradient
  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, theme.baseDarkHex);
  grad.addColorStop(0.5, theme.baseMidHex);
  grad.addColorStop(1, theme.baseDarkHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Fine stone granular speckle
  for (let i = 0; i < 4200; i++) {
    const x = (i * 97) % 512;
    const y = (i * 193) % 512;
    const sz = 1 + (i % 3);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.16)';
    ctx.fillRect(x, y, sz, sz);
  }

  // Carved ashlar stone block joints (rows & columns)
  const rowHeights = [0, 128, 256, 384, 512];
  for (let r = 0; r < rowHeights.length - 1; r++) {
    const y0 = rowHeights[r];
    const y1 = rowHeights[r + 1];
    // Horizontal mortar groove + highlight lip
    ctx.fillStyle = 'rgba(0,0,0,0.58)';
    ctx.fillRect(0, y0, 512, 5);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(0, y0 + 5, 512, 3);

    const cols = r % 2 === 0 ? [96, 256, 416] : [164, 344];
    for (const cx of cols) {
      ctx.fillStyle = 'rgba(0,0,0,0.52)';
      ctx.fillRect(cx - 2, y0, 5, y1 - y0);
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      ctx.fillRect(cx + 3, y0, 2, y1 - y0);
    }
  }

  // Carved ornamental Taisho frieze bands
  for (const bandY of [42, 302]) {
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.fillRect(0, bandY, 512, 36);
    ctx.strokeStyle = theme.veinPrimaryHex;
    ctx.globalAlpha = 0.34;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x < 512; x += 32) {
      ctx.rect(x + 4, bandY + 6, 24, 24);
      ctx.rect(x + 10, bandY + 12, 12, 12);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Glowing elemental mineral veins & weathered cracks
  for (let v = 0; v < 14; v++) {
    let vx = (v * 73 + 29) % 512;
    let vy = (v * 137 + 19) % 512;
    ctx.strokeStyle = v % 3 === 0 ? theme.veinPrimaryHex : v % 3 === 1 ? theme.veinSecondaryHex : 'rgba(0,0,0,0.55)';
    ctx.lineWidth = v % 3 === 2 ? 2.2 : 1.6;
    ctx.globalAlpha = v % 3 === 2 ? 0.65 : 0.42;
    ctx.beginPath();
    ctx.moveTo(vx, vy);
    for (let s = 0; s < 6; s++) {
      vx += ((v * 17 + s * 31) % 38) - 18;
      vy += 16 + ((v * 13 + s * 19) % 24);
      ctx.lineTo(vx, vy);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Ancient moss / mineral patina pockets along stone joints
  for (let m = 0; m < 45; m++) {
    const mx = (m * 113 + 17) % 512;
    const my = rowHeights[m % 4] + ((m * 7) % 18) - 6;
    const mr = 8 + (m % 16);
    const mGrad = ctx.createRadialGradient(mx, my, 1, mx, my, mr);
    mGrad.addColorStop(0, theme.mossHex);
    mGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = mGrad;
    ctx.globalAlpha = 0.26;
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createRuinFlagstoneMosaicTexture(
  theme: RuinTextureThemePalette,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = theme.baseDarkHex;
  ctx.fillRect(0, 0, 512, 512);

  // Modular carved flagstone tiles
  const tiles = [
    { x: 6, y: 6, w: 244, h: 160 },
    { x: 258, y: 6, w: 248, h: 160 },
    { x: 6, y: 174, w: 160, h: 164 },
    { x: 174, y: 174, w: 164, h: 164 },
    { x: 346, y: 174, w: 160, h: 164 },
    { x: 6, y: 346, w: 248, h: 160 },
    { x: 262, y: 346, w: 244, h: 160 },
  ];

  tiles.forEach((t, idx) => {
    const tGrad = ctx.createLinearGradient(t.x, t.y, t.x + t.w, t.y + t.h);
    tGrad.addColorStop(0, idx % 2 === 0 ? theme.baseMidHex : theme.baseLightHex);
    tGrad.addColorStop(1, theme.baseDarkHex);
    ctx.fillStyle = tGrad;
    ctx.fillRect(t.x, t.y, t.w, t.h);

    // Beveled inner border
    ctx.strokeStyle = 'rgba(255,255,255,0.09)';
    ctx.lineWidth = 2;
    ctx.strokeRect(t.x + 2, t.y + 2, t.w - 4, t.h - 4);

    // Subtle elemental runic inlay inside each flagstone
    ctx.strokeStyle = idx % 2 === 0 ? theme.veinPrimaryHex : theme.veinSecondaryHex;
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(t.x + 14, t.y + 14, t.w - 28, t.h - 28);
    ctx.globalAlpha = 1;
  });

  // Central octagonal seal medallion
  ctx.save();
  ctx.translate(256, 256);
  ctx.strokeStyle = theme.veinPrimaryHex;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 58, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 44, 0, Math.PI * 2);
  ctx.stroke();
  if (theme.glyphKanji) {
    ctx.fillStyle = theme.veinPrimaryHex;
    ctx.font = 'bold 44px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(theme.glyphKanji, 0, 2);
  }
  ctx.restore();
  ctx.globalAlpha = 1;

  // Fine grit & dust
  for (let i = 0; i < 3200; i++) {
    const x = (i * 131) % 512;
    const y = (i * 251) % 512;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.18)';
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createRuinChestWoodFiligreeTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#3B2112');
  grad.addColorStop(0.5, '#4A2B18');
  grad.addColorStop(1, '#29150A');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Wood grain streaks
  for (let y = 0; y < 256; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(0,0,0,0.22)' : 'rgba(255,190,120,0.05)';
    ctx.fillRect(0, y, 256, 1.5);
  }

  // Plank seams & gold rivet studs
  for (const py of [64, 128, 192]) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0, py - 1, 256, 3);
  }

  // Ornate gold inner filigree border
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 236, 236);
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(18, 18, 220, 220);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createRuinSealBarrierTexture(accentHex: string, kanji = '封'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 512, 512);

  // Subtle vertical energy curtain gradient
  const bg = ctx.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0, 'rgba(239, 68, 68, 0.42)');
  bg.addColorStop(0.5, 'rgba(15, 23, 42, 0.28)');
  bg.addColorStop(1, 'rgba(239, 68, 68, 0.52)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 512);

  // Lattice of warding hexagram lines
  ctx.strokeStyle = accentHex;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 2;
  for (let x = -256; x <= 768; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 256, 512);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x + 256, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }

  // Concentric seal rings in center
  ctx.save();
  ctx.translate(256, 256);
  ctx.strokeStyle = '#FCA5A5';
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 148, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#FDE047';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, 126, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = 'rgba(239, 68, 68, 0.85)';
  ctx.font = 'bold 116px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(kanji, 0, 6);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface RuinLiveGateTelemetry {
  currentRank: RuinRank;
  playerRank?: string;
  playerPower?: number;
  msUntilRankChange: number;
  msUntilReset: number;
  bossDefeated: boolean;
}

export interface RuinEntranceTimerSignSystem {
  group: THREE.Group;
  update: (telemetry: RuinLiveGateTelemetry | undefined, elapsed: number) => void;
  dispose: () => void;
}

export function formatRuinCountdownMMSS(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function createRuinEntranceTimerSignSystem(options: {
  ruinTitle: string;
  subtitle?: string;
  accentHex: string;
  gateWidth?: number;
  gateHeight?: number;
}): RuinEntranceTimerSignSystem {
  const { ruinTitle, accentHex } = options;

  const group = new THREE.Group();
  group.name = 'RuinEntranceRusticSignpost';

  // Medium-sized Rustic Wooden Signpost stood on the ground on the right side outside the ruin entrance
  // Board dimensions: 3.1m wide x 1.85m tall, centered at eye level (Y = 2.05m), total height ~3.25m
  const boardW = 3.1;
  const boardH = 1.85;
  const boardCenterY = 2.05;

  const stoneBaseMat = new THREE.MeshStandardMaterial({
    color: 0x3b3834,
    roughness: 0.9,
    metalness: 0.05,
  });
  const rusticTimberMat = new THREE.MeshStandardMaterial({
    color: 0x3d2516,
    roughness: 0.86,
    metalness: 0.06,
  });
  const darkBarkRoofMat = new THREE.MeshStandardMaterial({
    color: 0x26160c,
    roughness: 0.88,
    metalness: 0.08,
  });
  const ironBandMat = new THREE.MeshStandardMaterial({
    color: 0x1f242b,
    roughness: 0.48,
    metalness: 0.78,
  });

  const ownedGeos: THREE.BufferGeometry[] = [];
  const trackG = <T extends THREE.BufferGeometry>(g: T): T => {
    ownedGeos.push(g);
    return g;
  };

  // 1. Twin Rough-Hewn Timber Support Posts positioned OUTSIDE the board edges so they never cover any text
  const postOffsetX = boardW * 0.5 + 0.25; // ±1.80m (board face ends at ±1.55m)
  const plinthGeo = trackG(new THREE.CylinderGeometry(0.26, 0.34, 0.34, 7));
  const postGeo = trackG(new THREE.CylinderGeometry(0.13, 0.16, 3.24, 8));
  const ironStrapGeo = trackG(new THREE.BoxGeometry(0.32, 0.1, 0.22));

  [-postOffsetX, postOffsetX].forEach((px) => {
    const plinth = new THREE.Mesh(plinthGeo, stoneBaseMat);
    plinth.position.set(px, 0.17, 0);
    group.add(plinth);

    const post = new THREE.Mesh(postGeo, rusticTimberMat);
    post.position.set(px, 1.64, 0);
    group.add(post);

    [1.18, 2.92].forEach((sy) => {
      const strap = new THREE.Mesh(ironStrapGeo, ironBandMat);
      strap.position.set(px, sy, 0);
      group.add(strap);
    });
  });

  // 2. Thick Rustic Carved Wooden Plank Backing & Perimeter Frame Beams (strictly outside the board face)
  const backingGeo = trackG(new THREE.BoxGeometry(boardW + 0.18, boardH + 0.08, 0.14));
  const backingMesh = new THREE.Mesh(backingGeo, rusticTimberMat);
  backingMesh.position.set(0, boardCenterY, 0);
  group.add(backingMesh);

  const railGeo = trackG(new THREE.BoxGeometry(boardW + 0.56, 0.12, 0.22));
  const topRail = new THREE.Mesh(railGeo, darkBarkRoofMat);
  topRail.position.set(0, boardCenterY + boardH * 0.5 + 0.08, 0);
  const botRail = new THREE.Mesh(railGeo, darkBarkRoofMat);
  botRail.position.set(0, boardCenterY - boardH * 0.5 - 0.08, 0);
  group.add(topRail, botRail);

  // 3. Elevated Rustic Pitched Wooden Shingle Canopy Roof (raised well above the top text so eaves never block view)
  const roofSlopeGeo = trackG(new THREE.BoxGeometry(boardW + 0.88, 0.09, 0.42));
  const roofFront = new THREE.Mesh(roofSlopeGeo, darkBarkRoofMat);
  roofFront.position.set(0, boardCenterY + boardH * 0.5 + 0.34, 0.16);
  roofFront.rotation.x = 0.26;
  const roofBack = new THREE.Mesh(roofSlopeGeo, darkBarkRoofMat);
  roofBack.position.set(0, boardCenterY + boardH * 0.5 + 0.34, -0.16);
  roofBack.rotation.x = -0.26;
  const ridgeBeamGeo = trackG(new THREE.BoxGeometry(boardW + 0.96, 0.13, 0.15));
  const ridgeBeam = new THREE.Mesh(ridgeBeamGeo, rusticTimberMat);
  ridgeBeam.position.set(0, boardCenterY + boardH * 0.5 + 0.43, 0);
  group.add(roofFront, roofBack, ridgeBeam);

  // 4. High-Resolution Crisp CanvasTexture for the Rustic Wooden Signboard (1024 x 612)
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 1024;
  signCanvas.height = 612;
  const signCtx = signCanvas.getContext('2d')!;
  const signTexture = new THREE.CanvasTexture(signCanvas);
  signTexture.colorSpace = THREE.SRGBColorSpace;
  signTexture.anisotropy = 4;

  const signFaceMat = new THREE.MeshBasicMaterial({
    map: signTexture,
  });

  const facePlaneGeo = trackG(new THREE.PlaneGeometry(boardW, boardH));
  const frontFace = new THREE.Mesh(facePlaneGeo, signFaceMat);
  frontFace.position.set(0, boardCenterY, 0.078);
  group.add(frontFace);

  const backFace = new THREE.Mesh(facePlaneGeo, signFaceMat);
  backFace.position.set(0, boardCenterY, -0.078);
  backFace.rotation.y = Math.PI;
  group.add(backFace);

  let lastDrawSignature = '';

  const redrawSign = (telemetry: RuinLiveGateTelemetry) => {
    const ruinMeta = getRuinRankMeta(telemetry.currentRank);
    const rankTimerStr = formatRuinCountdownMMSS(telemetry.msUntilRankChange);
    const regenTimerStr = formatRuinCountdownMMSS(telemetry.msUntilReset);
    const rankPct = Math.max(
      0,
      Math.min(1, telemetry.msUntilRankChange / RUIN_RANK_ROTATION_MS)
    );
    const regenPct = Math.max(
      0,
      Math.min(1, telemetry.msUntilReset / RUIN_ENCOUNTER_RESET_MS)
    );

    const w = signCanvas.width;
    const h = signCanvas.height;

    // 1. Rich Weathered Aged Cedar / Charred Hinoki Plank Background
    const woodGrad = signCtx.createLinearGradient(0, 0, 0, h);
    woodGrad.addColorStop(0, '#2A180D');
    woodGrad.addColorStop(0.25, '#382112');
    woodGrad.addColorStop(0.5, '#2E1A0E');
    woodGrad.addColorStop(0.75, '#3A2213');
    woodGrad.addColorStop(1, '#23130A');
    signCtx.fillStyle = woodGrad;
    signCtx.fillRect(0, 0, w, h);

    // Subtle horizontal wood grain fibers & rustic plank seams
    for (let y = 0; y < h; y += 5) {
      signCtx.fillStyle =
        y % 10 === 0 ? 'rgba(0, 0, 0, 0.18)' : 'rgba(245, 200, 145, 0.04)';
      signCtx.fillRect(0, y, w, 2);
    }
    for (const seamY of [122, 306, 462]) {
      signCtx.fillStyle = 'rgba(10, 5, 2, 0.72)';
      signCtx.fillRect(14, seamY, w - 28, 4);
      signCtx.fillStyle = 'rgba(255, 215, 165, 0.08)';
      signCtx.fillRect(14, seamY + 4, w - 28, 2);
    }

    // Forged Iron Corner Brackets & Rivets
    signCtx.strokeStyle = '#181310';
    signCtx.lineWidth = 22;
    signCtx.strokeRect(11, 11, w - 22, h - 22);

    signCtx.strokeStyle = '#B88946';
    signCtx.lineWidth = 4;
    signCtx.strokeRect(24, 24, w - 48, h - 48);

    const rivetCoords = [
      [42, 42],
      [w - 42, 42],
      [42, h - 42],
      [w - 42, h - 42],
    ];
    for (const [rx, ry] of rivetCoords) {
      signCtx.fillStyle = '#C5A059';
      signCtx.beginPath();
      signCtx.arc(rx, ry, 8, 0, Math.PI * 2);
      signCtx.fill();
      signCtx.strokeStyle = '#120B07';
      signCtx.lineWidth = 2.5;
      signCtx.stroke();
    }

    // Helper for ultra-legible carved & painted text with strong dark outline
    const drawCrispText = (
      text: string,
      x: number,
      y: number,
      font: string,
      fillHex: string,
      align: CanvasTextAlign = 'left',
      strokeW = 7
    ) => {
      signCtx.save();
      signCtx.font = font;
      signCtx.textAlign = align;
      signCtx.textBaseline = 'middle';
      signCtx.lineJoin = 'round';
      signCtx.strokeStyle = '#0D0704';
      signCtx.lineWidth = strokeW;
      signCtx.strokeText(text, x, y);
      signCtx.fillStyle = fillHex;
      signCtx.fillText(text, x, y);
      signCtx.restore();
    };

    // 2. Top Header Banner: Ruin Name
    const cleanTitle = ruinTitle.replace(/\s*\(.*?\)\s*/g, '').toUpperCase();
    drawCrispText(
      cleanTitle,
      w * 0.5,
      72,
      '900 44px serif',
      '#FFF3D6',
      'center',
      9
    );

    // Decorative gold divider line under title
    signCtx.strokeStyle = accentHex;
    signCtx.lineWidth = 3;
    signCtx.beginPath();
    signCtx.moveTo(64, 112);
    signCtx.lineTo(w - 64, 112);
    signCtx.stroke();

    // 3. Prominent Center Section: RANK DA RUÍNA
    const rankBoxX = 46;
    const rankBoxY = 136;
    const rankBoxW = w - 92;
    const rankBoxH = 154;

    signCtx.fillStyle = 'rgba(18, 10, 6, 0.74)';
    signCtx.fillRect(rankBoxX, rankBoxY, rankBoxW, rankBoxH);
    signCtx.strokeStyle = ruinMeta.colorHex;
    signCtx.lineWidth = 5;
    signCtx.strokeRect(rankBoxX, rankBoxY, rankBoxW, rankBoxH);

    drawCrispText(
      'RANK DA RUÍNA:',
      rankBoxX + 30,
      rankBoxY + 52,
      '900 38px sans-serif',
      '#F5DFB8',
      'left',
      8
    );

    drawCrispText(
      `${ruinMeta.rank} 【${ruinMeta.kanji}】`,
      rankBoxX + rankBoxW - 30,
      rankBoxY + 54,
      '900 62px serif',
      ruinMeta.colorHex,
      'right',
      10
    );

    const moonLabel = ruinMeta.isUpperMoonTier
      ? '🌕 AMEAÇA: LUA SUPERIOR'
      : '☾ AMEAÇA: LUA INFERIOR';
    const bossStatusLabel = telemetry.bossDefeated
      ? 'BAÚS LIBERADOS'
      : 'GUARDIÃO ATIVO';

    drawCrispText(
      `${moonLabel}  ·  ${bossStatusLabel}`,
      w * 0.5,
      rankBoxY + 120,
      '800 28px sans-serif',
      ruinMeta.isUpperMoonTier ? '#FCA5A5' : '#FDE68A',
      'center',
      7
    );

    // 4. Timer Row 1: REINICIAR RANK (Time until random rank rotation)
    const row1Y = 318;
    const rowH = 122;
    signCtx.fillStyle = 'rgba(20, 12, 7, 0.72)';
    signCtx.fillRect(46, row1Y, rankBoxW, rowH);
    signCtx.strokeStyle = '#D97706';
    signCtx.lineWidth = 3.5;
    signCtx.strokeRect(46, row1Y, rankBoxW, rowH);

    drawCrispText(
      'REINICIAR RANK:',
      74,
      row1Y + 44,
      '900 38px sans-serif',
      '#FDE68A',
      'left',
      8
    );
    drawCrispText(
      rankTimerStr,
      w - 74,
      row1Y + 44,
      '900 56px monospace',
      '#FACC15',
      'right',
      10
    );

    // Progress Bar for Rank Reset
    const barX = 74;
    const barW = w - 148;
    const bar1Y = row1Y + 86;
    signCtx.fillStyle = '#120A05';
    signCtx.fillRect(barX, bar1Y, barW, 20);
    signCtx.strokeStyle = '#B45309';
    signCtx.lineWidth = 2;
    signCtx.strokeRect(barX, bar1Y, barW, 20);
    signCtx.fillStyle = '#F59E0B';
    signCtx.fillRect(barX + 3, bar1Y + 3, Math.max(8, (barW - 6) * rankPct), 14);

    // 5. Timer Row 2: REGENERAR RUÍNA (Time until ruin Onis & chests regenerate)
    const row2Y = 456;
    signCtx.fillStyle = 'rgba(20, 12, 7, 0.72)';
    signCtx.fillRect(46, row2Y, rankBoxW, rowH);
    signCtx.strokeStyle = '#38BDF8';
    signCtx.lineWidth = 3.5;
    signCtx.strokeRect(46, row2Y, rankBoxW, rowH);

    drawCrispText(
      'REGENERAR RUÍNA:',
      74,
      row2Y + 44,
      '900 38px sans-serif',
      '#E0F2FE',
      'left',
      8
    );
    drawCrispText(
      regenTimerStr,
      w - 74,
      row2Y + 44,
      '900 56px monospace',
      '#38BDF8',
      'right',
      10
    );

    // Progress Bar for Ruin Regeneration
    const bar2Y = row2Y + 86;
    signCtx.fillStyle = '#120A05';
    signCtx.fillRect(barX, bar2Y, barW, 20);
    signCtx.strokeStyle = '#0284C7';
    signCtx.lineWidth = 2;
    signCtx.strokeRect(barX, bar2Y, barW, 20);
    signCtx.fillStyle = '#38BDF8';
    signCtx.fillRect(barX + 3, bar2Y + 3, Math.max(8, (barW - 6) * regenPct), 14);

    signTexture.needsUpdate = true;
  };

  // Draw an initial default state immediately so the board is never blank
  redrawSign({
    currentRank: 'E',
    msUntilRankChange: RUIN_RANK_ROTATION_MS,
    msUntilReset: RUIN_ENCOUNTER_RESET_MS,
    bossDefeated: false,
  });

  return {
    group,
    update(telemetry) {
      if (!telemetry) return;
      const rankSecLeft = Math.max(0, Math.ceil(telemetry.msUntilRankChange / 1000));
      const regenSecLeft = Math.max(0, Math.ceil(telemetry.msUntilReset / 1000));
      const sig = `${telemetry.currentRank}|${rankSecLeft}|${regenSecLeft}|${telemetry.bossDefeated ? 1 : 0}`;
      if (sig !== lastDrawSignature) {
        lastDrawSignature = sig;
        redrawSign(telemetry);
      }
    },
    dispose() {
      signTexture.dispose();
      signFaceMat.dispose();
      stoneBaseMat.dispose();
      rusticTimberMat.dispose();
      darkBarkRoofMat.dispose();
      ironBandMat.dispose();
      ownedGeos.forEach((g) => g.dispose());
    },
  };
}


