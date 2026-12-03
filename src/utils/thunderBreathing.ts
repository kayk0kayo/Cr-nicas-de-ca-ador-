import { AttributeKey, AttributeProgress, InventoryItem } from '../types/game';

export const THUNDER_BREATHING_NAME = 'Respiração do Trovão';
export const ONI_HORN_ITEM_ID = 'oni_horn';
export const ONI_HORN_DROP_CHANCE = 0.4;
export const THUNDER_ADMISSION_MON = 2000;
export const THUNDER_ADMISSION_HORNS = 25;

export const THUNDER_TRIAL_TARGETS = {
  distanceMeters: 2000,
  onisEliminated: 10,
  jumpsDone: 50,
  mountainTrips: 10,
  dummyHits: 50,
} as const;

export type ThunderTrialStage = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface ThunderMasterProgress {
  paidAdmission: boolean;
  /**
   * 0 = Not started (must pay 2000 Mon + 25 Oni Horns)
   * 1 = Trial 1: Travel 2,000m (2 km)
   * 2 = Trial 2: Eliminate 10 Onis
   * 3 = Trial 3: Jump 50 times
   * 4 = Trial 4: Descend and climb Mount Raikō 10 times
   * 5 = Trial 5: Strike the mountain training dummy 50 times
   * 6 = Completed all trials -> Thunder Breathing learned!
   */
  currentStage: ThunderTrialStage;
  distanceMeters: number;
  onisEliminated: number;
  jumpsDone: number;
  mountainTrips: number;
  reachedMountainBase: boolean;
  dummyHits: number;
}

export const INITIAL_THUNDER_PROGRESS: ThunderMasterProgress = {
  paidAdmission: false,
  currentStage: 0,
  distanceMeters: 0,
  onisEliminated: 0,
  jumpsDone: 0,
  mountainTrips: 0,
  reachedMountainBase: false,
  dummyHits: 0,
};

export interface ThunderTrialMeta {
  stage: 1 | 2 | 3 | 4 | 5;
  title: string;
  shortLabel: string;
  description: string;
  masterQuote: string;
  target: number;
  unitLabel: string;
}

export const THUNDER_TRIAL_METAS: readonly ThunderTrialMeta[] = [
  {
    stage: 1,
    title: '1ª Provação: Marcha do Relâmpago',
    shortLabel: 'Percorrer 2 km',
    description: 'Percorra 2.000 metros (2 km) correndo ou caminhando para forjar pernas velozes como o raio.',
    masterQuote:
      'A Respiração do Trovão nasce nas pernas! Antes de empunhar o relâmpago, percorra 2 quilômetros sem hesitar.',
    target: THUNDER_TRIAL_TARGETS.distanceMeters,
    unitLabel: 'm',
  },
  {
    stage: 2,
    title: '2ª Provação: Batismo do Trovão',
    shortLabel: 'Eliminar 10 Onis',
    description: 'Elimine 10 Onis em combate real para dominar o medo sob o céu noturno.',
    masterQuote:
      'Velocidade sem coragem de nada serve! Desça às matas à noite e elimine 10 Onis.',
    target: THUNDER_TRIAL_TARGETS.onisEliminated,
    unitLabel: 'Onis',
  },
  {
    stage: 3,
    title: '3ª Provação: Impulso das Nuvens',
    shortLabel: 'Pular 50 vezes',
    description: 'Execute 50 saltos completos para fortalecer tendões e explosão muscular.',
    masterQuote:
      'Seus tornozelos precisam suportar o impacto de um trovão! Realize 50 saltos firmes.',
    target: THUNDER_TRIAL_TARGETS.jumpsDone,
    unitLabel: 'pulos',
  },
  {
    stage: 4,
    title: '4ª Provação: Escala do Monte Raikō',
    shortLabel: 'Descer e subir o monte 10x',
    description:
      'Desça até o pórtico da base do Monte do Trovão e suba novamente até o cume 10 vezes seguidas.',
    masterQuote:
      'Agora o verdadeiro suplício começa: desça até a base do monte e suba de volta até minha casa 10 vezes!',
    target: THUNDER_TRIAL_TARGETS.mountainTrips,
    unitLabel: 'voltas',
  },
  {
    stage: 5,
    title: '5ª Provação: Precisão da Lâmina',
    shortLabel: 'Acertar boneco do monte 50x',
    description:
      'Acerte 50 golpes no boneco de treino localizado na área de treinamento ao lado da casa do Mestre.',
    masterQuote:
      'Último passo, discípulo! Vá ao pátio de treinamento ao lado da casa e acerte o boneco de treino 50 vezes com perfeição.',
    target: THUNDER_TRIAL_TARGETS.dummyHits,
    unitLabel: 'golpes',
  },
];

export type ThunderAnimationProfile =
  | 'flash_dash' // 1st Form: Hekireki Issen (low iaijutsu dash + horizontal burst)
  | 'five_ball_flurry' // 2nd Form: Inadama (5 rapid frontal strikes)
  | 'thunder_swarm_spin' // 3rd Form: Shubun Seirai (360 rotating shockwave)
  | 'distant_thunder_arc' // 4th Form: Enrai (ranged jagged bolt projection)
  | 'heat_lightning_rise' // 5th Form: Netsu Kairai (rising vertical thunder pillar slash)
  | 'rumble_flash_dome' // 6th Form: Dengo Raigo (multi-angle lightning cage)
  | 'flaming_thunder_god' // 7th Form: Honoikazuchi no Kami (supersonic dragon charge)
  | 'sixfold_zigzag' // 8th Form: Hekireki Issen Rokuren (6 chained zig-zag dashes)
  | 'godspeed_burst' // 9th Form: Shinsoku (ultra-fast blinding thunder lunge)
  | 'heavenly_judgment'; // 10th Form: Raiko Tenrai (high leap + meteoric sky-lightning slam)

export interface ThunderFormRequirement {
  attr: AttributeKey;
  level: number;
}

export interface ThunderBreathingForm {
  index: number; // 1..10
  pcKey: string; // '1'..'9', '0'
  pcKeyCode: string; // 'Digit1'..'Digit9', 'Digit0'
  kanji: string;
  name: string;
  shortName: string;
  description: string;
  breathCost: number;
  cooldownSec: number;
  durationSec: number;
  damageMultiplier: number;
  postureDamage: number;
  hitCount: number;
  rangeMeters: number;
  dashDistance: number;
  isAoe360?: boolean;
  isUltimate?: boolean;
  requirements: ThunderFormRequirement[];
  animationProfile: ThunderAnimationProfile;
}

export const THUNDER_BREATHING_FORMS: readonly ThunderBreathingForm[] = [
  {
    index: 1,
    pcKey: '1',
    pcKeyCode: 'Digit1',
    kanji: '壱ノ型',
    name: 'Hekireki Issen — Lampejo do Trovão',
    shortName: 'Lampejo do Trovão',
    description:
      'Postura baixa iaijutsu seguida de arrancada relâmpago frontal em velocidade extrema com corte elétrico explosivo.',
    breathCost: 14,
    cooldownSec: 3.2,
    durationSec: 0.46,
    damageMultiplier: 2.15,
    postureDamage: 38,
    hitCount: 1,
    rangeMeters: 5.8,
    dashDistance: 6.2,
    requirements: [], // Unlocked immediately upon learning Thunder Breathing (1 of 10)
    animationProfile: 'flash_dash',
  },
  {
    index: 2,
    pcKey: '2',
    pcKeyCode: 'Digit2',
    kanji: '弐ノ型',
    name: 'Inadama — Bola de Relâmpago',
    shortName: 'Bola de Relâmpago',
    description:
      'Dispara cinco cortes quase simultâneos em arco frontal envoltos em arcos amarelos e azuis.',
    breathCost: 18,
    cooldownSec: 4.5,
    durationSec: 0.62,
    damageMultiplier: 0.72,
    postureDamage: 16,
    hitCount: 5,
    rangeMeters: 4.4,
    dashDistance: 2.2,
    requirements: [
      { attr: 'kenjutsu', level: 8 },
      { attr: 'speed', level: 8 },
    ],
    animationProfile: 'five_ball_flurry',
  },
  {
    index: 3,
    pcKey: '3',
    pcKeyCode: 'Digit3',
    kanji: '参ノ型',
    name: 'Shūbun Seirai — Enxame de Trovões',
    shortName: 'Enxame de Trovões',
    description:
      'Giro circular de 360° em altíssima rotação liberando ondas concêntricas de relâmpagos ao redor.',
    breathCost: 22,
    cooldownSec: 5.5,
    durationSec: 0.64,
    damageMultiplier: 1.05,
    postureDamage: 24,
    hitCount: 3,
    rangeMeters: 5.2,
    dashDistance: 1.2,
    isAoe360: true,
    requirements: [
      { attr: 'kenjutsu', level: 12 },
      { attr: 'breathing', level: 10 },
      { attr: 'strength', level: 10 },
    ],
    animationProfile: 'thunder_swarm_spin',
  },
  {
    index: 4,
    pcKey: '4',
    pcKeyCode: 'Digit4',
    kanji: '肆ノ型',
    name: 'Enrai — Trovão Distante',
    shortName: 'Trovão Distante',
    description:
      'Projeta feixes de raios em zigue-zague à distância, eletrocutando alvos à frente com múltiplas descargas.',
    breathCost: 24,
    cooldownSec: 6.0,
    durationSec: 0.56,
    damageMultiplier: 1.35,
    postureDamage: 26,
    hitCount: 2,
    rangeMeters: 10.5,
    dashDistance: 1.0,
    requirements: [
      { attr: 'kenjutsu', level: 16 },
      { attr: 'speed', level: 14 },
      { attr: 'breathing', level: 14 },
    ],
    animationProfile: 'distant_thunder_arc',
  },
  {
    index: 5,
    pcKey: '5',
    pcKeyCode: 'Digit5',
    kanji: '伍ノ型',
    name: 'Netsu Kairai — Trovão de Calor',
    shortName: 'Trovão de Calor',
    description:
      'Corte ascendente feroz que rasga o ar com uma coluna vertical de relâmpagos dourados e azuis.',
    breathCost: 26,
    cooldownSec: 6.5,
    durationSec: 0.58,
    damageMultiplier: 2.85,
    postureDamage: 54,
    hitCount: 1,
    rangeMeters: 5.6,
    dashDistance: 3.4,
    requirements: [
      { attr: 'kenjutsu', level: 20 },
      { attr: 'speed', level: 20 },
      { attr: 'strength', level: 15 },
    ],
    animationProfile: 'heat_lightning_rise',
  },
  {
    index: 6,
    pcKey: '6',
    pcKeyCode: 'Digit6',
    kanji: '陸ノ型',
    name: 'Dengō Raigō — Estrondo e Clarão',
    shortName: 'Estrondo e Clarão',
    description:
      'Sequência fulminante de cortes em múltiplos ângulos que cerca todos os inimigos em um domo elétrico.',
    breathCost: 30,
    cooldownSec: 7.5,
    durationSec: 0.72,
    damageMultiplier: 0.98,
    postureDamage: 20,
    hitCount: 4,
    rangeMeters: 6.6,
    dashDistance: 2.8,
    isAoe360: true,
    requirements: [
      { attr: 'kenjutsu', level: 24 },
      { attr: 'speed', level: 22 },
      { attr: 'stamina', level: 18 },
    ],
    animationProfile: 'rumble_flash_dome',
  },
  {
    index: 7,
    pcKey: '7',
    pcKeyCode: 'Digit7',
    kanji: '漆ノ型',
    name: 'Honoikazuchi no Kami — Deus do Trovão',
    shortName: 'Deus do Trovão',
    description:
      'Arrancada supersônica acompanhada pela espiral de um dragão elétrico dourado e azul que atravessa o alvo.',
    breathCost: 36,
    cooldownSec: 9.0,
    durationSec: 0.68,
    damageMultiplier: 3.85,
    postureDamage: 72,
    hitCount: 1,
    rangeMeters: 8.6,
    dashDistance: 9.5,
    requirements: [
      { attr: 'kenjutsu', level: 28 },
      { attr: 'speed', level: 26 },
      { attr: 'breathing', level: 22 },
    ],
    animationProfile: 'flaming_thunder_god',
  },
  {
    index: 8,
    pcKey: '8',
    pcKeyCode: 'Digit8',
    kanji: '捌ノ型',
    name: 'Hekireki Issen · Rokuren (Seis Dobras)',
    shortName: 'Seis Dobras',
    description:
      'Seis investidas relâmpago encadeadas em zigue-zague que rasgam o campo de batalha sem dar chance de reação.',
    breathCost: 38,
    cooldownSec: 10.0,
    durationSec: 0.86,
    damageMultiplier: 0.92,
    postureDamage: 18,
    hitCount: 6,
    rangeMeters: 7.4,
    dashDistance: 8.4,
    requirements: [
      { attr: 'kenjutsu', level: 32 },
      { attr: 'speed', level: 30 },
      { attr: 'jump', level: 20 },
    ],
    animationProfile: 'sixfold_zigzag',
  },
  {
    index: 9,
    pcKey: '9',
    pcKeyCode: 'Digit9',
    kanji: '玖ノ型',
    name: 'Shinsoku — Velocidade Divina',
    shortName: 'Velocidade Divina',
    description:
      'Sobrecarga elétrica extrema nas pernas para uma investida instantânea com onda de choque devastadora.',
    breathCost: 42,
    cooldownSec: 11.5,
    durationSec: 0.6,
    damageMultiplier: 4.55,
    postureDamage: 88,
    hitCount: 1,
    rangeMeters: 9.5,
    dashDistance: 11.5,
    requirements: [
      { attr: 'kenjutsu', level: 36 },
      { attr: 'speed', level: 35 },
      { attr: 'strength', level: 25 },
    ],
    animationProfile: 'godspeed_burst',
  },
  {
    index: 10,
    pcKey: '0',
    pcKeyCode: 'Digit0',
    kanji: '拾ノ型',
    name: 'Raikō Tenrai — Juízo do Trovão Celestial',
    shortName: 'Trovão Celestial (Ultimate)',
    description:
      'ULTIMATE CINEMATOGRÁFICA: Salto celestial seguido de queda meteórica que invoca o dragão do trovão e pilares de relâmpago do céu. Invulnerável durante a execução.',
    breathCost: 48,
    cooldownSec: 14.0,
    durationSec: 1.55,
    damageMultiplier: 2.45,
    postureDamage: 52,
    hitCount: 4,
    rangeMeters: 9.4,
    dashDistance: 5.8,
    isAoe360: true,
    isUltimate: true,
    requirements: [
      { attr: 'kenjutsu', level: 42 },
      { attr: 'speed', level: 40 },
      { attr: 'strength', level: 32 },
      { attr: 'breathing', level: 30 },
    ],
    animationProfile: 'heavenly_judgment',
  },
];

const ATTR_SHORT_NAMES: Record<AttributeKey, string> = {
  kenjutsu: 'Esgrima',
  vitality: 'Vida',
  stamina: 'Stamina',
  breathing: 'Respiração',
  regeneration: 'Regeneração',
  defense: 'Defesa',
  speed: 'Velocidade',
  jump: 'Pulo',
  strength: 'Força',
};

export function getAttrShortLabel(key: AttributeKey): string {
  return ATTR_SHORT_NAMES[key] || key;
}

export function isThunderFormUnlocked(
  form: ThunderBreathingForm,
  attributes: Record<AttributeKey, AttributeProgress>
): boolean {
  if (form.requirements.length === 0) return true;
  for (let i = 0; i < form.requirements.length; i++) {
    const req = form.requirements[i];
    const currentLvl = attributes[req.attr]?.level ?? 1;
    if (currentLvl < req.level) return false;
  }
  return true;
}

export function formatThunderFormRequirements(
  form: ThunderBreathingForm,
  attributes?: Record<AttributeKey, AttributeProgress>
): string {
  if (form.requirements.length === 0) return 'Desbloqueada ao aprender';
  return form.requirements
    .map((req) => {
      const label = getAttrShortLabel(req.attr);
      if (attributes) {
        const cur = attributes[req.attr]?.level ?? 1;
        return `${label} ${cur}/${req.level}`;
      }
      return `${label} ${req.level}`;
    })
    .join(' · ');
}

export function createOniHornInventoryItem(quantity: number): InventoryItem {
  return {
    id: ONI_HORN_ITEM_ID,
    name: 'Chifre de Oni',
    category: 'material',
    rarity: 'Refinado',
    quantity,
    equipped: false,
    description:
      'Chifre enegrecido obtido ao derrotar Onis (40% de chance). Requisito essencial para a admissão do Mestre da Respiração do Trovão no Monte Raikō.',
    statEffect: 'Material de Caça · Treino do Trovão',
  };
}

export function sanitizeThunderProgress(raw: unknown): ThunderMasterProgress {
  if (!raw || typeof raw !== 'object') return { ...INITIAL_THUNDER_PROGRESS };
  const r = raw as Partial<ThunderMasterProgress>;
  const stageNum =
    typeof r.currentStage === 'number' && Number.isFinite(r.currentStage)
      ? Math.max(0, Math.min(6, Math.floor(r.currentStage)))
      : 0;
  return {
    paidAdmission: Boolean(r.paidAdmission) || stageNum >= 1,
    currentStage: stageNum as ThunderTrialStage,
    distanceMeters: Math.max(0, Number(r.distanceMeters) || 0),
    onisEliminated: Math.max(0, Math.floor(Number(r.onisEliminated) || 0)),
    jumpsDone: Math.max(0, Math.floor(Number(r.jumpsDone) || 0)),
    mountainTrips: Math.max(0, Math.floor(Number(r.mountainTrips) || 0)),
    reachedMountainBase: Boolean(r.reachedMountainBase),
    dummyHits: Math.max(0, Math.floor(Number(r.dummyHits) || 0)),
  };
}

export function computeScaledBreathingAdmission(
  baseMon: number,
  baseHorns: number,
  otherLearnedCount: number
): { mon: number; horns: number } {
  const n = Math.max(0, Math.floor(otherLearnedCount));
  return {
    mon: Math.round(baseMon * (1 + n * 1.0)),
    horns: Math.round(baseHorns * (1 + n * 0.6)),
  };
}
