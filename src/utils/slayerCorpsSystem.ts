import { InventoryItem, KatanaProceduralSpec } from '../types/game';
import type { RuinId, Vec2XZ } from './raikoRuinSystem';

// ============================================================================
// FINAL SELECTION (SELEÇÃO FINAL) — 1.5 KM EAST OF VILA NISHIJIN (1000, 0)
// ============================================================================
export const FINAL_SELECTION_COURTYARD: Vec2XZ = { x: 2500, z: 0 };
export const FINAL_SELECTION_GIRLS_CENTER: Vec2XZ = { x: 2504, z: 0 };
export const FINAL_SELECTION_GIRL_LEFT: Vec2XZ = { x: 2504, z: -1.35 };
export const FINAL_SELECTION_GIRL_RIGHT: Vec2XZ = { x: 2504, z: 1.35 };
export const FINAL_SELECTION_GATE_X = 2520;

// 800m × 800m Exam Forest ringed completely by Wisteria Trees
export const FINAL_SELECTION_ARENA_MIN_X = 2520;
export const FINAL_SELECTION_ARENA_MAX_X = 3320; // 800m width
export const FINAL_SELECTION_ARENA_MIN_Z = -400;
export const FINAL_SELECTION_ARENA_MAX_Z = 400; // 800m depth
export const FINAL_SELECTION_ARENA_CENTER: Vec2XZ = { x: 2920, z: 0 };
export const FINAL_SELECTION_BOSS_SPAWN: Vec2XZ = { x: 3040, z: 0 };

export const FINAL_SELECTION_REQUIRED_ONIS = 20;
export const FINAL_SELECTION_BOSS_POWER = 18000;

export const CROW_MISSION_ROTATION_MS = 10 * 60 * 1000; // 10 minutes
export const CROW_MISSION_COUNT = 5;

export function isInsideFinalSelectionArena(x: number, z: number, margin = 0): boolean {
  return (
    x >= FINAL_SELECTION_ARENA_MIN_X + margin &&
    x <= FINAL_SELECTION_ARENA_MAX_X - margin &&
    z >= FINAL_SELECTION_ARENA_MIN_Z + margin &&
    z <= FINAL_SELECTION_ARENA_MAX_Z - margin
  );
}

export function isNearFinalSelectionCourtyard(x: number, z: number, radius = 38): boolean {
  return Math.hypot(x - FINAL_SELECTION_COURTYARD.x, z - FINAL_SELECTION_COURTYARD.z) <= radius;
}

// ============================================================================
// OFFICIAL DEMON SLAYER CORPS RANKS (MIZUNOTO -> HASHIRA) WITH XP MULTIPLIER
// Lowest rank (Mizunoto) starts at +30% XP and scales cleanly up to Hashira!
// ============================================================================
export type SlayerRankId =
  | 'unranked'
  | 'mizunoto'
  | 'mizunoe'
  | 'kanoto'
  | 'kanoe'
  | 'tsuchinoto'
  | 'tsuchinoe'
  | 'hinoto'
  | 'hinoe'
  | 'kinoto'
  | 'kinoe'
  | 'hashira';

export interface SlayerRankMeta {
  id: SlayerRankId;
  index: number; // 0 = unranked, 1 = Mizunoto .. 11 = Hashira
  name: string;
  kanji: string;
  minPoints: number;
  xpBonusPct: number; // +30% at Mizunoto scaling up to +125% at Hashira
  colorHex: string;
  badgeBgHex: string;
  titleFlavor: string;
}

export const SLAYER_CORPS_RANKS: readonly SlayerRankMeta[] = [
  {
    id: 'unranked',
    index: 0,
    name: 'Aspirante',
    kanji: '無',
    minPoints: 0,
    xpBonusPct: 0,
    colorHex: '#94A3B8',
    badgeBgHex: '#1E293B',
    titleFlavor: 'Ainda não aprovado na Seleção Final.',
  },
  {
    id: 'mizunoto',
    index: 1,
    name: 'Mizunoto',
    kanji: '癸',
    minPoints: 0,
    xpBonusPct: 30,
    colorHex: '#93C5FD',
    badgeBgHex: '#172554',
    titleFlavor: 'Caçador recém-formado na Seleção Final.',
  },
  {
    id: 'mizunoe',
    index: 2,
    name: 'Mizunoe',
    kanji: '壬',
    minPoints: 150,
    xpBonusPct: 36,
    colorHex: '#60A5FA',
    badgeBgHex: '#1E3A8A',
    titleFlavor: 'Sobrevivente das primeiras missões noturnas.',
  },
  {
    id: 'kanoto',
    index: 3,
    name: 'Kanoto',
    kanji: '辛',
    minPoints: 350,
    xpBonusPct: 42,
    colorHex: '#34D399',
    badgeBgHex: '#064E3B',
    titleFlavor: 'Caçador confiável em patrulhas de ruínas.',
  },
  {
    id: 'kanoe',
    index: 4,
    name: 'Kanoe',
    kanji: '庚',
    minPoints: 600,
    xpBonusPct: 48,
    colorHex: '#10B981',
    badgeBgHex: '#065F46',
    titleFlavor: 'Espadachim experiente contra Onis das sombras.',
  },
  {
    id: 'tsuchinoto',
    index: 5,
    name: 'Tsuchinoto',
    kanji: '己',
    minPoints: 950,
    xpBonusPct: 55,
    colorHex: '#A3E635',
    badgeBgHex: '#365314',
    titleFlavor: 'Veterano de múltiplos confrontos em ruínas.',
  },
  {
    id: 'tsuchinoe',
    index: 6,
    name: 'Tsuchinoe',
    kanji: '戊',
    minPoints: 1400,
    xpBonusPct: 62,
    colorHex: '#FACC15',
    badgeBgHex: '#713F12',
    titleFlavor: 'Lâmina reconhecida pelo Quartel-General.',
  },
  {
    id: 'hinoto',
    index: 7,
    name: 'Hinoto',
    kanji: '丁',
    minPoints: 2000,
    xpBonusPct: 70,
    colorHex: '#FB923C',
    badgeBgHex: '#7C2D12',
    titleFlavor: 'Mestre tático de expedições perigosas.',
  },
  {
    id: 'hinoe',
    index: 8,
    name: 'Hinoe',
    kanji: '丙',
    minPoints: 2800,
    xpBonusPct: 80,
    colorHex: '#F97316',
    badgeBgHex: '#9A3412',
    titleFlavor: 'Elite dos Caçadores de Onis.',
  },
  {
    id: 'kinoto',
    index: 9,
    name: 'Kinoto',
    kanji: '乙',
    minPoints: 3800,
    xpBonusPct: 90,
    colorHex: '#F43F5E',
    badgeBgHex: '#881337',
    titleFlavor: 'Escudo da humanidade nas noites mais sombrias.',
  },
  {
    id: 'kinoe',
    index: 10,
    name: 'Kinoe',
    kanji: '甲',
    minPoints: 5200,
    xpBonusPct: 105,
    colorHex: '#C084FC',
    badgeBgHex: '#581C87',
    titleFlavor: 'Último degrau antes do posto supremo de Pilar.',
  },
  {
    id: 'hashira',
    index: 11,
    name: 'Hashira',
    kanji: '柱',
    minPoints: 7500,
    xpBonusPct: 125,
    colorHex: '#FDE047',
    badgeBgHex: '#7F1D1D',
    titleFlavor: 'Pilar Supremo do Corpo de Caçadores de Onis.',
  },
];

export function getSlayerRankMeta(
  isSlayerMember: boolean,
  contributionPoints: number
): SlayerRankMeta {
  if (!isSlayerMember) return SLAYER_CORPS_RANKS[0];
  let best = SLAYER_CORPS_RANKS[1]; // Mizunoto (+30% XP)
  for (let i = 1; i < SLAYER_CORPS_RANKS.length; i++) {
    if (contributionPoints >= SLAYER_CORPS_RANKS[i].minPoints) {
      best = SLAYER_CORPS_RANKS[i];
    }
  }
  return best;
}

export function getNextSlayerRankMeta(current: SlayerRankMeta): SlayerRankMeta | null {
  if (current.index <= 0) return SLAYER_CORPS_RANKS[1];
  if (current.index >= SLAYER_CORPS_RANKS.length - 1) return null;
  return SLAYER_CORPS_RANKS[current.index + 1];
}

export function getSlayerXpMultiplier(
  isSlayerMember: boolean,
  contributionPoints: number
): number {
  const rank = getSlayerRankMeta(isSlayerMember, contributionPoints);
  return 1 + rank.xpBonusPct / 100;
}

// ============================================================================
// RANDOM NICHIRIN BLADE COLORS AWARDED AT FINAL SELECTION GRADUATION
// ============================================================================
export interface NichirinColorPreset {
  id: string;
  name: string;
  bladeHex: string;
  spineHex: string;
  edgeHex: string;
  hamonHex: string;
  trailHex: string;
}

export const NICHIRIN_COLOR_PRESETS: readonly NichirinColorPreset[] = [
  {
    id: 'black',
    name: 'Preta (Negra Solar)',
    bladeHex: '#18181b',
    spineHex: '#09090b',
    edgeHex: '#71717a',
    hamonHex: '#a1a1aa',
    trailHex: '#3f3f46',
  },
  {
    id: 'azure',
    name: 'Azul-Marinho (Água)',
    bladeHex: '#0284c7',
    spineHex: '#082f49',
    edgeHex: '#bae6fd',
    hamonHex: '#7dd3fc',
    trailHex: '#38bdf8',
  },
  {
    id: 'crimson',
    name: 'Carmesim (Chamas)',
    bladeHex: '#dc2626',
    spineHex: '#450a0a',
    edgeHex: '#fecaca',
    hamonHex: '#fb923c',
    trailHex: '#f97316',
  },
  {
    id: 'amber',
    name: 'Âmbar Dourado (Trovão)',
    bladeHex: '#eab308',
    spineHex: '#422006',
    edgeHex: '#fef9c3',
    hamonHex: '#fde047',
    trailHex: '#facc15',
  },
  {
    id: 'emerald',
    name: 'Verde Esmeralda (Vento)',
    bladeHex: '#10b981',
    spineHex: '#064e3b',
    edgeHex: '#d1fae5',
    hamonHex: '#6ee7b7',
    trailHex: '#34d399',
  },
  {
    id: 'wisteria',
    name: 'Lavanda Glicínia',
    bladeHex: '#a855f7',
    spineHex: '#3b0764',
    edgeHex: '#f3e8ff',
    hamonHex: '#d8b4fe',
    trailHex: '#c084fc',
  },
  {
    id: 'mist_white',
    name: 'Branco-Névoa',
    bladeHex: '#cbd5e1',
    spineHex: '#334155',
    edgeHex: '#f8fafc',
    hamonHex: '#e0f2fe',
    trailHex: '#e2e8f0',
  },
  {
    id: 'indigo',
    name: 'Índigo Crepúsculo',
    bladeHex: '#4f46e5',
    spineHex: '#1e1b4b',
    edgeHex: '#e0e7ff',
    hamonHex: '#a5b4fc',
    trailHex: '#818cf8',
  },
];

export function rollRandomNichirinColor(): NichirinColorPreset {
  return NICHIRIN_COLOR_PRESETS[Math.floor(Math.random() * NICHIRIN_COLOR_PRESETS.length)];
}

export function findNichirinColorPreset(colorHex?: string | null): NichirinColorPreset {
  if (!colorHex) return NICHIRIN_COLOR_PRESETS[0];
  return (
    NICHIRIN_COLOR_PRESETS.find((c) => c.bladeHex.toLowerCase() === colorHex.toLowerCase()) ||
    NICHIRIN_COLOR_PRESETS[0]
  );
}

export function buildNichirinCustomSpec(colorHex?: string | null): Partial<KatanaProceduralSpec> {
  const preset = findNichirinColorPreset(colorHex);
  return {
    spineColorHex: preset.spineHex,
    midBodyColorHex: preset.bladeHex,
    edgeColorHex: preset.edgeHex,
    hamonHighlightHex: preset.hamonHex,
    slashTrailColorHex: preset.trailHex,
  };
}

// ============================================================================
// KASUGAI CROW ROTATING MISSIONS (5 MISSIONS ROTATING EVERY 10 MINUTES)
// Always target a specific Ruin WITHOUT specifying a Ruin Rank!
// ============================================================================
export interface CrowMission {
  id: string;
  ruinId: RuinId;
  ruinLabel: string;
  title: string;
  briefing: string;
  contributionReward: number;
  monReward: number;
  completed: boolean;
}

const RUIN_META_FOR_CROW: Record<
  RuinId,
  {
    label: string;
    regionHint: string;
    titles: string[];
    briefings: string[];
    basePoints: number;
  }
> = {
  raiko: {
    label: 'Ruína Raiko',
    regionHint: '1 km ao Norte do Monte do Trovão',
    titles: [
      'Expurgo na Ruína Raiko',
      'Selo Tempestuoso da Ruína Raiko',
      'Caçada Profunda em Raiko',
    ],
    briefings: [
      'Caw! Onis se reagruparam dentro da Ruína Raiko (Norte do Monte do Trovão). Conclua a ruína em qualquer rank!',
      'Caw! O Quartel-General ordena limpar a Ruína Raiko. Derrote o chefe da ruína (qualquer rank vale)!',
      'Caw! Relatos de presenças demoníacas na Ruína Raiko. Complete a incursão em qualquer rank para ganhar contribuição!',
    ],
    basePoints: 65,
  },
  emmei: {
    label: 'Ruína Emmei',
    regionHint: '800m a Oeste da Mansão das Chamas',
    titles: [
      'Purificação da Ruína Emmei',
      'Incursão Escarlate em Emmei',
      'Patrulha Noturna na Ruína Emmei',
    ],
    briefings: [
      'Caw! Atividade demoníaca intensa na Ruína Emmei (800m a Oeste da Mansão das Chamas). Conclua a ruína em qualquer rank!',
      'Caw! A Ruína Emmei precisa ser purificada hoje. Vença o chefe interno independentemente do rank da ruína!',
      'Caw! Ordem urgente do Corpo de Caçadores: finalize a Ruína Emmei em qualquer rank para somar contribuição!',
    ],
    basePoints: 75,
  },
  mizuchi: {
    label: 'Ruína Mizuchi',
    regionHint: '800m a Sudeste da Casa do Mestre da Água',
    titles: [
      'Expedição na Ruína Mizuchi',
      'Aguas Sombrias da Ruína Mizuchi',
      'Silenciar a Gruta Mizuchi',
    ],
    briefings: [
      'Caw! Onis infestaram a gruta aquática Ruína Mizuchi (800m a Sudeste da Casa do Mestre da Água). Conclua em qualquer rank!',
      'Caw! O Mestre da Água reportou gritos vindos da Ruína Mizuchi. Derrote o chefe da gruta em qualquer rank!',
      'Caw! Missão oficial de contribuição: complete a Ruína Mizuchi sem restrição de rank!',
    ],
    basePoints: 80,
  },
  narukami: {
    label: 'Ruína Narukami',
    regionHint: '800m a Noroeste do Monte do Trovão',
    titles: [
      'Tempestade na Ruína Narukami',
      'Trovão Silencioso em Narukami',
      'Expurgo Elétrico em Narukami',
    ],
    briefings: [
      'Caw! Relâmpagos negros ecoam da Ruína Narukami (800m a Noroeste do Monte do Trovão). Conclua a ruína em qualquer rank!',
      'Caw! Mestre Jigoro pediu o extermínio do chefe da Ruína Narukami. Vença em qualquer rank!',
      'Caw! Ordem do Quartel-General: purifique a Ruína Narukami em qualquer rank para receber contribuição!',
    ],
    basePoints: 70,
  },
  kagutsuchi: {
    label: 'Ruína Kagutsuchi',
    regionHint: '800m ao Sul da Mansão das Chamas',
    titles: [
      'Fornalha da Ruína Kagutsuchi',
      'Cinzas Demoníacas em Kagutsuchi',
      'Incursão Vulcânica em Kagutsuchi',
    ],
    briefings: [
      'Caw! Vapores incandescentes saem da Ruína Kagutsuchi (800m ao Sul da Mansão das Chamas). Conclua em qualquer rank!',
      'Caw! O Mestre das Chamas alertou sobre Onis na Ruína Kagutsuchi. Derrote o chefe em qualquer rank!',
      'Caw! Missão do Corpo de Caçadores: limpe a Ruína Kagutsuchi sem restrição de rank!',
    ],
    basePoints: 78,
  },
  wadatsumi: {
    label: 'Ruína Wadatsumi',
    regionHint: '500m a Sudoeste da Casa do Mestre da Água',
    titles: [
      'Abismo da Ruína Wadatsumi',
      'Maré Oculta em Wadatsumi',
      'Purificação da Gruta Wadatsumi',
    ],
    briefings: [
      'Caw! Onis abissais emergiram na Ruína Wadatsumi (500m a Sudoeste da Casa da Água). Conclua em qualquer rank!',
      'Caw! Mestre Urokodaki detectou presença maligna na Ruína Wadatsumi. Vença o chefe da gruta em qualquer rank!',
      'Caw! Missão de contribuição: complete a Ruína Wadatsumi em qualquer rank!',
    ],
    basePoints: 76,
  },
};

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateCrowMissionsForCycle(cycleIndex: number): CrowMission[] {
  const rng = mulberry32(cycleIndex * 2654435761 + 1337);
  const allRuins: RuinId[] = ['raiko', 'emmei', 'mizuchi'];
  // Guarantee all 3 ruins appear at least once in every 5-mission rotation, plus 2 extra varied picks
  const pickedRuins: RuinId[] = [...allRuins];
  while (pickedRuins.length < CROW_MISSION_COUNT) {
    pickedRuins.push(allRuins[Math.floor(rng() * allRuins.length)]);
  }
  // Fisher-Yates shuffle
  for (let i = pickedRuins.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = pickedRuins[i];
    pickedRuins[i] = pickedRuins[j];
    pickedRuins[j] = tmp;
  }

  return pickedRuins.map((ruinId, idx) => {
    const meta = RUIN_META_FOR_CROW[ruinId];
    const titleIdx = Math.floor(rng() * meta.titles.length);
    const briefIdx = Math.floor(rng() * meta.briefings.length);
    const bonusVariance = Math.floor(rng() * 5) * 5; // 0..20 extra pts
    const contributionReward = meta.basePoints + bonusVariance + (idx === 4 ? 15 : 0);
    const monReward = 80 + Math.floor(rng() * 6) * 15;
    return {
      id: `crow_c${cycleIndex}_${idx}_${ruinId}`,
      ruinId,
      ruinLabel: meta.label,
      title: meta.titles[titleIdx],
      briefing: meta.briefings[briefIdx],
      contributionReward,
      monReward,
      completed: false,
    };
  });
}

// ============================================================================
// PERSISTED SLAYER CORPS & FINAL SELECTION STATE
// ============================================================================
export type FinalSelectionStage =
  | 'not_started'
  | 'in_progress'
  | 'return_to_girls'
  | 'completed';

export interface SlayerCorpsState {
  finalSelectionStage: FinalSelectionStage;
  examOnisEliminated: number;
  examBossDefeated: boolean;
  examFailedCount: number;
  isSlayerMember: boolean;
  hasKasugaiCrow: boolean;
  contributionPoints: number;
  nichirinBladeColorHex: string | null;
  nichirinBladeColorName: string | null;
  crowCycleIndex: number;
  crowNextRotationAt: number;
  crowMissions: CrowMission[];
  crowMissionsCompletedTotal: number;
}

export function createInitialSlayerCorpsState(now = Date.now()): SlayerCorpsState {
  const cycleIndex = Math.floor(now / CROW_MISSION_ROTATION_MS);
  const nextRot = (cycleIndex + 1) * CROW_MISSION_ROTATION_MS;
  return {
    finalSelectionStage: 'not_started',
    examOnisEliminated: 0,
    examBossDefeated: false,
    examFailedCount: 0,
    isSlayerMember: false,
    hasKasugaiCrow: false,
    contributionPoints: 0,
    nichirinBladeColorHex: null,
    nichirinBladeColorName: null,
    crowCycleIndex: cycleIndex,
    crowNextRotationAt: nextRot,
    crowMissions: generateCrowMissionsForCycle(cycleIndex),
    crowMissionsCompletedTotal: 0,
  };
}

export function syncCrowMissionRotation(
  state: SlayerCorpsState,
  now = Date.now()
): { state: SlayerCorpsState; rotated: boolean } {
  const currentCycle = Math.floor(now / CROW_MISSION_ROTATION_MS);
  const nextRot = (currentCycle + 1) * CROW_MISSION_ROTATION_MS;
  if (
    state.crowCycleIndex !== currentCycle ||
    !Array.isArray(state.crowMissions) ||
    state.crowMissions.length !== CROW_MISSION_COUNT
  ) {
    return {
      state: {
        ...state,
        crowCycleIndex: currentCycle,
        crowNextRotationAt: nextRot,
        crowMissions: generateCrowMissionsForCycle(currentCycle),
      },
      rotated: state.crowCycleIndex !== currentCycle,
    };
  }
  if (state.crowNextRotationAt !== nextRot) {
    return {
      state: {
        ...state,
        crowNextRotationAt: nextRot,
      },
      rotated: false,
    };
  }
  return { state, rotated: false };
}

export function sanitizeSlayerCorpsState(raw: unknown, now = Date.now()): SlayerCorpsState {
  if (!raw || typeof raw !== 'object') {
    return createInitialSlayerCorpsState(now);
  }
  const r = raw as Partial<SlayerCorpsState>;
  const validStages: FinalSelectionStage[] = [
    'not_started',
    'in_progress',
    'return_to_girls',
    'completed',
  ];
  const stage: FinalSelectionStage = validStages.includes(
    r.finalSelectionStage as FinalSelectionStage
  )
    ? (r.finalSelectionStage as FinalSelectionStage)
    : 'not_started';

  const isMember = Boolean(r.isSlayerMember || stage === 'completed');
  const hasCrow = Boolean(r.hasKasugaiCrow || isMember);
  const cycleIndex =
    typeof r.crowCycleIndex === 'number' && Number.isFinite(r.crowCycleIndex)
      ? Math.floor(r.crowCycleIndex)
      : Math.floor(now / CROW_MISSION_ROTATION_MS);

  const sanitizedMissions: CrowMission[] =
    Array.isArray(r.crowMissions) && r.crowMissions.length === CROW_MISSION_COUNT
      ? r.crowMissions.map((m, idx) => {
          const ruinId: RuinId =
            m?.ruinId === 'raiko' || m?.ruinId === 'emmei' || m?.ruinId === 'mizuchi'
              ? m.ruinId
              : 'raiko';
          const meta = RUIN_META_FOR_CROW[ruinId];
          return {
            id: typeof m?.id === 'string' && m.id ? m.id : `crow_c${cycleIndex}_${idx}_${ruinId}`,
            ruinId,
            ruinLabel: typeof m?.ruinLabel === 'string' && m.ruinLabel ? m.ruinLabel : meta.label,
            title: typeof m?.title === 'string' && m.title ? m.title : meta.titles[0],
            briefing: typeof m?.briefing === 'string' && m.briefing ? m.briefing : meta.briefings[0],
            contributionReward:
              typeof m?.contributionReward === 'number' && m.contributionReward > 0
                ? Math.floor(m.contributionReward)
                : meta.basePoints,
            monReward:
              typeof m?.monReward === 'number' && m.monReward >= 0 ? Math.floor(m.monReward) : 100,
            completed: Boolean(m?.completed),
          };
        })
      : generateCrowMissionsForCycle(cycleIndex);

  const base: SlayerCorpsState = {
    finalSelectionStage: stage,
    examOnisEliminated: Math.max(
      0,
      Math.min(FINAL_SELECTION_REQUIRED_ONIS, Math.floor(Number(r.examOnisEliminated) || 0))
    ),
    examBossDefeated: Boolean(r.examBossDefeated),
    examFailedCount: Math.max(0, Math.floor(Number(r.examFailedCount) || 0)),
    isSlayerMember: isMember,
    hasKasugaiCrow: hasCrow,
    contributionPoints: Math.max(0, Math.floor(Number(r.contributionPoints) || 0)),
    nichirinBladeColorHex:
      typeof r.nichirinBladeColorHex === 'string' && r.nichirinBladeColorHex
        ? r.nichirinBladeColorHex
        : null,
    nichirinBladeColorName:
      typeof r.nichirinBladeColorName === 'string' && r.nichirinBladeColorName
        ? r.nichirinBladeColorName
        : null,
    crowCycleIndex: cycleIndex,
    crowNextRotationAt: (cycleIndex + 1) * CROW_MISSION_ROTATION_MS,
    crowMissions: sanitizedMissions,
    crowMissionsCompletedTotal: Math.max(0, Math.floor(Number(r.crowMissionsCompletedTotal) || 0)),
  };

  return syncCrowMissionRotation(base, now).state;
}

// ============================================================================
// FINAL SELECTION GRADUATION REWARD ITEM FACTORIES
// ============================================================================
export const KISATSUTAI_UNIFORM_ID = 'outfit_kisatsutai_hunter';
export const FINAL_SELECTION_NICHIRIN_WEAPON_ID = 'katana_nichirin_slayer' as const;

export function createKisatsutaiUniformItem(): InventoryItem {
  return {
    id: `slayer_${KISATSUTAI_UNIFORM_ID}`,
    name: 'Roupa de Caçador (Uniforme Kisatsutai)',
    category: 'traje',
    rarity: 'Refinado',
    quantity: 1,
    equipped: false,
    garmentSlot: 'outfit',
    storeOutfitId: KISATSUTAI_UNIFORM_ID,
    clothingPrimaryHex: '#151923',
    clothingSecondaryHex: '#e2e8f0',
    description:
      'Uniforme oficial do Corpo de Caçadores de Onis tecido em fibra resistente a garras demoníacas com o kanji "滅" (Destruir) nas costas. Recebido ao concluir a Seleção Final.',
    statEffect: '+10 Dano · +8% Velocidade · +9% Crítico',
  };
}

export function createFinalSelectionNichirinItem(colorPreset: NichirinColorPreset): InventoryItem {
  return {
    id: `slayer_nichirin_${colorPreset.id}`,
    name: `Katana Nichirin (${colorPreset.name})`,
    category: 'arma',
    rarity: 'Refinado',
    quantity: 1,
    equipped: false,
    weaponId: FINAL_SELECTION_NICHIRIN_WEAPON_ID,
    nichirinColorHex: colorPreset.bladeHex,
    nichirinColorName: colorPreset.name,
    description: `Lâmina Nichirin forjada com Minério Carmesim Escarlate da Montanha da Luz Solar. Ao ser empunhada após a Seleção Final, sua lâmina tingiu-se de ${colorPreset.name}.`,
    statEffect: '+40 Dano Base · Lâmina Nichirin',
  };
}
