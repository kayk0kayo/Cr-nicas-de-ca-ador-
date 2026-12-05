import type { RuinRank } from '../types/game';

export type SharedRuinId =
  | 'raiko'
  | 'narukami'
  | 'emmei'
  | 'kagutsuchi'
  | 'mizuchi'
  | 'wadatsumi';

export interface SafeVillageZone {
  id: number;
  name: string;
  shortName: string;
  x: number;
  z: number;
  safeRadius: number;
  oniBanRadius: number;
}

/**
 * Pure server-and-client shared village safe-zone coordinates.
 * Mirrors ALL_VILLAGES in OpenWorld3D.tsx so server.ts can enforce
 * Safe Zone PvP protection authoritatively without importing Three.js.
 */
export const SAFE_VILLAGE_ZONES: readonly SafeVillageZone[] = [
  { id: 1, name: 'Vila Okutama', shortName: 'Okutama', x: 0, z: 0, safeRadius: 34.0, oniBanRadius: 35.6 },
  { id: 2, name: 'Vila Asakusa', shortName: 'Asakusa', x: 2400, z: -1800, safeRadius: 36.0, oniBanRadius: 37.6 },
  { id: 3, name: 'Vila Kiri', shortName: 'Kiri', x: 4200, z: -4200, safeRadius: 35.0, oniBanRadius: 36.6 },
  { id: 4, name: 'Vila Hinokami', shortName: 'Hinokami', x: 6600, z: -6000, safeRadius: 36.0, oniBanRadius: 37.6 },
  { id: 5, name: 'Vila Nishijin', shortName: 'Nishijin', x: 1000, z: 0, safeRadius: 62.0, oniBanRadius: 64.0 },
  { id: 6, name: 'Monte Raikō', shortName: 'Monte Raikō', x: -566, z: -566, safeRadius: 27.0, oniBanRadius: 32.0 },
  { id: 7, name: 'Mansão das Chamas', shortName: 'Chamas', x: -1500, z: 0, safeRadius: 38.0, oniBanRadius: 43.0 },
  { id: 8, name: 'Casa da Água', shortName: 'Água', x: 0, z: 1500, safeRadius: 38.0, oniBanRadius: 43.0 },
];

export function getSafeVillageZoneAt(
  x: number,
  z: number,
  extraPad = 1.5
): SafeVillageZone | null {
  for (let i = 0; i < SAFE_VILLAGE_ZONES.length; i++) {
    const v = SAFE_VILLAGE_ZONES[i];
    const r = v.safeRadius + extraPad;
    const dx = x - v.x;
    const dz = z - v.z;
    if (dx * dx + dz * dz <= r * r) {
      return v;
    }
  }
  return null;
}

export function isInsideSafeVillageZone(x: number, z: number, extraPad = 1.5): boolean {
  return getSafeVillageZoneAt(x, z, extraPad) !== null;
}

export interface SharedRuinConfig {
  id: SharedRuinId;
  name: string;
  centerX: number;
  centerZ: number;
  entranceX: number;
  entranceZ: number;
  bossX: number;
  bossZ: number;
  guardSpots: ReadonlyArray<{ x: number; z: number }>;
  chestIds: readonly ['chest_1', 'chest_2', 'chest_3'];
}

export const SHARED_RUIN_CONFIGS: readonly SharedRuinConfig[] = [
  {
    id: 'raiko',
    name: 'Ruína Raiko',
    centerX: -566,
    centerZ: -1566,
    entranceX: -566,
    entranceZ: -1506,
    bossX: -566,
    bossZ: -1600,
    guardSpots: [
      { x: -568.5, z: -1536 },
      { x: -563.5, z: -1556 },
      { x: -571.0, z: -1576 },
      { x: -561.0, z: -1578 },
      { x: -566.0, z: -1586 },
      { x: -570.5, z: -1591 },
    ],
    chestIds: ['chest_1', 'chest_2', 'chest_3'],
  },
  {
    id: 'narukami',
    name: 'Ruína Narukami',
    centerX: -1132,
    centerZ: -1132,
    entranceX: -1132,
    entranceZ: -1072,
    bossX: -1132,
    bossZ: -1166,
    guardSpots: [
      { x: -1134.5, z: -1102 },
      { x: -1129.5, z: -1122 },
      { x: -1137.0, z: -1142 },
      { x: -1127.0, z: -1144 },
      { x: -1132.0, z: -1152 },
      { x: -1136.5, z: -1157 },
    ],
    chestIds: ['chest_1', 'chest_2', 'chest_3'],
  },
  {
    id: 'emmei',
    name: 'Ruína Emmei',
    centerX: -2300,
    centerZ: 0,
    entranceX: -2240,
    entranceZ: 0,
    bossX: -2334,
    bossZ: 0,
    guardSpots: [
      { x: -2270, z: -2.5 },
      { x: -2290, z: 2.5 },
      { x: -2310, z: -5.0 },
      { x: -2312, z: 5.0 },
      { x: -2320, z: 0 },
      { x: -2325, z: -4.5 },
    ],
    chestIds: ['chest_1', 'chest_2', 'chest_3'],
  },
  {
    id: 'kagutsuchi',
    name: 'Ruína Kagutsuchi',
    centerX: -1500,
    centerZ: 800,
    entranceX: -1500,
    entranceZ: 740,
    bossX: -1500,
    bossZ: 834,
    guardSpots: [
      { x: -1502.5, z: 770 },
      { x: -1497.5, z: 790 },
      { x: -1505.0, z: 810 },
      { x: -1495.0, z: 812 },
      { x: -1500.0, z: 820 },
      { x: -1504.5, z: 825 },
    ],
    chestIds: ['chest_1', 'chest_2', 'chest_3'],
  },
  {
    id: 'mizuchi',
    name: 'Ruína Mizuchi',
    centerX: 566,
    centerZ: 2066,
    entranceX: 566,
    entranceZ: 2006,
    bossX: 566,
    bossZ: 2100,
    guardSpots: [
      { x: 563.5, z: 2036 },
      { x: 568.5, z: 2056 },
      { x: 561.0, z: 2076 },
      { x: 571.0, z: 2078 },
      { x: 566.0, z: 2086 },
      { x: 561.5, z: 2091 },
    ],
    chestIds: ['chest_1', 'chest_2', 'chest_3'],
  },
  {
    id: 'wadatsumi',
    name: 'Ruína Wadatsumi',
    centerX: -354,
    centerZ: 1854,
    entranceX: -354,
    entranceZ: 1794,
    bossX: -354,
    bossZ: 1888,
    guardSpots: [
      { x: -356.5, z: 1824 },
      { x: -351.5, z: 1844 },
      { x: -359.0, z: 1864 },
      { x: -349.0, z: 1866 },
      { x: -354.0, z: 1874 },
      { x: -358.5, z: 1879 },
    ],
    chestIds: ['chest_1', 'chest_2', 'chest_3'],
  },
];

export const SHARED_RUIN_RANK_ROTATION_MS = 10 * 60 * 1000;
export const SHARED_RUIN_ENCOUNTER_RESET_MS = 5 * 60 * 1000;

export interface SharedRuinRankSpec {
  rank: RuinRank;
  index: number;
  requiredMinPower: number;
  isUpperMoonTier: boolean;
  normalOniCount: number;
  guardPower: number;
  bossPower: number;
  guardHp: number;
  bossHp: number;
  weight: number;
}

export const SHARED_RUIN_RANK_SPECS: readonly SharedRuinRankSpec[] = [
  { rank: 'E', index: 0, requiredMinPower: 100, isUpperMoonTier: false, normalOniCount: 3, guardPower: 520, bossPower: 1350, guardHp: 380, bossHp: 1150, weight: 7 },
  { rank: 'D', index: 1, requiredMinPower: 750, isUpperMoonTier: false, normalOniCount: 3, guardPower: 980, bossPower: 2200, guardHp: 560, bossHp: 1650, weight: 8 },
  { rank: 'D+', index: 2, requiredMinPower: 1650, isUpperMoonTier: false, normalOniCount: 3, guardPower: 1650, bossPower: 3400, guardHp: 780, bossHp: 2300, weight: 8 },
  { rank: 'C', index: 3, requiredMinPower: 2800, isUpperMoonTier: false, normalOniCount: 4, guardPower: 2600, bossPower: 5100, guardHp: 1120, bossHp: 3200, weight: 9 },
  { rank: 'C+', index: 4, requiredMinPower: 4250, isUpperMoonTier: false, normalOniCount: 4, guardPower: 3800, bossPower: 7200, guardHp: 1550, bossHp: 4400, weight: 9 },
  { rank: 'B', index: 5, requiredMinPower: 6000, isUpperMoonTier: false, normalOniCount: 4, guardPower: 5400, bossPower: 9800, guardHp: 2100, bossHp: 5800, weight: 10 },
  { rank: 'B+', index: 6, requiredMinPower: 8100, isUpperMoonTier: false, normalOniCount: 4, guardPower: 7400, bossPower: 13000, guardHp: 2850, bossHp: 7600, weight: 9 },
  { rank: 'A', index: 7, requiredMinPower: 10600, isUpperMoonTier: false, normalOniCount: 5, guardPower: 9800, bossPower: 16800, guardHp: 3800, bossHp: 9800, weight: 8 },
  { rank: 'A+', index: 8, requiredMinPower: 13600, isUpperMoonTier: false, normalOniCount: 5, guardPower: 12600, bossPower: 21500, guardHp: 4950, bossHp: 12600, weight: 7 },
  { rank: 'S', index: 9, requiredMinPower: 17200, isUpperMoonTier: true, normalOniCount: 5, guardPower: 16200, bossPower: 27800, guardHp: 6400, bossHp: 16500, weight: 7 },
  { rank: 'S+', index: 10, requiredMinPower: 21500, isUpperMoonTier: true, normalOniCount: 5, guardPower: 20500, bossPower: 35000, guardHp: 8200, bossHp: 21200, weight: 5 },
  { rank: 'SS', index: 11, requiredMinPower: 26600, isUpperMoonTier: true, normalOniCount: 6, guardPower: 25600, bossPower: 43500, guardHp: 10400, bossHp: 27000, weight: 4 },
  { rank: 'SS+', index: 12, requiredMinPower: 32600, isUpperMoonTier: true, normalOniCount: 6, guardPower: 31800, bossPower: 54000, guardHp: 13200, bossHp: 34200, weight: 3 },
  { rank: 'SSS', index: 13, requiredMinPower: 39800, isUpperMoonTier: true, normalOniCount: 6, guardPower: 39200, bossPower: 66500, guardHp: 16800, bossHp: 43000, weight: 2.5 },
  { rank: 'SSS+', index: 14, requiredMinPower: 48500, isUpperMoonTier: true, normalOniCount: 6, guardPower: 48200, bossPower: 81000, guardHp: 21400, bossHp: 54000, weight: 2 },
  { rank: 'EX', index: 15, requiredMinPower: 59000, isUpperMoonTier: true, normalOniCount: 6, guardPower: 60000, bossPower: 102000, guardHp: 28000, bossHp: 72000, weight: 1.5 },
];

export function getSharedRuinRankSpec(rank: RuinRank): SharedRuinRankSpec {
  return SHARED_RUIN_RANK_SPECS.find((r) => r.rank === rank) ?? SHARED_RUIN_RANK_SPECS[0];
}

export function rollSharedRuinRank(excludeRank?: RuinRank): RuinRank {
  const pool = excludeRank
    ? SHARED_RUIN_RANK_SPECS.filter((r) => r.rank !== excludeRank)
    : SHARED_RUIN_RANK_SPECS;
  const total = pool.reduce((sum, item) => sum + item.weight, 0);
  let r = Math.random() * total;
  for (const item of pool) {
    r -= item.weight;
    if (r <= 0) return item.rank;
  }
  return pool[0].rank;
}

export const ONLINE_DAY_DURATION_SEC = 300;
export const ONLINE_NIGHT_DURATION_SEC = 600;
export const ONLINE_TOTAL_CYCLE_SEC = ONLINE_DAY_DURATION_SEC + ONLINE_NIGHT_DURATION_SEC;

export function computeOnlineWorldCycle(worldClockBaseMs: number, nowMs: number) {
  const elapsedSec = Math.max(0, (nowMs - worldClockBaseMs) / 1000);
  const cyclePosSec = elapsedSec % ONLINE_TOTAL_CYCLE_SEC;
  const isNight = cyclePosSec >= ONLINE_DAY_DURATION_SEC;
  return { elapsedSec, cyclePosSec, isNight };
}

export function isValidWildOniSpawnPoint(x: number, z: number): boolean {
  for (let i = 0; i < SAFE_VILLAGE_ZONES.length; i++) {
    const v = SAFE_VILLAGE_ZONES[i];
    const r = v.oniBanRadius + 6;
    const dx = x - v.x;
    const dz = z - v.z;
    if (dx * dx + dz * dz <= r * r) return false;
  }
  // Keep wild Onis away from Final Selection Forest (2500, 0)
  if (x >= 2440 && x <= 2920 && z >= -260 && z <= 260) return false;
  // Keep wild Onis away from the 6 Ruin footprints
  for (let i = 0; i < SHARED_RUIN_CONFIGS.length; i++) {
    const rc = SHARED_RUIN_CONFIGS[i];
    const dx = x - rc.centerX;
    const dz = z - rc.centerZ;
    if (dx * dx + dz * dz <= 95 * 95) return false;
  }
  return true;
}
