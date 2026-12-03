import { AttributeKey, AttributeProgress } from '../types/game';
import { getAttrShortLabel } from './thunderBreathing';

export const FLAME_BREATHING_NAME = 'Respiração das Chamas';
export const FLAME_ADMISSION_MON = 2500;
export const FLAME_ADMISSION_HORNS = 25;

export const FLAME_TRIAL_TARGETS = {
  distanceMeters: 2500,
  agilityActions: 60,
  onisEliminated: 12,
  breathFocusSeconds: 100,
  dummyHits: 60,
} as const;

export type FlameTrialStage = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface FlameMasterProgress {
  paidAdmission: boolean;
  /**
   * 0 = Not started (must pay 2500 Mon + 25 Oni Horns)
   * 1 = Trial 1: Travel 2,500m across the realm
   * 2 = Trial 2: Execute 60 jumps/dashes/rolls
   * 3 = Trial 3: Eliminate 12 Onis
   * 4 = Trial 4: Accumulate 100s of active Breathing [R] concentration
   * 5 = Trial 5: Strike the Flame Mansion training dummy 60 times
   * 6 = Completed all trials -> Flame Breathing learned!
   */
  currentStage: FlameTrialStage;
  distanceMeters: number;
  agilityActions: number;
  onisEliminated: number;
  breathFocusSeconds: number;
  dummyHits: number;
}

export const INITIAL_FLAME_PROGRESS: FlameMasterProgress = {
  paidAdmission: false,
  currentStage: 0,
  distanceMeters: 0,
  agilityActions: 0,
  onisEliminated: 0,
  breathFocusSeconds: 0,
  dummyHits: 0,
};

export interface FlameTrialMeta {
  stage: 1 | 2 | 3 | 4 | 5;
  title: string;
  shortLabel: string;
  description: string;
  masterQuote: string;
  target: number;
  unitLabel: string;
}

export const FLAME_TRIAL_METAS: readonly FlameTrialMeta[] = [
  {
    stage: 1,
    title: '1ª Provação: Chama Inextinguível',
    shortLabel: 'Percorrer 2,5 km',
    description:
      'Percorra 2.500 metros (2,5 km) com o coração em brasa para despertar o vigor incansável dos Rengoku.',
    masterQuote:
      'Incendeie seu espírito! Percorra 2.500 metros pelo mundo sem deixar a brasa em seu peito se apagar!',
    target: FLAME_TRIAL_TARGETS.distanceMeters,
    unitLabel: 'm',
  },
  {
    stage: 2,
    title: '2ª Provação: Passos da Fogueira',
    shortLabel: '60 saltos ou esquivas',
    description:
      'Execute 60 saltos [Espaço] ou esquivas/rolamentos [X] para dominar o impulso explosivo das chamas.',
    masterQuote:
      'O fogo dança sem hesitação! Mostre-me 60 saltos ou esquivas ágeis para temperar seu corpo.',
    target: FLAME_TRIAL_TARGETS.agilityActions,
    unitLabel: 'ações',
  },
  {
    stage: 3,
    title: '3ª Provação: Purificação da Noite',
    shortLabel: 'Eliminar 12 Onis',
    description:
      'Elimine 12 Onis em combate real para provar que sua chama protege os inocentes na escuridão.',
    masterQuote:
      'Empunhar a chama exige coragem absoluta! Saia às matas e purifique 12 Onis com sua lâmina.',
    target: FLAME_TRIAL_TARGETS.onisEliminated,
    unitLabel: 'Onis',
  },
  {
    stage: 4,
    title: '4ª Provação: Pulmões de Forja',
    shortLabel: 'Respirar 100s concentrado',
    description:
      'Mantenha a Concentração Total segurando [R] por 100 segundos acumulados para manter a chama viva no sangue.',
    masterQuote:
      'Sem respiração contínua, o fogo morre em cinzas! Concentre o fôlego por 100 segundos sem perder o ritmo.',
    target: FLAME_TRIAL_TARGETS.breathFocusSeconds,
    unitLabel: 's',
  },
  {
    stage: 5,
    title: '5ª Provação: Espada Flamejante',
    shortLabel: 'Acertar boneco da mansão 60x',
    description:
      'Vá ao pátio de treinamento da Mansão das Chamas e acerte 60 golpes no boneco de treino.',
    masterQuote:
      'Último teste, jovem caçador! Golpeie o boneco de treino do meu pátio 60 vezes até sentir o aço queimar!',
    target: FLAME_TRIAL_TARGETS.dummyHits,
    unitLabel: 'golpes',
  },
];

export type FlameAnimationProfile =
  | 'unknowing_fire_dash' // 1st Form: Shiranui (horizontal high-speed dash + blazing decapitation arc)
  | 'rising_scorching_sun' // 2nd Form: Nobori En Ten (upward arched solar slash)
  | 'blazing_universe' // 3rd Form: Kien Banshō (overhead downward cleaving fire arc)
  | 'blooming_flame_undulation' // 4th Form: Sei En no Uneri (360° swirling defensive flame vortex)
  | 'flame_tiger' // 5th Form: Enko (rushing triple slash summoning a roaring Flame Tiger)
  | 'dancing_ember_flurry' // 6th Form: Shōen no Mai (5 graceful swirling cross-slashes)
  | 'crimson_flame_wave' // 7th Form: Kōen Reppa (projected long-range crimson crescent fire wave)
  | 'hellfire_tempest' // 8th Form: Gōka no Tachi (aerial spin smash creating an expanding ember shockwave)
  | 'rengoku_purgatory'; // 9th Form: Rengoku (ULTIMATE: blazing spiral dragon charge + purgatory ring)

export interface FlameFormRequirement {
  attr: AttributeKey;
  level: number;
}

export interface FlameBreathingForm {
  index: number; // 1..9
  pcKey: string; // '1'..'9'
  pcKeyCode: string; // 'Digit1'..'Digit9'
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
  requirements: FlameFormRequirement[];
  animationProfile: FlameAnimationProfile;
}

export const FLAME_BREATHING_FORMS: readonly FlameBreathingForm[] = [
  {
    index: 1,
    pcKey: '1',
    pcKeyCode: 'Digit1',
    kanji: '壱ノ型',
    name: 'Shiranui — Fogo Desconhecido',
    shortName: 'Fogo Desconhecido',
    description:
      'Arrancada flamejante horizontal em alta velocidade que envolve a lâmina em fogo carmesim para um corte único preciso.',
    breathCost: 14,
    cooldownSec: 3.3,
    durationSec: 0.48,
    damageMultiplier: 2.25,
    postureDamage: 40,
    hitCount: 1,
    rangeMeters: 6.2,
    dashDistance: 6.4,
    requirements: [], // Desbloqueada imediatamente ao aprender
    animationProfile: 'unknowing_fire_dash',
  },
  {
    index: 2,
    pcKey: '2',
    pcKeyCode: 'Digit2',
    kanji: '弐ノ型',
    name: 'Nobori En Ten — Sol Escaldante Ascendente',
    shortName: 'Sol Ascendente',
    description:
      'Corte arqueado de baixo para cima que ergue uma coluna solar flamejante capaz de lançar inimigos para o alto.',
    breathCost: 18,
    cooldownSec: 4.4,
    durationSec: 0.56,
    damageMultiplier: 2.55,
    postureDamage: 48,
    hitCount: 1,
    rangeMeters: 5.4,
    dashDistance: 2.8,
    requirements: [
      { attr: 'kenjutsu', level: 8 },
      { attr: 'strength', level: 8 },
    ],
    animationProfile: 'rising_scorching_sun',
  },
  {
    index: 3,
    pcKey: '3',
    pcKeyCode: 'Digit3',
    kanji: '参ノ型',
    name: 'Kien Banshō — Universo Flamejante',
    shortName: 'Universo Flamejante',
    description:
      'Salto curto seguido de corte descendente vertical colossal que esmaga a postura do oponente com uma parede de chamas.',
    breathCost: 22,
    cooldownSec: 5.4,
    durationSec: 0.62,
    damageMultiplier: 2.9,
    postureDamage: 62,
    hitCount: 1,
    rangeMeters: 5.8,
    dashDistance: 3.0,
    requirements: [
      { attr: 'kenjutsu', level: 12 },
      { attr: 'strength', level: 12 },
      { attr: 'breathing', level: 10 },
    ],
    animationProfile: 'blazing_universe',
  },
  {
    index: 4,
    pcKey: '4',
    pcKeyCode: 'Digit4',
    kanji: '肆ノ型',
    name: 'Sei En no Uneri — Ondulação da Chama Florescente',
    shortName: 'Chama Florescente',
    description:
      'Giro contínuo de 360° que cria um escudo espiralado de labaredas ao redor do usuário, queimando todos os alvos próximos.',
    breathCost: 24,
    cooldownSec: 6.0,
    durationSec: 0.68,
    damageMultiplier: 1.15,
    postureDamage: 26,
    hitCount: 3,
    rangeMeters: 5.6,
    dashDistance: 1.4,
    isAoe360: true,
    requirements: [
      { attr: 'kenjutsu', level: 16 },
      { attr: 'defense', level: 14 },
      { attr: 'breathing', level: 14 },
    ],
    animationProfile: 'blooming_flame_undulation',
  },
  {
    index: 5,
    pcKey: '5',
    pcKeyCode: 'Digit5',
    kanji: '伍ノ型',
    name: 'Enko — Tigre de Chamas',
    shortName: 'Tigre de Chamas',
    description:
      'Série feroz de golpes giratórios que conjura presas e garras de um Tigre de Fogo gigante rasgando tudo à frente.',
    breathCost: 28,
    cooldownSec: 7.2,
    durationSec: 0.72,
    damageMultiplier: 1.45,
    postureDamage: 32,
    hitCount: 3,
    rangeMeters: 7.2,
    dashDistance: 5.2,
    requirements: [
      { attr: 'kenjutsu', level: 21 },
      { attr: 'strength', level: 18 },
      { attr: 'speed', level: 16 },
    ],
    animationProfile: 'flame_tiger',
  },
  {
    index: 6,
    pcKey: '6',
    pcKeyCode: 'Digit6',
    kanji: '陸ノ型',
    name: 'Shōen no Mai — Dança das Brasas Ardentes',
    shortName: 'Dança das Brasas',
    description:
      'Cinco cortes fluidos em X e diagonais contínuas que deixam trilhas de brasas incandescentes cruzando o alvo.',
    breathCost: 30,
    cooldownSec: 7.8,
    durationSec: 0.78,
    damageMultiplier: 0.88,
    postureDamage: 18,
    hitCount: 5,
    rangeMeters: 5.8,
    dashDistance: 3.4,
    requirements: [
      { attr: 'kenjutsu', level: 25 },
      { attr: 'speed', level: 22 },
      { attr: 'stamina', level: 18 },
    ],
    animationProfile: 'dancing_ember_flurry',
  },
  {
    index: 7,
    pcKey: '7',
    pcKeyCode: 'Digit7',
    kanji: '漆ノ型',
    name: 'Kōen Reppa — Onda Rubra Cortante',
    shortName: 'Onda Rubra',
    description:
      'Arremessa dois crescentes de fogo escarlate à longa distância que avançam rasgando múltiplos Onis em linha.',
    breathCost: 34,
    cooldownSec: 8.8,
    durationSec: 0.64,
    damageMultiplier: 1.75,
    postureDamage: 36,
    hitCount: 2,
    rangeMeters: 11.2,
    dashDistance: 1.8,
    requirements: [
      { attr: 'kenjutsu', level: 29 },
      { attr: 'breathing', level: 24 },
      { attr: 'strength', level: 22 },
    ],
    animationProfile: 'crimson_flame_wave',
  },
  {
    index: 8,
    pcKey: '8',
    pcKeyCode: 'Digit8',
    kanji: '捌ノ型',
    name: 'Gōka no Tachi — Tempestade do Inferno',
    shortName: 'Tempestade Infernal',
    description:
      'Salto giratório em parafuso seguido de impacto brutal no chão que detona um ciclone circular de fogo dourado.',
    breathCost: 38,
    cooldownSec: 10.2,
    durationSec: 0.82,
    damageMultiplier: 1.48,
    postureDamage: 34,
    hitCount: 3,
    rangeMeters: 7.6,
    dashDistance: 4.5,
    isAoe360: true,
    requirements: [
      { attr: 'kenjutsu', level: 34 },
      { attr: 'strength', level: 28 },
      { attr: 'jump', level: 20 },
    ],
    animationProfile: 'hellfire_tempest',
  },
  {
    index: 9,
    pcKey: '9',
    pcKeyCode: 'Digit9',
    kanji: '玖ノ型',
    name: 'Rengoku — Purgatório',
    shortName: 'Rengoku (Ultimate)',
    description:
      'ULTIMATE CINEMATOGRÁFICA: Incendeie seu coração ao limite e avance em espiral com o Dragão do Purgatório dourado e carmesim. Invulnerável durante a execução.',
    breathCost: 48,
    cooldownSec: 14.5,
    durationSec: 1.65,
    damageMultiplier: 2.65,
    postureDamage: 56,
    hitCount: 4,
    rangeMeters: 9.8,
    dashDistance: 9.8,
    isAoe360: true,
    isUltimate: true,
    requirements: [
      { attr: 'kenjutsu', level: 40 },
      { attr: 'strength', level: 36 },
      { attr: 'speed', level: 34 },
      { attr: 'breathing', level: 30 },
    ],
    animationProfile: 'rengoku_purgatory',
  },
];

export function isFlameFormUnlocked(
  form: FlameBreathingForm,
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

export function formatFlameFormRequirements(
  form: FlameBreathingForm,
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

export function sanitizeFlameProgress(raw: unknown): FlameMasterProgress {
  if (!raw || typeof raw !== 'object') return { ...INITIAL_FLAME_PROGRESS };
  const r = raw as Partial<FlameMasterProgress>;
  const stageNum =
    typeof r.currentStage === 'number' && Number.isFinite(r.currentStage)
      ? Math.max(0, Math.min(6, Math.floor(r.currentStage)))
      : 0;
  return {
    paidAdmission: Boolean(r.paidAdmission) || stageNum >= 1,
    currentStage: stageNum as FlameTrialStage,
    distanceMeters: Math.max(0, Number(r.distanceMeters) || 0),
    agilityActions: Math.max(0, Math.floor(Number(r.agilityActions) || 0)),
    onisEliminated: Math.max(0, Math.floor(Number(r.onisEliminated) || 0)),
    breathFocusSeconds: Math.max(0, Number(r.breathFocusSeconds) || 0),
    dummyHits: Math.max(0, Math.floor(Number(r.dummyHits) || 0)),
  };
}
