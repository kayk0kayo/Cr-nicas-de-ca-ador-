import { AttributeKey, AttributeProgress } from '../types/game';
import { getAttrShortLabel } from './thunderBreathing';

export const WATER_BREATHING_NAME = 'Respiração da Água';
export const WATER_ADMISSION_MON = 2500;
export const WATER_ADMISSION_HORNS = 25;

export const WATER_TRIAL_TARGETS = {
  distanceMeters: 2500,
  agilityActions: 60,
  onisEliminated: 12,
  breathFocusSeconds: 100,
  dummyHits: 60,
} as const;

export type WaterTrialStage = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface WaterMasterProgress {
  paidAdmission: boolean;
  /**
   * 0 = Not started (must pay scaled admission Mon + Oni Horns)
   * 1 = Trial 1: Travel 2,500m across the realm
   * 2 = Trial 2: Execute 60 jumps/dashes/rolls
   * 3 = Trial 3: Eliminate 12 Onis
   * 4 = Trial 4: Accumulate 100s of active Breathing [R] concentration
   * 5 = Trial 5: Strike the Water Master House training dummy 60 times
   * 6 = Completed all trials -> Water Breathing learned!
   */
  currentStage: WaterTrialStage;
  distanceMeters: number;
  agilityActions: number;
  onisEliminated: number;
  breathFocusSeconds: number;
  dummyHits: number;
}

export const INITIAL_WATER_PROGRESS: WaterMasterProgress = {
  paidAdmission: false,
  currentStage: 0,
  distanceMeters: 0,
  agilityActions: 0,
  onisEliminated: 0,
  breathFocusSeconds: 0,
  dummyHits: 0,
};

export interface WaterTrialMeta {
  stage: 1 | 2 | 3 | 4 | 5;
  title: string;
  shortLabel: string;
  description: string;
  masterQuote: string;
  target: number;
  unitLabel: string;
}

export const WATER_TRIAL_METAS: readonly WaterTrialMeta[] = [
  {
    stage: 1,
    title: '1ª Provação: Correnteza Incansável',
    shortLabel: 'Percorrer 2,5 km',
    description:
      'Percorra 2.500 metros (2,5 km) pelo mundo aberto sem perder a serenidade do passo, como um rio que nunca cessa.',
    masterQuote:
      'A água molda-se a qualquer terreno sem hesitar. Percorra 2.500 metros pela região até que suas pernas fluam como a maré.',
    target: WATER_TRIAL_TARGETS.distanceMeters,
    unitLabel: 'm',
  },
  {
    stage: 2,
    title: '2ª Provação: Fluidez da Superfície',
    shortLabel: '60 saltos ou esquivas',
    description:
      'Execute 60 saltos [Espaço] ou esquivas/rolamentos [X] para absorver impactos com a leveza das ondas.',
    masterQuote:
      'Quem se enrijece diante do perigo quebra como galho seco. Mostre-me 60 saltos ou esquivas suaves como a água.',
    target: WATER_TRIAL_TARGETS.agilityActions,
    unitLabel: 'ações',
  },
  {
    stage: 3,
    title: '3ª Provação: Maré Purificadora',
    shortLabel: 'Eliminar 12 Onis',
    description:
      'Elimine 12 Onis em combate real para provar que sua lâmina traz paz e proteção aos inocentes.',
    masterQuote:
      'A compaixão não impede o corte decisivo. Parta ao anoitecer e purifique 12 Onis com sua espada.',
    target: WATER_TRIAL_TARGETS.onisEliminated,
    unitLabel: 'Onis',
  },
  {
    stage: 4,
    title: '4ª Provação: Lago Sereno',
    shortLabel: 'Respirar 100s concentrado',
    description:
      'Mantenha a Concentração Total segurando [R] por 100 segundos acumulados para encher seus pulmões de calma absoluta.',
    masterQuote:
      'Respire fundo, como a névoa fria do Monte Sagiri. Acumule 100 segundos de respiração concentrada sem perder a serenidade.',
    target: WATER_TRIAL_TARGETS.breathFocusSeconds,
    unitLabel: 's',
  },
  {
    stage: 5,
    title: '5ª Provação: A Rocha Partida',
    shortLabel: 'Acertar boneco do Mestre 60x',
    description:
      'No pátio da Casa do Mestre da Água, acerte 60 golpes firmes no boneco de treinamento até dominar o fluxo contínuo.',
    masterQuote:
      'Última provação! Golpeie o boneco de treino em meu pátio 60 vezes até que cada corte tenha o peso de uma cachoeira.',
    target: WATER_TRIAL_TARGETS.dummyHits,
    unitLabel: 'golpes',
  },
];

export type WaterAnimationProfile =
  | 'water_surface_slash' // 1st Form: Minamo Giri
  | 'water_wheel' // 2nd Form: Mizu Guruma
  | 'flowing_dance' // 3rd Form: Ryūryū Mai
  | 'striking_tide' // 4th Form: Uchishio
  | 'blessed_rain' // 5th Form: Kanten no Jiu
  | 'whirlpool' // 6th Form: Nejire Uzu
  | 'drop_ripple_thrust' // 7th Form: Shizuku Hamon Tsuki
  | 'waterfall_basin' // 8th Form: Takitsubo
  | 'splashing_water_flow' // 9th Form: Suiryū Shibuki
  | 'constant_flux_dragon'; // 10th Form: Seisei Ruten (ULTIMATE)

export interface WaterFormRequirement {
  attr: AttributeKey;
  level: number;
}

export interface WaterBreathingForm {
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
  requirements: WaterFormRequirement[];
  animationProfile: WaterAnimationProfile;
}

export const WATER_BREATHING_FORMS: readonly WaterBreathingForm[] = [
  {
    index: 1,
    pcKey: '1',
    pcKeyCode: 'Digit1',
    kanji: '壱ノ型',
    name: 'Minamo Giri — Corte da Superfície da Água',
    shortName: 'Superfície d’Água',
    description:
      'Corte horizontal concentrado que gera uma lâmina fluida de água azul-profundo capaz de decapitar o alvo com precisão serena.',
    breathCost: 13,
    cooldownSec: 3.1,
    durationSec: 0.46,
    damageMultiplier: 2.2,
    postureDamage: 38,
    hitCount: 1,
    rangeMeters: 6.0,
    dashDistance: 5.2,
    requirements: [], // Desbloqueada imediatamente ao aprender
    animationProfile: 'water_surface_slash',
  },
  {
    index: 2,
    pcKey: '2',
    pcKeyCode: 'Digit2',
    kanji: '弐ノ型',
    name: 'Mizu Guruma — Roda d’Água',
    shortName: 'Roda d’Água',
    description:
      'Salto giratório vertical formando uma roda d’água cortante que dilacera o inimigo no avanço aéreo.',
    breathCost: 17,
    cooldownSec: 4.2,
    durationSec: 0.54,
    damageMultiplier: 1.35,
    postureDamage: 28,
    hitCount: 2,
    rangeMeters: 5.6,
    dashDistance: 4.8,
    requirements: [
      { attr: 'kenjutsu', level: 8 },
      { attr: 'speed', level: 8 },
    ],
    animationProfile: 'water_wheel',
  },
  {
    index: 3,
    pcKey: '3',
    pcKeyCode: 'Digit3',
    kanji: '参ノ型',
    name: 'Ryūryū Mai — Dança Fluida',
    shortName: 'Dança Fluida',
    description:
      'Movimento contínuo e serpentino que desliza entre os inimigos desferindo três cortes fluidos em correnteza.',
    breathCost: 20,
    cooldownSec: 5.0,
    durationSec: 0.64,
    damageMultiplier: 1.05,
    postureDamage: 24,
    hitCount: 3,
    rangeMeters: 6.4,
    dashDistance: 6.0,
    requirements: [
      { attr: 'kenjutsu', level: 12 },
      { attr: 'speed', level: 12 },
      { attr: 'breathing', level: 10 },
    ],
    animationProfile: 'flowing_dance',
  },
  {
    index: 4,
    pcKey: '4',
    pcKeyCode: 'Digit4',
    kanji: '肆ノ型',
    name: 'Uchishio — Maré Impactante',
    shortName: 'Maré Impactante',
    description:
      'Sequência veloz de ondas crescentes em arco consecutivo que golpeiam múltiplos inimigos à frente.',
    breathCost: 23,
    cooldownSec: 5.6,
    durationSec: 0.66,
    damageMultiplier: 1.22,
    postureDamage: 28,
    hitCount: 3,
    rangeMeters: 6.8,
    dashDistance: 4.2,
    requirements: [
      { attr: 'kenjutsu', level: 15 },
      { attr: 'strength', level: 12 },
      { attr: 'breathing', level: 13 },
    ],
    animationProfile: 'striking_tide',
  },
  {
    index: 5,
    pcKey: '5',
    pcKeyCode: 'Digit5',
    kanji: '伍ノ型',
    name: 'Kanten no Jiu — Chuva Abençoada Após a Seca',
    shortName: 'Chuva Abençoada',
    description:
      'Corte gracioso e misericordioso de elevadíssimo multiplicador, quase imperceptível, que encerra o combate num único traço.',
    breathCost: 25,
    cooldownSec: 6.6,
    durationSec: 0.56,
    damageMultiplier: 3.35,
    postureDamage: 66,
    hitCount: 1,
    rangeMeters: 6.4,
    dashDistance: 4.5,
    requirements: [
      { attr: 'kenjutsu', level: 19 },
      { attr: 'breathing', level: 17 },
      { attr: 'defense', level: 14 },
    ],
    animationProfile: 'blessed_rain',
  },
  {
    index: 6,
    pcKey: '6',
    pcKeyCode: 'Digit6',
    kanji: '陸ノ型',
    name: 'Nejire Uzu — Redemoinho',
    shortName: 'Redemoinho',
    description:
      'Torção espiral em 360° que cria um turbilhão aquático violento ao redor do caçador, triturando todos os Onis próximos.',
    breathCost: 28,
    cooldownSec: 7.2,
    durationSec: 0.72,
    damageMultiplier: 1.25,
    postureDamage: 30,
    hitCount: 3,
    rangeMeters: 6.8,
    dashDistance: 1.6,
    isAoe360: true,
    requirements: [
      { attr: 'kenjutsu', level: 23 },
      { attr: 'defense', level: 18 },
      { attr: 'breathing', level: 20 },
    ],
    animationProfile: 'whirlpool',
  },
  {
    index: 7,
    pcKey: '7',
    pcKeyCode: 'Digit7',
    kanji: '漆ノ型',
    name: 'Shizuku Hamon Tsuki — Perfuração de Onda: Gota',
    shortName: 'Perfuração Gota',
    description:
      'A estocada mais rápida da Respiração da Água: dispara em linha reta gerando anéis concêntricos que perfuram a guarda instantaneamente.',
    breathCost: 30,
    cooldownSec: 7.6,
    durationSec: 0.5,
    damageMultiplier: 2.95,
    postureDamage: 74,
    hitCount: 2,
    rangeMeters: 9.6,
    dashDistance: 7.4,
    requirements: [
      { attr: 'kenjutsu', level: 27 },
      { attr: 'speed', level: 24 },
      { attr: 'strength', level: 20 },
    ],
    animationProfile: 'drop_ripple_thrust',
  },
  {
    index: 8,
    pcKey: '8',
    pcKeyCode: 'Digit8',
    kanji: '捌ノ型',
    name: 'Takitsubo — Bacia da Cachoeira',
    shortName: 'Bacia Cachoeira',
    description:
      'Salto vertical seguido de golpe descendente devastador que esmaga o chão com a força de uma cachoeira em anel circular.',
    breathCost: 34,
    cooldownSec: 8.8,
    durationSec: 0.76,
    damageMultiplier: 1.65,
    postureDamage: 46,
    hitCount: 3,
    rangeMeters: 7.6,
    dashDistance: 3.4,
    isAoe360: true,
    requirements: [
      { attr: 'kenjutsu', level: 31 },
      { attr: 'strength', level: 26 },
      { attr: 'jump', level: 18 },
    ],
    animationProfile: 'waterfall_basin',
  },
  {
    index: 9,
    pcKey: '9',
    pcKeyCode: 'Digit9',
    kanji: '玖ノ型',
    name: 'Suiryū Shibuki — Respingo Caótico',
    shortName: 'Respingo Caótico',
    description:
      'Passos levíssimos que mal tocam o solo, permitindo cinco investidas ultrarrápidas em zigue-zague cercadas por respingos cortantes.',
    breathCost: 38,
    cooldownSec: 10.0,
    durationSec: 0.84,
    damageMultiplier: 0.96,
    postureDamage: 22,
    hitCount: 5,
    rangeMeters: 7.8,
    dashDistance: 6.4,
    requirements: [
      { attr: 'kenjutsu', level: 35 },
      { attr: 'speed', level: 30 },
      { attr: 'stamina', level: 24 },
    ],
    animationProfile: 'splashing_water_flow',
  },
  {
    index: 10,
    pcKey: '0',
    pcKeyCode: 'Digit0',
    kanji: '拾ノ型',
    name: 'Seisei Ruten — Fluxo Constante (Dragão de Água)',
    shortName: 'Fluxo Constante (ULT)',
    description:
      'ULTIMATE CINEMATOGRÁFICA: Ataque contínuo que cresce em força a cada rotação, conjurando o colossal Dragão de Água em espiral. Invulnerável durante toda a técnica e por 1,3s após o término.',
    breathCost: 48,
    cooldownSec: 14.5,
    durationSec: 1.65,
    damageMultiplier: 2.65,
    postureDamage: 58,
    hitCount: 4,
    rangeMeters: 10.2,
    dashDistance: 9.8,
    isAoe360: true,
    isUltimate: true,
    requirements: [
      { attr: 'kenjutsu', level: 40 },
      { attr: 'breathing', level: 32 },
      { attr: 'speed', level: 32 },
      { attr: 'defense', level: 28 },
    ],
    animationProfile: 'constant_flux_dragon',
  },
];

export function isWaterFormUnlocked(
  form: WaterBreathingForm,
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

export function formatWaterFormRequirements(
  form: WaterBreathingForm,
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

export function sanitizeWaterProgress(raw: unknown): WaterMasterProgress {
  if (!raw || typeof raw !== 'object') return { ...INITIAL_WATER_PROGRESS };
  const r = raw as Partial<WaterMasterProgress>;
  const stageNum =
    typeof r.currentStage === 'number' && Number.isFinite(r.currentStage)
      ? Math.max(0, Math.min(6, Math.floor(r.currentStage)))
      : 0;
  return {
    paidAdmission: Boolean(r.paidAdmission) || stageNum >= 1,
    currentStage: stageNum as WaterTrialStage,
    distanceMeters: Math.max(0, Number(r.distanceMeters) || 0),
    agilityActions: Math.max(0, Math.floor(Number(r.agilityActions) || 0)),
    onisEliminated: Math.max(0, Math.floor(Number(r.onisEliminated) || 0)),
    breathFocusSeconds: Math.max(0, Number(r.breathFocusSeconds) || 0),
    dummyHits: Math.max(0, Math.floor(Number(r.dummyHits) || 0)),
  };
}
