import * as THREE from 'three';
import { batchStaticGroupByMaterial } from './meshBatcher';
import { createChochinLanternTexture } from './textures';

export const CLOTHING_STORE_WIDTH = 24.0;
export const CLOTHING_STORE_DEPTH = 16.0;
export const CLOTHING_STORE_HALF_W = CLOTHING_STORE_WIDTH * 0.5; // 12.0
export const CLOTHING_STORE_HALF_D = CLOTHING_STORE_DEPTH * 0.5; // 8.0
export const CLOTHING_STORE_FLOOR1_Y = 0.22;
export const CLOTHING_STORE_FLOOR2_Y = 4.02;

// Interior Grand Staircase bounds in store-local coordinates (East side, ascending South -> North)
const STAIR_MIN_X = 7.2;
const STAIR_MAX_X = 11.4;
const STAIR_BOTTOM_Z = 2.8; // y = 0.22
const STAIR_TOP_Z = -4.2; // y = 4.02

export interface StoreObbRegistration {
  cx: number;
  cz: number;
  hw: number;
  hd: number;
  rotY?: number;
  minY?: number;
  maxY?: number;
}

export interface ClothingStoreMaterials {
  ishigakiStoneMat: THREE.Material;
  darkWoodMat: THREE.Material;
  warmWoodMat: THREE.Material;
  yakisugiCharredMat: THREE.Material;
  plasterWallMat: THREE.Material;
  shojiPaperMat: THREE.Material;
  kawaraRoofMat: THREE.Material;
  tatamiMat: THREE.Material;
  shopBrassMat: THREE.Material;
  chochinWarmMat: THREE.Material;
  chochinRedMat: THREE.Material;
  forgedIronMat: THREE.Material;
}

export interface TailorDialogueTopic {
  id: string;
  title: string;
  floorBadge: string;
  speakerLine: string;
  highlightedPieces: string[];
}

export const TAILOR_NPC_NAME = 'Mestre Alfaiate Kiyoshi';
export const TAILOR_NPC_ROLE = 'Anfitrião da Casa das Sedas de Nishijin';

export const TAILOR_NPC_DIALOGUES: TailorDialogueTopic[] = [
  {
    id: 'boas_vindas',
    title: 'Sobre a Loja & Os Dois Andares',
    floorBadge: 'Visão Geral',
    speakerLine:
      '"Bem-vindo à Casa das Sedas de Nishijin! Aqui embaixo expomos dez trajes completos em cabides de cedro — dos uniformes escuros inspirados nos caçadores até kimonos tradicionais da serra. Subindo a escada de madeira à direita, no segundo andar, você encontrará nossa galeria com dez haoris tecidos à mão!"',
    highlightedPieces: [
      '1º Andar: 10 Roupas Completas em Cabides',
      '2º Andar: 10 Haoris Tradicionais Inspirados nos Pilares e Caçadores',
    ],
  },
  {
    id: 'uniformes_cacadores',
    title: 'Os Uniformes Escuros & Gakuran',
    floorBadge: '1º Andar · Roupas',
    speakerLine:
      '"Repare nos trajes da ala oeste: o Uniforme Gakuran Clássico, o da Água e o das Chamas são costurados com lã densa e botões de latão polido. Já o Traje do Relâmpago Dourado leva frisos âmbar nos punhos, enquanto a Vestimenta da Névoa Serena tem mangas propositalmente mais largas para ocultar o movimento dos braços!"',
    highlightedPieces: [
      'Uniforme Gakuran Clássico (Preto & Botões Dourados)',
      'Traje Gakuran da Água & Traje das Chamas',
      'Traje do Relâmpago Dourado & Vestimenta da Névoa Serena',
    ],
  },
  {
    id: 'kimonos_especiais',
    title: 'Kimono Asanoha, Som, Amor & Borboleta',
    floorBadge: '1º Andar · Roupas',
    speakerLine:
      '"Cada cliente se encanta com um detalhe diferente! O Kimono Rosa Asanoha traz o padrão geométrico de folha de cânhamo e obi quadriculado vermelho e branco — símbolo de proteção. Também temos o extravagante Traje do Som sem mangas com braçadeiras douradas, o Traje da Chama Floral com saia plissada e as serenas Vestes da Borboleta Curandeira."',
    highlightedPieces: [
      'Kimono Rosa Asanoha & Kimono de Carvoeiro da Montanha',
      'Traje do Som Extravagante & Traje da Chama Floral',
      'Vestes da Borboleta Curandeira',
    ],
  },
  {
    id: 'haoris_iconicos',
    title: 'Haori Xadrez, Duas Metades & Trovão',
    floorBadge: '2º Andar · Haoris',
    speakerLine:
      '"Lá em cima, nos primeiros cabides da parede norte, estão três obras que todos param para admirar: o Haori Xadrez Esmeralda em quadriculado verde e preto, o raro Haori Duas Metades que une seda bordô lisa a um mosaico geométrico dourado e verde, e o vibrante Haori Triângulos do Trovão tingido do amarelo-sol ao laranja!"',
    highlightedPieces: [
      'Haori Xadrez Esmeralda (Ichimatsu)',
      'Haori Duas Metades (Bordô & Mosaico Kikko)',
      'Haori Triângulos do Trovão (Uroko)',
    ],
  },
  {
    id: 'haoris_pilares',
    title: 'Chamas, Borboleta, Serpente, Vento & Pedra',
    floorBadge: '2º Andar · Haoris',
    speakerLine:
      '"Na ala principal do andar superior penduramos os haoris mais marcantes da coleção: as Labaredas Escarlates bordadas sobre seda branca, as Asas de Borboleta em degradê verde-água e coral, as Listras da Serpente em preto e marfim, o Vento Alvo com caligrafia nas costas, a Oração da Pedra em verde-oliva, além dos nossos haoris de Nuvens Douradas e Glicínia!"',
    highlightedPieces: [
      'Haori Labaredas Escarlates & Haori Asas de Borboleta',
      'Haori Listras da Serpente & Haori Vento Alvo',
      'Haori Oração da Pedra, Nuvens Carmesim & Glicínia',
    ],
  },
];

type OutfitPatternKind =
  | 'gakuran_classic'
  | 'gakuran_water'
  | 'gakuran_flame'
  | 'charcoal_villager'
  | 'pink_asanoha'
  | 'thunder_trim'
  | 'mist_loose'
  | 'sound_sleeveless'
  | 'love_floral'
  | 'butterfly_medic'
  | 'flame_pillar_kimono';

export interface DisplayOutfitSpec {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  priceCoins: number;
  pattern: OutfitPatternKind;
  topBase: string;
  topAccent: string;
  obiColor: string;
  obiStripe: string;
  lowerColor: string;
  sleeveColor: string;
  buttonColor: string;
  isSkirt?: boolean;
  sleeveless?: boolean;
  wideSleeves?: boolean;
  localX: number;
  localZ: number;
  rotY: number;
}

type HaoriPatternKind =
  | 'ichimatsu_green'
  | 'split_bicolor'
  | 'thunder_triangles'
  | 'flame_hem'
  | 'butterfly_wings'
  | 'serpent_stripes'
  | 'white_wind_kanji'
  | 'stone_prayer_olive'
  | 'crimson_clouds'
  | 'wisteria_cascade';

export interface DisplayHaoriSpec {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  priceCoins: number;
  primaryHex: string;
  secondaryHex: string;
  pattern: HaoriPatternKind;
  cordColor: string;
  liningColor: string;
  localX: number;
  localZ: number;
  rotY: number;
}

export interface StoreGarmentCatalogItem {
  id: string;
  kind: 'outfit' | 'haori';
  floor: 1 | 2;
  name: string;
  subtitle: string;
  description: string;
  priceCoins: number;
  primaryHex: string;
  secondaryHex: string;
  localX: number;
  localZ: number;
  rotY: number;
}

export const CLOTHING_STORE_OUTFITS: DisplayOutfitSpec[] = [
  // West Wall Row (4 outfits facing East +X)
  {
    id: 'outfit_01_gakuran_classic',
    name: 'Uniforme Gakuran Clássico',
    subtitle: 'Preto & Botões Dourados',
    description:
      'Uniforme de lã densa em preto carvão com gola alta, cinto branco e cinco botões de latão polido.',
    priceCoins: 240,
    pattern: 'gakuran_classic',
    topBase: '#16171d',
    topAccent: '#22242e',
    obiColor: '#f8fafc',
    obiStripe: '#e2e8f0',
    lowerColor: '#13141a',
    sleeveColor: '#16171d',
    buttonColor: '#f2c94c',
    localX: -9.8,
    localZ: -4.8,
    rotY: Math.PI * 0.5,
  },
  {
    id: 'outfit_02_gakuran_water',
    name: 'Traje Gakuran da Água',
    subtitle: 'Azul-Marinho & Prata',
    description:
      'Túnica escura tingida em azul-marinho profundo com barra cerúlea e botões prateados inspirados nas correntes.',
    priceCoins: 260,
    pattern: 'gakuran_water',
    topBase: '#132743',
    topAccent: '#1d4e89',
    obiColor: '#f8fafc',
    obiStripe: '#38bdf8',
    lowerColor: '#0f1f36',
    sleeveColor: '#132743',
    buttonColor: '#e2e8f0',
    localX: -9.8,
    localZ: -1.6,
    rotY: Math.PI * 0.5,
  },
  {
    id: 'outfit_03_gakuran_flame',
    name: 'Traje Gakuran das Chamas',
    subtitle: 'Carvão & Forro Carmesim',
    description:
      'Traje reforçado em tom carvão-rubro com acabamento escarlate na barra e botões dourados incandescentes.',
    priceCoins: 280,
    pattern: 'gakuran_flame',
    topBase: '#231718',
    topAccent: '#b91c1c',
    obiColor: '#fef2f2',
    obiStripe: '#dc2626',
    lowerColor: '#1c1213',
    sleeveColor: '#231718',
    buttonColor: '#f59e0b',
    localX: -9.8,
    localZ: 1.6,
    rotY: Math.PI * 0.5,
  },
  {
    id: 'outfit_04_charcoal_villager',
    name: 'Kimono de Carvoeiro',
    subtitle: 'Cinza Serra & Obi Xadrez',
    description:
      'Kimono resistente de cânhamo trançado das montanhas, costurado para longas caminhadas nas trilhas de neve.',
    priceCoins: 150,
    pattern: 'charcoal_villager',
    topBase: '#3f3b37',
    topAccent: '#57534e',
    obiColor: '#1c1917',
    obiStripe: '#78716c',
    lowerColor: '#292524',
    sleeveColor: '#44403c',
    buttonColor: '#a8a29e',
    localX: -9.8,
    localZ: 4.8,
    rotY: Math.PI * 0.5,
  },
  // Left-Center Display Row (2 outfits facing East +X)
  {
    id: 'outfit_05_pink_asanoha',
    name: 'Kimono Rosa Asanoha',
    subtitle: 'Folha de Cânhamo & Obi',
    description:
      'Kimono de seda rosada com estampa geométrica Asanoha de proteção e faixa obi quadriculada em vermelho e branco.',
    priceCoins: 290,
    pattern: 'pink_asanoha',
    topBase: '#f4a4b8',
    topAccent: '#d96b86',
    obiColor: '#dc2626',
    obiStripe: '#ffffff',
    lowerColor: '#f4a4b8',
    sleeveColor: '#f4a4b8',
    buttonColor: '#16a34a',
    isSkirt: true,
    wideSleeves: true,
    localX: -5.0,
    localZ: -0.6,
    rotY: Math.PI * 0.5,
  },
  {
    id: 'outfit_06_thunder_trim',
    name: 'Traje Relâmpago Dourado',
    subtitle: 'Preto & Frisos Âmbar',
    description:
      'Uniforme leve com frisos dourados e triângulos luminosos na bainha, talhado para movimentos fulminantes.',
    priceCoins: 300,
    pattern: 'thunder_trim',
    topBase: '#201e1a',
    topAccent: '#eab308',
    obiColor: '#fef9c3',
    obiStripe: '#ca8a04',
    lowerColor: '#1a1815',
    sleeveColor: '#201e1a',
    buttonColor: '#facc15',
    localX: -5.0,
    localZ: 2.8,
    rotY: Math.PI * 0.5,
  },
  // Right-Center Display Row (2 outfits facing West -X)
  {
    id: 'outfit_07_mist_loose',
    name: 'Vestimenta da Névoa',
    subtitle: 'Mangas Largas Ardósia',
    description:
      'Traje folgado em ardósia com degradê turquesa e mangas amplas que ocultam o ângulo exato dos golpes.',
    priceCoins: 310,
    pattern: 'mist_loose',
    topBase: '#1e2f3d',
    topAccent: '#5eead4',
    obiColor: '#cbd5e1',
    obiStripe: '#64748b',
    lowerColor: '#162430',
    sleeveColor: '#1e2f3d',
    buttonColor: '#99f6e4',
    wideSleeves: true,
    localX: 3.4,
    localZ: -0.6,
    rotY: -Math.PI * 0.5,
  },
  {
    id: 'outfit_08_sound_sleeveless',
    name: 'Traje do Som Extravagante',
    subtitle: 'Sem Mangas & Dourado',
    description:
      'Túnica índigo sem mangas adornada com faixas douradas e botões reluzentes — presença vistosa e ágil em combate.',
    priceCoins: 340,
    pattern: 'sound_sleeveless',
    topBase: '#1e2238',
    topAccent: '#c5a059',
    obiColor: '#f8fafc',
    obiStripe: '#c5a059',
    lowerColor: '#181b2e',
    sleeveColor: '#1e2238',
    buttonColor: '#fbbf24',
    sleeveless: true,
    localX: 3.4,
    localZ: 2.8,
    rotY: -Math.PI * 0.5,
  },
  // Front Gallery Showcases (2 outfits facing North -Z)
  {
    id: 'outfit_09_love_floral',
    name: 'Traje da Chama Floral',
    subtitle: 'Saia Plissada & Sakura',
    description:
      'Uniforme escuro com detalhes em rosa-sakura e faixa branca com friso verde-broto, unindo elegância e flexibilidade.',
    priceCoins: 320,
    pattern: 'love_floral',
    topBase: '#2b1824',
    topAccent: '#f472b6',
    obiColor: '#f8fafc',
    obiStripe: '#4ade80',
    lowerColor: '#251520',
    sleeveColor: '#2b1824',
    buttonColor: '#f9a8d4',
    isSkirt: true,
    localX: -6.2,
    localZ: 6.0,
    rotY: Math.PI,
  },
  {
    id: 'outfit_10_butterfly_medic',
    name: 'Vestes da Borboleta',
    subtitle: 'Kimono Marfim & Lavanda',
    description:
      'Vestes alvas da Mansão das Borboletas com degradê lavanda na bainha e delicados bordados de asas.',
    priceCoins: 270,
    pattern: 'butterfly_medic',
    topBase: '#f8fafc',
    topAccent: '#a78bfa',
    obiColor: '#c084fc',
    obiStripe: '#7c3aed',
    lowerColor: '#f1f5f9',
    sleeveColor: '#f8fafc',
    buttonColor: '#a855f7',
    isSkirt: true,
    wideSleeves: true,
    localX: 4.8,
    localZ: 6.0,
    rotY: Math.PI,
  },
];

export const CLOTHING_STORE_HAORIS: DisplayHaoriSpec[] = [
  // North Back Wall (4 iconic Haoris facing South +Z)
  {
    id: 'haori_01_ichimatsu',
    name: 'Haori Xadrez Esmeralda',
    subtitle: 'Quadriculado Verde & Preto',
    description:
      'Clássico haori em xadrez Ichimatsu verde-esmeralda e preto, símbolo tradicional de prosperidade e perseverança.',
    priceCoins: 320,
    primaryHex: '#10b981',
    secondaryHex: '#111827',
    pattern: 'ichimatsu_green',
    cordColor: '#10b981',
    liningColor: '#111827',
    localX: -8.6,
    localZ: -6.0,
    rotY: 0,
  },
  {
    id: 'haori_02_split_bicolor',
    name: 'Haori Duas Metades',
    subtitle: 'Bordô & Mosaico Kikko',
    description:
      'Peça rara dividida ao meio: seda bordô lisa de um lado e mosaico geométrico Kikko em verde, ouro e laranja do outro.',
    priceCoins: 420,
    primaryHex: '#7f1d2d',
    secondaryHex: '#eab308',
    pattern: 'split_bicolor',
    cordColor: '#b91c1c',
    liningColor: '#450a0a',
    localX: -4.8,
    localZ: -6.0,
    rotY: 0,
  },
  {
    id: 'haori_03_thunder',
    name: 'Haori Triângulos Trovão',
    subtitle: 'Dourado-Laranja Uroko',
    description:
      'Haori vibrante em degradê amarelo-sol para âmbar coberto por triângulos brancos Uroko, reluzindo ao vento.',
    priceCoins: 350,
    primaryHex: '#facc15',
    secondaryHex: '#ea580c',
    pattern: 'thunder_triangles',
    cordColor: '#f59e0b',
    liningColor: '#fef3c7',
    localX: -1.0,
    localZ: -6.0,
    rotY: 0,
  },
  {
    id: 'haori_04_flame',
    name: 'Haori Labaredas Escarlates',
    subtitle: 'Branco & Chamas Vivas',
    description:
      'Seda branca impecável com labaredas douradas e carmesins subindo pela bainha como fogo ardente.',
    priceCoins: 450,
    primaryHex: '#fafaf9',
    secondaryHex: '#dc2626',
    pattern: 'flame_hem',
    cordColor: '#ef4444',
    liningColor: '#fee2e2',
    localX: 2.8,
    localZ: -6.0,
    rotY: 0,
  },
  // West Wall (2 Haoris facing East +X)
  {
    id: 'haori_05_butterfly',
    name: 'Haori Asas de Borboleta',
    subtitle: 'Pérola, Turquesa & Coral',
    description:
      'Tecido translúcido perolado que se transforma em asas de borboleta turquesa e coral com nervuras escuras.',
    priceCoins: 440,
    primaryHex: '#2dd4bf',
    secondaryHex: '#fb7185',
    pattern: 'butterfly_wings',
    cordColor: '#14b8a6',
    liningColor: '#f8fafc',
    localX: -10.0,
    localZ: -1.6,
    rotY: Math.PI * 0.5,
  },
  {
    id: 'haori_06_serpent',
    name: 'Haori Listras da Serpente',
    subtitle: 'Ônix & Marfim Vertical',
    description:
      'Listras verticais marcantes em preto ônix e marfim, conferindo postura enigmática e elegante ao portador.',
    priceCoins: 360,
    primaryHex: '#111827',
    secondaryHex: '#f8fafc',
    pattern: 'serpent_stripes',
    cordColor: '#334155',
    liningColor: '#e2e8f0',
    localX: -10.0,
    localZ: 2.4,
    rotY: Math.PI * 0.5,
  },
  // Center Gallery Island (2 Haoris facing South +Z)
  {
    id: 'haori_07_white_wind',
    name: 'Haori Vento Alvo',
    subtitle: 'Branco Puro & Caligrafia',
    description:
      'Haori branco cortado para alta velocidade com caligrafia sumi-e feroz estampada no painel das costas.',
    priceCoins: 390,
    primaryHex: '#f8fafc',
    secondaryHex: '#111827',
    pattern: 'white_wind_kanji',
    cordColor: '#64748b',
    liningColor: '#e2e8f0',
    localX: -4.4,
    localZ: 0.4,
    rotY: 0,
  },
  {
    id: 'haori_08_stone_prayer',
    name: 'Haori Oração da Pedra',
    subtitle: 'Verde-Oliva & Escrituras',
    description:
      'Manto solene em verde-oliva com escrituras sagradas verticais bordadas em fio branco sobre o dorso.',
    priceCoins: 410,
    primaryHex: '#4d6b2a',
    secondaryHex: '#f8fafc',
    pattern: 'stone_prayer_olive',
    cordColor: '#b91c1c',
    liningColor: '#365314',
    localX: 1.0,
    localZ: 0.4,
    rotY: 0,
  },
  // South Front Wall (2 Haoris facing North -Z)
  {
    id: 'haori_09_crimson_clouds',
    name: 'Haori Nuvens Carmesim',
    subtitle: 'Índigo & Nuvens Douradas',
    description:
      'Seda índigo da meia-noite decorada com nuvens tradicionais japonesas em carmesim e contorno dourado.',
    priceCoins: 380,
    primaryHex: '#172038',
    secondaryHex: '#dc2626',
    pattern: 'crimson_clouds',
    cordColor: '#d97706',
    liningColor: '#1e1b4b',
    localX: -6.2,
    localZ: 6.0,
    rotY: Math.PI,
  },
  {
    id: 'haori_10_wisteria',
    name: 'Haori Glicínia Crepúsculo',
    subtitle: 'Roxo Suave & Flores Fuji',
    description:
      'Haori tecido em lilás crepuscular com cascatas de flores de glicínia descendo dos ombros, símbolo de abrigo contra Onis.',
    priceCoins: 460,
    primaryHex: '#5b2d8e',
    secondaryHex: '#e9d5ff',
    pattern: 'wisteria_cascade',
    cordColor: '#a855f7',
    liningColor: '#3b0764',
    localX: -1.4,
    localZ: 6.0,
    rotY: Math.PI,
  },
];

export const STORE_GARMENT_CATALOG: StoreGarmentCatalogItem[] = [
  ...CLOTHING_STORE_OUTFITS.map((o) => ({
    id: o.id,
    kind: 'outfit' as const,
    floor: 1 as const,
    name: o.name,
    subtitle: o.subtitle,
    description: o.description,
    priceCoins: o.priceCoins,
    primaryHex: o.topBase,
    secondaryHex: o.obiColor,
    localX: o.localX,
    localZ: o.localZ,
    rotY: o.rotY,
  })),
  ...CLOTHING_STORE_HAORIS.map((h) => ({
    id: h.id,
    kind: 'haori' as const,
    floor: 2 as const,
    name: h.name,
    subtitle: h.subtitle,
    description: h.description,
    priceCoins: h.priceCoins,
    primaryHex: h.primaryHex,
    secondaryHex: h.secondaryHex,
    localX: h.localX,
    localZ: h.localZ,
    rotY: h.rotY,
  })),
];

const STORE_GARMENT_BY_ID = new Map<string, StoreGarmentCatalogItem>(
  STORE_GARMENT_CATALOG.map((item) => [item.id, item])
);

export const RUIN_SPECIAL_OUTFITS: DisplayOutfitSpec[] = [
  {
    id: 'outfit_flames_ruin',
    name: 'Roupa das Chamas (Pilar Ígneo)',
    subtitle: 'Relíquia da Ruína Raiko · Sem Aura',
    description:
      'Traje cerimonial escarlate e dourado forjado em seda resistente ao calor infernal. Concede bônus de vida, defesa, força e regeneração — visual icônico sem aura.',
    priceCoins: 0,
    pattern: 'flame_pillar_kimono',
    topBase: '#1b1113',
    topAccent: '#dc2626',
    obiColor: '#b91c1c',
    obiStripe: '#fbbf24',
    lowerColor: '#181012',
    sleeveColor: '#991b1b',
    buttonColor: '#fbbf24',
    isSkirt: true,
    wideSleeves: true,
    localX: 0,
    localZ: 0,
    rotY: 0,
  },
  {
    id: 'outfit_kisatsutai_hunter',
    name: 'Roupa de Caçador (Uniforme Kisatsutai)',
    subtitle: 'Corpo de Caçadores de Onis · Seleção Final',
    description:
      'Uniforme oficial preto do Corpo de Caçadores de Onis: túnica Gakuran de gola alta com debrum branco, 5 botões dourados, kanji "滅" nas costas, cinto branco com fivela, hakama pregueada e faixas Kyahan brancas (+10 Dano, +8% Velocidade, +9% Crítico).',
    priceCoins: 0,
    pattern: 'gakuran_classic',
    topBase: '#16171d',
    topAccent: '#22242e',
    obiColor: '#f8fafc',
    obiStripe: '#e2e8f0',
    lowerColor: '#13141a',
    sleeveColor: '#16171d',
    buttonColor: '#f2c94c',
    localX: 0,
    localZ: 0,
    rotY: 0,
  },
];

export function findDisplayOutfitSpec(id: string | null | undefined): DisplayOutfitSpec | null {
  if (!id) return null;
  return (
    CLOTHING_STORE_OUTFITS.find((o) => o.id === id) ||
    RUIN_SPECIAL_OUTFITS.find((o) => o.id === id) ||
    null
  );
}

export function getStoreGarmentById(id: string | null | undefined): StoreGarmentCatalogItem | null {
  if (!id) return null;
  return STORE_GARMENT_BY_ID.get(id) || null;
}

export function findNearestClothingRack(
  playerX: number,
  playerY: number,
  playerZ: number,
  storeX: number,
  storeZ: number,
  maxDist = 2.25
): StoreGarmentCatalogItem | null {
  if (!isInsideClothingStoreBounds(playerX, playerZ, storeX, storeZ)) {
    return null;
  }
  const targetFloor: 1 | 2 = playerY >= 2.6 ? 2 : 1;
  let best: StoreGarmentCatalogItem | null = null;
  let bestDist = maxDist;

  for (let i = 0; i < STORE_GARMENT_CATALOG.length; i++) {
    const item = STORE_GARMENT_CATALOG[i];
    if (item.floor !== targetFloor) continue;
    const rx = storeX + item.localX;
    const rz = storeZ + item.localZ;
    const d = Math.hypot(playerX - rx, playerZ - rz);
    if (d < bestDist) {
      bestDist = d;
      best = item;
    }
  }
  return best;
}

export function isInsideClothingStoreBounds(
  x: number,
  z: number,
  storeX: number,
  storeZ: number
): boolean {
  const lx = x - storeX;
  const lz = z - storeZ;
  return Math.abs(lx) <= CLOTHING_STORE_HALF_W - 0.15 && Math.abs(lz) <= CLOTHING_STORE_HALF_D - 0.15;
}

export function getClothingStoreSurfaceHeight(
  x: number,
  z: number,
  currentY: number,
  storeX: number,
  storeZ: number
): number | null {
  const lx = x - storeX;
  const lz = z - storeZ;

  // Front stone entry steps (South facade at lz = +8.0 .. +9.3)
  if (Math.abs(lx) <= 3.1 && lz > CLOTHING_STORE_HALF_D && lz <= CLOTHING_STORE_HALF_D + 1.25) {
    const t = 1 - (lz - CLOTHING_STORE_HALF_D) / 1.25;
    return 0.04 + Math.max(0, Math.min(1, t)) * (CLOTHING_STORE_FLOOR1_Y - 0.04);
  }

  // Outer perimeter wooden veranda (Engawa)
  if (
    Math.abs(lx) <= CLOTHING_STORE_HALF_W + 0.55 &&
    Math.abs(lz) <= CLOTHING_STORE_HALF_D + 0.55 &&
    (Math.abs(lx) > CLOTHING_STORE_HALF_W - 0.1 || Math.abs(lz) > CLOTHING_STORE_HALF_D - 0.1)
  ) {
    return 0.16;
  }

  // Inside the 2-story building footprint
  if (Math.abs(lx) <= CLOTHING_STORE_HALF_W && Math.abs(lz) <= CLOTHING_STORE_HALF_D) {
    // Interior Grand Staircase (enclosed underneath so there is zero height ambiguity)
    if (lx >= STAIR_MIN_X && lx <= STAIR_MAX_X && lz >= STAIR_TOP_Z && lz <= STAIR_BOTTOM_Z) {
      const t = Math.max(
        0,
        Math.min(1, (STAIR_BOTTOM_Z - lz) / (STAIR_BOTTOM_Z - STAIR_TOP_Z))
      );
      return CLOTHING_STORE_FLOOR1_Y + t * (CLOTHING_STORE_FLOOR2_Y - CLOTHING_STORE_FLOOR1_Y);
    }

    // 2nd Floor gallery slab (when player is above y = 2.85m)
    if (currentY >= 2.85) {
      return CLOTHING_STORE_FLOOR2_Y;
    }

    // 1st Floor hardwood & tatami showroom
    return CLOTHING_STORE_FLOOR1_Y;
  }

  return null;
}

function makeCanvasTexture(
  w: number,
  h: number,
  aniso: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    draw(ctx, w, h);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = Math.min(4, aniso || 2);
  tex.needsUpdate = true;
  return tex;
}

function drawClothWeaveOverlay(ctx: CanvasRenderingContext2D, w: number, h: number, isSilk: boolean) {
  // Fine Taisho silk / gabardine diagonal twill weave + cel-shaded anime drapery folds
  ctx.save();
  ctx.strokeStyle = isSilk ? 'rgba(255,255,255,0.036)' : 'rgba(255,255,255,0.03)';
  ctx.lineWidth = 0.7;
  for (let i = -h; i < w + h; i += 4) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + h * 0.38, h);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.045)';
  ctx.lineWidth = 0.75;
  for (let y = 0; y < h; y += 5) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  // Soft vertical anime cloth fold shadows & sheen highlights
  const foldPositions = [30, 82, 134, 186, 228];
  for (let f = 0; f < foldPositions.length; f++) {
    const fx = foldPositions[f];
    const fg = ctx.createLinearGradient(fx - 22, 0, fx + 22, 0);
    fg.addColorStop(0, 'rgba(0,0,0,0)');
    fg.addColorStop(0.38, 'rgba(0,0,0,0.11)');
    fg.addColorStop(0.54, 'rgba(255,255,255,0.055)');
    fg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fg;
    ctx.fillRect(fx - 22, 0, 44, h);
  }
  // Subtle top shoulder sheen & bottom grounding occlusion
  const vertShade = ctx.createLinearGradient(0, 0, 0, h);
  vertShade.addColorStop(0, 'rgba(255,255,255,0.055)');
  vertShade.addColorStop(0.35, 'rgba(255,255,255,0)');
  vertShade.addColorStop(0.84, 'rgba(0,0,0,0.03)');
  vertShade.addColorStop(1, 'rgba(0,0,0,0.16)');
  ctx.fillStyle = vertShade;
  ctx.fillRect(0, 0, w, h);

  // Crisp stitched hem seam near bottom edge
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 0.9;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(0, h - 6);
  ctx.lineTo(w, h - 6);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawAnimeFlameTonguesBand(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  baseHeightRatio: number
) {
  // Iconic Ufotable Demon Slayer Flame Hashira layered flame licks with sumi-e ink outline
  const peaks: Array<{ cx: number; hw: number; tipY: number; sway: number }> = [
    { cx: 14, hw: 26, tipY: h * (baseHeightRatio - 0.05), sway: 6 },
    { cx: 52, hw: 30, tipY: h * (baseHeightRatio - 0.14), sway: -7 },
    { cx: 92, hw: 28, tipY: h * (baseHeightRatio - 0.03), sway: 8 },
    { cx: 132, hw: 33, tipY: h * (baseHeightRatio - 0.17), sway: -6 },
    { cx: 174, hw: 28, tipY: h * (baseHeightRatio - 0.07), sway: 9 },
    { cx: 214, hw: 32, tipY: h * (baseHeightRatio - 0.15), sway: -8 },
    { cx: 248, hw: 26, tipY: h * (baseHeightRatio - 0.04), sway: 5 },
  ];

  const traceFlame = (cx: number, hw: number, tipY: number, sway: number, scaleW: number, liftY: number) => {
    const bw = hw * scaleW;
    const ty = tipY + liftY;
    const midY = (h + ty) * 0.52;
    ctx.beginPath();
    ctx.moveTo(cx - bw, h + 2);
    ctx.bezierCurveTo(
      cx - bw * 0.95,
      h - (h - ty) * 0.34,
      cx - bw * 0.35 + sway,
      midY,
      cx + sway * 0.45,
      ty
    );
    ctx.bezierCurveTo(
      cx + bw * 0.25 + sway * 0.5,
      midY - 6,
      cx + bw * 0.95,
      h - (h - ty) * 0.32,
      cx + bw,
      h + 2
    );
    ctx.closePath();
  };

  // Layer 1: Bold sumi-e ink outline & luminous golden-yellow outer rim
  peaks.forEach((p) => {
    traceFlame(p.cx, p.hw, p.tipY, p.sway, 1.08, -3);
    ctx.fillStyle = '#181312';
    ctx.fill();

    const goldGrad = ctx.createLinearGradient(p.cx, p.tipY, p.cx, h);
    goldGrad.addColorStop(0, '#fef08a');
    goldGrad.addColorStop(0.35, '#facc15');
    goldGrad.addColorStop(0.72, '#f97316');
    goldGrad.addColorStop(1, '#ea580c');
    traceFlame(p.cx, p.hw, p.tipY, p.sway, 0.94, 1);
    ctx.fillStyle = goldGrad;
    ctx.fill();
  });

  // Layer 2: Blazing scarlet-crimson inner flame tongues with crisp dark ink contour
  peaks.forEach((p, idx) => {
    const innerShift = idx % 2 === 0 ? 4 : -4;
    traceFlame(p.cx + innerShift, p.hw, p.tipY, p.sway * 0.8, 0.72, 26);
    ctx.fillStyle = '#1f1212';
    ctx.fill();

    const redGrad = ctx.createLinearGradient(p.cx, p.tipY + 26, p.cx, h);
    redGrad.addColorStop(0, '#f97316');
    redGrad.addColorStop(0.36, '#ef4444');
    redGrad.addColorStop(0.75, '#dc2626');
    redGrad.addColorStop(1, '#991b1b');
    traceFlame(p.cx + innerShift, p.hw, p.tipY, p.sway * 0.8, 0.62, 30);
    ctx.fillStyle = redGrad;
    ctx.fill();
  });

  // Layer 3: Deep ember base band + floating outlined anime flame sparks above tips
  const baseGrad = ctx.createLinearGradient(0, h - 28, 0, h);
  baseGrad.addColorStop(0, 'rgba(185,28,28,0)');
  baseGrad.addColorStop(0.65, '#b91c1c');
  baseGrad.addColorStop(1, '#7f1d1d');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, h - 28, w, 28);

  peaks.forEach((p, idx) => {
    const sx = p.cx + p.sway * 0.7 + (idx % 2 === 0 ? -9 : 9);
    const sy = p.tipY - 12 - (idx % 3) * 5;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(p.sway * 0.03);
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.quadraticCurveTo(5, 0, 0, 7);
    ctx.quadraticCurveTo(-5, 0, 0, -8);
    ctx.closePath();
    ctx.fillStyle = idx % 2 === 0 ? '#facc15' : '#fb923c';
    ctx.fill();
    ctx.strokeStyle = '#181312';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  });
}

function drawKikkoMosaicRegion(
  ctx: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  width: number,
  height: number
) {
  // Authentic Japanese Kikko geometric tortoiseshell pattern (Giyu Tomioka Haori right side)
  ctx.save();
  ctx.beginPath();
  ctx.rect(startX, startY, width, height);
  ctx.clip();

  ctx.fillStyle = '#eab308';
  ctx.fillRect(startX, startY, width, height);

  const r = 18;
  const dx = r * Math.sqrt(3);
  const dy = r * 1.5;
  const cols = Math.ceil(width / dx) + 2;
  const rows = Math.ceil(height / dy) + 2;

  for (let row = -1; row <= rows; row++) {
    for (let col = -1; col <= cols; col++) {
      const cx = startX + col * dx + (row % 2 !== 0 ? dx * 0.5 : 0);
      const cy = startY + row * dy;
      const cellIdx = (row * 3 + col * 5 + 99) % 3;
      const mainFill =
        cellIdx === 0 ? '#15803d' : cellIdx === 1 ? '#ea580c' : '#d97706';
      const innerFill =
        cellIdx === 0 ? '#166534' : cellIdx === 1 ? '#c2410c' : '#eab308';

      // Outer hexagon
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const ang = (Math.PI / 3) * k - Math.PI / 6;
        const px = cx + Math.cos(ang) * (r - 0.8);
        const py = cy + Math.sin(ang) * (r - 0.8);
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = mainFill;
      ctx.fill();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.9;
      ctx.stroke();

      // Inner triangular geometric facets (Bishamon / Kikko mosaic crispness)
      for (let k = 0; k < 6; k++) {
        const a1 = (Math.PI / 3) * k - Math.PI / 6;
        const a2 = (Math.PI / 3) * (k + 1) - Math.PI / 6;
        if (k % 2 === 0) {
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(a1) * (r * 0.72), cy + Math.sin(a1) * (r * 0.72));
          ctx.lineTo(cx + Math.cos(a2) * (r * 0.72), cy + Math.sin(a2) * (r * 0.72));
          ctx.closePath();
          ctx.fillStyle = innerFill;
          ctx.fill();
        }
      }

      // Inner dark outline diamond & center gold dot
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const ang = (Math.PI / 3) * k - Math.PI / 6;
        const px = cx + Math.cos(ang) * (r * 0.56);
        const py = cy + Math.sin(ang) * (r * 0.56);
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 1.25;
      ctx.stroke();

      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(cx, cy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawAnimeButterflyMotif(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  rot: number,
  wingColorA: string,
  wingColorB: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.scale(scale, scale);

  [-1, 1].forEach((side) => {
    // Upper forewing
    ctx.beginPath();
    ctx.moveTo(0, -1);
    ctx.bezierCurveTo(side * 6, -15, side * 19, -13, side * 16, -2);
    ctx.bezierCurveTo(side * 14, 3, side * 5, 2, 0, 1);
    ctx.closePath();
    const g1 = ctx.createLinearGradient(0, -10, side * 16, 0);
    g1.addColorStop(0, wingColorA);
    g1.addColorStop(1, wingColorB);
    ctx.fillStyle = g1;
    ctx.fill();
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Lower hindwing
    ctx.beginPath();
    ctx.moveTo(0, 1);
    ctx.bezierCurveTo(side * 10, 2, side * 14, 12, side * 7, 13);
    ctx.bezierCurveTo(side * 3, 13, side * 1, 7, 0, 4);
    ctx.closePath();
    ctx.fillStyle = wingColorB;
    ctx.fill();
    ctx.stroke();

    // Delicate wing spots
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(side * 11, -5, 1.5, 0, Math.PI * 2);
    ctx.arc(side * 7, 8, 1.2, 0, Math.PI * 2);
    ctx.fill();
  });

  // Body & antennae
  ctx.fillStyle = '#18181b';
  ctx.beginPath();
  ctx.ellipse(0, 1, 1.6, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(0, -5);
  ctx.quadraticCurveTo(-3, -11, -5, -13);
  ctx.moveTo(0, -5);
  ctx.quadraticCurveTo(3, -11, 5, -13);
  ctx.stroke();
  ctx.restore();
}

export function createOutfitFabricTexture(
  spec: DisplayOutfitSpec,
  aniso: number,
  options?: { omitFlatButtons?: boolean }
): THREE.CanvasTexture {
  const omitFlatButtons = Boolean(options?.omitFlatButtons);
  return makeCanvasTexture(512, 512, aniso, (ctx) => {
    ctx.save();
    ctx.scale(2, 2);
    const w = 256;
    const h = 256;

    ctx.fillStyle = spec.topBase;
    ctx.fillRect(0, 0, w, h);

    // Rich directional cloth sheen
    const sheen = ctx.createLinearGradient(0, 0, 0, h);
    sheen.addColorStop(0, 'rgba(255,255,255,0.05)');
    sheen.addColorStop(0.5, 'rgba(0,0,0,0.0)');
    sheen.addColorStop(1, 'rgba(0,0,0,0.14)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, w, h);

    if (spec.pattern === 'pink_asanoha') {
      // Authentic Japanese Asanoha (6-pointed hemp-leaf star lattice, Nezuko kimono)
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#f7b3c4');
      grad.addColorStop(0.55, '#f49cb2');
      grad.addColorStop(1, '#e8829d');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      const r = 22;
      const dx = r * Math.sqrt(3);
      const dy = r * 1.5;
      for (let row = -1; row <= Math.ceil(h / dy) + 1; row++) {
        for (let col = -1; col <= Math.ceil(w / dx) + 1; col++) {
          const cx = col * dx + (row % 2 !== 0 ? dx * 0.5 : 0);
          const cy = row * dy;
          for (let k = 0; k < 6; k++) {
            const a1 = (k * Math.PI) / 3 - Math.PI / 6;
            const a2 = ((k + 1) * Math.PI) / 3 - Math.PI / 6;
            const aMid = (a1 + a2) * 0.5;
            const x1 = cx + Math.cos(a1) * r;
            const y1 = cy + Math.sin(a1) * r;
            const x2 = cx + Math.cos(a2) * r;
            const y2 = cy + Math.sin(a2) * r;
            const xm = cx + Math.cos(aMid) * (r * 0.58);
            const ym = cy + Math.sin(aMid) * (r * 0.58);

            // Light & shadow alternating kite facets
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(x1, y1);
            ctx.lineTo(xm, ym);
            ctx.closePath();
            ctx.fillStyle = 'rgba(255,232,240,0.34)';
            ctx.fill();

            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(x2, y2);
            ctx.lineTo(xm, ym);
            ctx.closePath();
            ctx.fillStyle = 'rgba(157,38,72,0.12)';
            ctx.fill();

            // Crisp rose-crimson hemp-leaf star lines
            ctx.strokeStyle = '#9d2648';
            ctx.lineWidth = 1.25;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.closePath();
            ctx.stroke();

            ctx.strokeStyle = 'rgba(136,28,60,0.72)';
            ctx.lineWidth = 0.85;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(xm, ym);
            ctx.lineTo(x1, y1);
            ctx.moveTo(xm, ym);
            ctx.lineTo(x2, y2);
            ctx.stroke();
          }
        }
      }
      // Subtle crimson kimono lapel edge border at hem
      ctx.fillStyle = '#9d2648';
      ctx.fillRect(0, h - 6, w, 6);
    } else if (spec.pattern === 'charcoal_villager') {
      // Mountain hand-loomed hemp-cotton kasuri weave with slubbed yarn flecks
      for (let y = 0; y < h; y += 6) {
        ctx.fillStyle = y % 12 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
        ctx.fillRect(0, y, w, 2);
      }
      ctx.strokeStyle = 'rgba(214,211,209,0.16)';
      ctx.lineWidth = 1.1;
      for (let x = 0; x < w; x += 10) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      // Kasuri woven horizontal dashes
      ctx.fillStyle = 'rgba(231,229,228,0.14)';
      for (let row = 0; row < 20; row++) {
        for (let col = 0; col < 10; col++) {
          const rx = ((col * 29 + row * 17) % (w - 14)) + 4;
          const ry = row * 13 + 3;
          ctx.fillRect(rx, ry, 7, 1.5);
        }
      }
      // Tailored overlapping dark-charcoal kimono collar seam (left-over-right traditional overlap)
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(w * 0.66, 0);
      ctx.lineTo(w * 0.38, h * 0.88);
      ctx.stroke();
      ctx.strokeStyle = '#78716c';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(w * 0.62, 0);
      ctx.lineTo(w * 0.35, h * 0.88);
      ctx.stroke();
    } else if (spec.pattern === 'butterfly_medic') {
      // Luminous ivory Butterfly Mansion silk kimono fading to wisteria-lavender + detailed butterflies
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#fcfcff');
      grad.addColorStop(0.52, '#f5f3ff');
      grad.addColorStop(0.84, '#ddd6fe');
      grad.addColorStop(1, '#c4b5fd');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Soft curved lavender petal mist along hem
      ctx.fillStyle = 'rgba(167,139,250,0.22)';
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.arc(24 + i * 44, h - 18 - (i % 2) * 10, 26, 0, Math.PI * 2);
        ctx.fill();
      }

      // Finely drawn Demon Slayer butterflies
      drawAnimeButterflyMotif(ctx, 56, 178, 1.05, -0.25, '#e9d5ff', '#9333ea');
      drawAnimeButterflyMotif(ctx, 134, 152, 0.9, 0.22, '#ddd6fe', '#7c3aed');
      drawAnimeButterflyMotif(ctx, 204, 186, 1.1, -0.18, '#f3e8ff', '#a855f7');
      drawAnimeButterflyMotif(ctx, 92, 220, 0.72, 0.32, '#cffafe', '#8b5cf6');
      drawAnimeButterflyMotif(ctx, 176, 224, 0.78, -0.3, '#e9d5ff', '#7c3aed');

      // Deep violet hem piping
      ctx.fillStyle = '#7c3aed';
      ctx.fillRect(0, h - 10, w, 10);
      ctx.fillStyle = '#f5f3ff';
      ctx.fillRect(0, h - 13, w, 2);
    } else if (spec.pattern === 'love_floral') {
      // Mitsuri-inspired deep plum-obsidian corps tunic with sakura blossom hem & rose piping
      ctx.fillStyle = '#180e14';
      ctx.fillRect(w * 0.455, 0, w * 0.09, h);
      ctx.strokeStyle = 'rgba(249,168,212,0.34)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(w * 0.455, 2, w * 0.09, h - 4);

      // Tailored double princess-seam lines
      ctx.strokeStyle = 'rgba(255,255,255,0.1)';
      ctx.lineWidth = 1.1;
      [w * 0.26, w * 0.74].forEach((sx) => {
        ctx.beginPath();
        ctx.moveTo(sx, 8);
        ctx.lineTo(sx, h - 22);
        ctx.stroke();
      });

      // Delicate sakura blossoms drifting along the lower border
      const petals: Array<[number, number, number]> = [
        [34, h - 42, 0.9],
        [96, h - 34, 0.75],
        [168, h - 44, 0.85],
        [224, h - 36, 0.8],
      ];
      petals.forEach(([px, py, sc]) => {
        ctx.save();
        ctx.translate(px, py);
        ctx.scale(sc, sc);
        for (let p = 0; p < 5; p++) {
          ctx.save();
          ctx.rotate((p * Math.PI * 2) / 5);
          ctx.fillStyle = '#fbcfe8';
          ctx.beginPath();
          ctx.ellipse(0, -7, 4, 6.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.fillStyle = '#f472b6';
        ctx.beginPath();
        ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // Sakura pink + sprout-green anime trim along hem
      ctx.fillStyle = '#f472b6';
      ctx.fillRect(0, h - 16, w, 16);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(0, h - 19, w, 3);
    } else if (spec.pattern === 'thunder_trim') {
      // Zenitsu-inspired obsidian corps tunic with golden lightning filigree & crisp white Uroko border
      ctx.fillStyle = '#171512';
      ctx.fillRect(w * 0.455, 0, w * 0.09, h);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(w * 0.455, 0, w * 0.09, h);

      // Tailored stitched pockets
      ctx.strokeStyle = 'rgba(250,204,21,0.34)';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(26, 62, 54, 48);
      ctx.strokeRect(w - 80, 62, 54, 48);

      // Bold golden-amber lower lightning trim + white Uroko triangles with sumi-e contour
      const hemGrad = ctx.createLinearGradient(0, h - 44, 0, h);
      hemGrad.addColorStop(0, 'rgba(234,179,8,0)');
      hemGrad.addColorStop(0.55, '#ca8a04');
      hemGrad.addColorStop(1, '#ea580c');
      ctx.fillStyle = hemGrad;
      ctx.fillRect(0, h - 44, w, 44);

      for (let i = 0; i < 8; i++) {
        const cx = 16 + i * 32;
        ctx.beginPath();
        ctx.moveTo(cx, h - 34);
        ctx.lineTo(cx + 12, h - 14);
        ctx.lineTo(cx - 12, h - 14);
        ctx.closePath();
        ctx.fillStyle = '#fefce8';
        ctx.fill();
        ctx.strokeStyle = '#18181b';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      ctx.fillStyle = '#facc15';
      ctx.fillRect(0, h - 10, w, 10);
    } else if (spec.pattern === 'mist_loose') {
      // Muichiro-inspired slate-navy loose uniform fading into luminous teal mist clouds
      const grad = ctx.createLinearGradient(0, h * 0.48, 0, h);
      grad.addColorStop(0, spec.topBase);
      grad.addColorStop(0.65, '#134e4a');
      grad.addColorStop(1, '#2dd4bf');
      ctx.fillStyle = grad;
      ctx.fillRect(0, h * 0.48, w, h * 0.52);

      // Stylized Japanese flowing Kasumi mist bands near lower half
      ctx.fillStyle = 'rgba(153,246,228,0.28)';
      for (let m = 0; m < 4; m++) {
        const my = h - 72 + m * 17;
        const mx = (m % 2 === 0 ? 18 : 74);
        ctx.beginPath();
        ctx.roundRect(mx, my, 128, 7, 4);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(153,246,228,0.26)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(w * 0.46, 0, w * 0.08, h);
    } else if (spec.pattern === 'sound_sleeveless') {
      // Tengen Uzui flashy sleeveless indigo shinobi-corps tunic with ornate gold brocade & jeweled trim
      ctx.fillStyle = '#171a2d';
      ctx.fillRect(w * 0.455, 0, w * 0.09, h);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(w * 0.455, 0, w * 0.09, h);

      // Ornate gold geometric brocade shoulder & hem bands
      ctx.fillStyle = '#d4af37';
      ctx.fillRect(0, 10, w, 11);
      ctx.fillRect(0, h - 24, w, 14);
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 1.2;
      for (let x = 8; x < w; x += 20) {
        ctx.beginPath();
        ctx.moveTo(x, h - 22);
        ctx.lineTo(x + 8, h - 17);
        ctx.lineTo(x, h - 12);
        ctx.lineTo(x - 8, h - 17);
        ctx.closePath();
        ctx.fillStyle = (x / 20) % 2 === 0 ? '#38bdf8' : '#f43f5e';
        ctx.fill();
        ctx.stroke();
      }
      if (!omitFlatButtons) {
        for (let i = 0; i < 5; i++) {
          const by = 44 + i * 36;
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(w * 0.5, by, 6.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#b45309';
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
      }
    } else if (spec.pattern === 'flame_pillar_kimono') {
      // Taishō Flame Pillar uniform: ember obsidian with ivory-gold lapel & Ufotable layered flame hem
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#1c1012');
      grad.addColorStop(0.56, '#2a1114');
      grad.addColorStop(1, '#5c1414');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Crisp ivory & gold imperial shoulder collar V-lapel
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.moveTo(w * 0.24, 0);
      ctx.lineTo(w * 0.5, 90);
      ctx.lineTo(w * 0.76, 0);
      ctx.lineTo(w * 0.67, 0);
      ctx.lineTo(w * 0.5, 66);
      ctx.lineTo(w * 0.33, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2;
      ctx.stroke();

      drawAnimeFlameTonguesBand(ctx, w, h, 0.7);
      if (!omitFlatButtons) {
        for (let b = 0; b < 4; b++) {
          const by = 40 + b * 32;
          ctx.fillStyle = '#fbbf24';
          ctx.beginPath();
          ctx.arc(w * 0.5, by, 5.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#78350f';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
      }
    } else {
      // Authentic Demon Slayer Corps Gakuran wool-gabardine tunic (Classic / Water / Flame)
      ctx.fillStyle = spec.topAccent;
      ctx.fillRect(w * 0.455, 0, w * 0.09, h);
      // Crisp tailored placket topstitching
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 1.1;
      ctx.strokeRect(w * 0.458, 2, w * 0.084, h - 4);

      // Tailored vertical side-dart seams
      ctx.strokeStyle = 'rgba(0,0,0,0.28)';
      ctx.lineWidth = 1.4;
      [w * 0.2, w * 0.8].forEach((sx) => {
        ctx.beginPath();
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx, h);
        ctx.stroke();
      });

      if (!omitFlatButtons) {
        // Pointed flap chest pockets
        [24, w - 82].forEach((px) => {
          ctx.fillStyle = 'rgba(0,0,0,0.22)';
          ctx.fillRect(px, 60, 58, 52);
          ctx.strokeStyle = 'rgba(255,255,255,0.22)';
          ctx.lineWidth = 1.4;
          ctx.strokeRect(px, 60, 58, 52);
          // Pointed flap
          ctx.beginPath();
          ctx.moveTo(px, 60);
          ctx.lineTo(px + 58, 60);
          ctx.lineTo(px + 58, 72);
          ctx.lineTo(px + 29, 80);
          ctx.lineTo(px, 72);
          ctx.closePath();
          ctx.fillStyle = 'rgba(255,255,255,0.06)';
          ctx.fill();
          ctx.stroke();
          // Tiny pocket button
          ctx.fillStyle = spec.buttonColor;
          ctx.beginPath();
          ctx.arc(px + 29, 73, 3.2, 0, Math.PI * 2);
          ctx.fill();
        });

        // 5 embossed brass/silver Gakuran dome buttons down center placket
        for (let b = 0; b < 5; b++) {
          const by = 36 + b * 40;
          ctx.fillStyle = 'rgba(0,0,0,0.45)';
          ctx.beginPath();
          ctx.arc(w * 0.5 + 1.2, by + 1.6, 7.2, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = spec.buttonColor;
          ctx.beginPath();
          ctx.arc(w * 0.5, by, 6.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.48)';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.arc(w * 0.5 - 1.4, by - 1.4, 4.0, 0.4, Math.PI * 1.15);
          ctx.stroke();
        }
      }

      if (spec.pattern === 'gakuran_flame') {
        // Ember-crimson lower border + subtle gold piping
        ctx.fillStyle = '#991b1b';
        ctx.fillRect(0, h - 22, w, 22);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(0, h - 24, w, 2.5);
      } else if (spec.pattern === 'gakuran_water') {
        // Cerulean wave-crest border + subtle Seigaiha arcs along hem
        ctx.fillStyle = '#0369a1';
        ctx.fillRect(0, h - 20, w, 20);
        ctx.strokeStyle = '#7dd3fc';
        ctx.lineWidth = 1.3;
        for (let x = 0; x <= w + 24; x += 24) {
          ctx.beginPath();
          ctx.arc(x, h - 4, 12, Math.PI, 0);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(x, h - 4, 7, Math.PI, 0);
          ctx.stroke();
        }
      }
    }

    drawClothWeaveOverlay(
      ctx,
      w,
      h,
      spec.pattern === 'butterfly_medic' || spec.pattern === 'pink_asanoha'
    );
    ctx.restore();
  });
}

export function createSplitHaoriHalfTexture(
  half: 'burgundy' | 'kikko',
  aniso: number
): THREE.CanvasTexture {
  return makeCanvasTexture(512, 512, aniso, (ctx) => {
    ctx.save();
    ctx.scale(2, 2);
    const w = 256;
    const h = 256;
    if (half === 'burgundy') {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#881b2e');
      grad.addColorStop(0.55, '#731626');
      grad.addColorStop(1, '#58101d');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255,255,255,0.032)';
      for (let y = 0; y < h; y += 6) ctx.fillRect(0, y, w, 1.5);
    } else {
      drawKikkoMosaicRegion(ctx, 0, 0, w, h);
    }
    drawClothWeaveOverlay(ctx, w, h, true);
    ctx.restore();
  });
}

export function createHaoriPatternTexture(spec: DisplayHaoriSpec, aniso: number): THREE.CanvasTexture {
  return makeCanvasTexture(512, 512, aniso, (ctx) => {
    ctx.save();
    ctx.scale(2, 2);
    const w = 256;
    const h = 256;

    switch (spec.pattern) {
      case 'ichimatsu_green': {
        // Iconic Green & Black checkered Ichimatsu pattern (Tanjiro) with woven silk depth
        const cell = 32;
        for (let y = 0; y < h; y += cell) {
          for (let x = 0; x < w; x += cell) {
            const isGreen = ((x / cell) + (y / cell)) % 2 === 0;
            if (isGreen) {
              const cg = ctx.createLinearGradient(x, y, x + cell, y + cell);
              cg.addColorStop(0, '#14c98e');
              cg.addColorStop(0.55, '#0ea572');
              cg.addColorStop(1, '#0b8c60');
              ctx.fillStyle = cg;
            } else {
              const cb = ctx.createLinearGradient(x, y, x + cell, y + cell);
              cb.addColorStop(0, '#171c26');
              cb.addColorStop(1, '#0b0e14');
              ctx.fillStyle = cb;
            }
            ctx.fillRect(x, y, cell, cell);
            ctx.strokeStyle = 'rgba(0,0,0,0.22)';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(x + 0.4, y + 0.4, cell - 0.8, cell - 0.8);
          }
        }
        break;
      }
      case 'split_bicolor': {
        // Iconic Half-Burgundy / Half-Kikko geometric mosaic (Giyu Tomioka)
        const bGrad = ctx.createLinearGradient(0, 0, 0, h);
        bGrad.addColorStop(0, '#881b2e');
        bGrad.addColorStop(0.55, '#731626');
        bGrad.addColorStop(1, '#58101d');
        ctx.fillStyle = bGrad;
        ctx.fillRect(0, 0, w * 0.5, h);
        ctx.fillStyle = 'rgba(255,255,255,0.032)';
        for (let y = 0; y < h; y += 6) ctx.fillRect(0, y, w * 0.5, 1.5);

        drawKikkoMosaicRegion(ctx, w * 0.5, 0, w * 0.5, h);

        // Crisp center tailor seam joining the two halves
        ctx.fillStyle = '#1c1917';
        ctx.fillRect(w * 0.5 - 1.4, 0, 2.8, h);
        break;
      }
      case 'thunder_triangles': {
        // Vibrant Yellow-to-Orange silk gradient with crisp staggered white Uroko triangles (Zenitsu)
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, '#fde047');
        grad.addColorStop(0.45, '#facc15');
        grad.addColorStop(0.78, '#f59e0b');
        grad.addColorStop(1, '#ea580c');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        const stepX = 42;
        const stepY = 40;
        for (let row = 0; row < 7; row++) {
          for (let col = -1; col < 7; col++) {
            const cx = col * stepX + (row % 2 === 0 ? 18 : 39);
            const cy = row * stepY + 10;
            // Subtle warm drop shadow for crisp anime depth
            ctx.beginPath();
            ctx.moveTo(cx + 1, cy + 1.5);
            ctx.lineTo(cx + 14.5, cy + 25.5);
            ctx.lineTo(cx - 12.5, cy + 25.5);
            ctx.closePath();
            ctx.fillStyle = 'rgba(180,83,9,0.22)';
            ctx.fill();

            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx + 13.5, cy + 24);
            ctx.lineTo(cx - 13.5, cy + 24);
            ctx.closePath();
            ctx.fillStyle = '#fffef7';
            ctx.fill();
            ctx.strokeStyle = 'rgba(217,119,6,0.35)';
            ctx.lineWidth = 0.8;
            ctx.stroke();
          }
        }
        break;
      }
      case 'flame_hem': {
        // Pure ivory silk with authentic Ufotable Flame Hashira layered flame licks (Rengoku)
        const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
        bgGrad.addColorStop(0, '#fdfcf9');
        bgGrad.addColorStop(0.6, '#faf8f2');
        bgGrad.addColorStop(1, '#fef3c7');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, w, h);
        drawAnimeFlameTonguesBand(ctx, w, h, 0.56);
        break;
      }
      case 'butterfly_wings': {
        // Iconic Shinobu Butterfly Wing Haori: pearlescent white -> glowing mint-teal -> coral tips + dark wing venation & scalloped dotted border
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.46, '#f0fdfa');
        grad.addColorStop(0.68, '#5eead4');
        grad.addColorStop(0.84, '#2dd4bf');
        grad.addColorStop(0.92, '#fda4af');
        grad.addColorStop(1, '#fb7185');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        // Organic branching butterfly wing cell venation in crisp sumi-e ink
        ctx.strokeStyle = '#18181b';
        ctx.lineCap = 'round';
        for (let i = 0; i < 6; i++) {
          const x0 = 16 + i * 44;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(x0, h * 0.48);
          ctx.bezierCurveTo(x0 + 10, h * 0.64, x0 - 10, h * 0.78, x0 + 2, h - 18);
          ctx.stroke();

          // Secondary forked cell veins
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(x0 + 4, h * 0.66);
          ctx.quadraticCurveTo(x0 + 20, h * 0.72, x0 + 26, h - 22);
          ctx.stroke();

          // Cross-cell arches creating realistic butterfly wing panes
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(x0 - 2, h * 0.76);
          ctx.quadraticCurveTo(x0 + 18, h * 0.72, x0 + 38, h * 0.78);
          ctx.stroke();
        }

        // Scalloped black butterfly wing-margin lace border
        ctx.fillStyle = '#141418';
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 32) {
          ctx.lineTo(x, h - 22);
          ctx.quadraticCurveTo(x + 16, h - 32, x + 32, h - 22);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fill();

        // Twin rows of crisp white & pale-aqua wing-margin spots
        for (let i = 0; i < 16; i++) {
          const sx = 8 + i * 16;
          ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#ccfbf1';
          ctx.beginPath();
          ctx.ellipse(sx, h - 13, 4.2, 3.0, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(sx + 8, h - 6, 2.0, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'serpent_stripes': {
        // Sharp tailored onyx & warm-ivory stripes (Obanai Iguro)
        const stripeW = 21.333;
        for (let i = 0; i < 12; i++) {
          const x = i * stripeW;
          const isDark = i % 2 === 0;
          if (isDark) {
            const dg = ctx.createLinearGradient(x, 0, x + stripeW, 0);
            dg.addColorStop(0, '#0f131c');
            dg.addColorStop(0.5, '#1a202e');
            dg.addColorStop(1, '#0d1018');
            ctx.fillStyle = dg;
          } else {
            const lg = ctx.createLinearGradient(x, 0, x + stripeW, 0);
            lg.addColorStop(0, '#f1f5f9');
            lg.addColorStop(0.5, '#ffffff');
            lg.addColorStop(1, '#e2e8f0');
            ctx.fillStyle = lg;
          }
          ctx.fillRect(x, 0, stripeW + 0.5, h);
        }
        // Crisp dark hem trim
        ctx.fillStyle = '#0f131c';
        ctx.fillRect(0, h - 6, w, 6);
        break;
      }
      case 'white_wind_kanji': {
        // Textured snow-white habutae silk with bold brush-painted Sumi-e "殺" kanji (Sanemi)
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.65, '#f8fafc');
        grad.addColorStop(1, '#e2e8f0');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        // Subtle wind-slash decorative border trim
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(10, 10, w - 20, h - 20);
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1;
        ctx.strokeRect(15, 15, w - 30, h - 30);

        // Expressive layered Sumi-e brush calligraphy "殺"
        ctx.save();
        ctx.fillStyle = '#0f1117';
        ctx.font = '900 132px "Yu Mincho", "Hiragino Mincho ProN", "Noto Serif JP", serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(15,17,23,0.18)';
        ctx.shadowBlur = 4;
        ctx.fillText('殺', w * 0.5, h * 0.51);
        ctx.shadowBlur = 0;

        // Subtle Sumi-e dry-brush ink splatter accents around kanji
        const splatters: Array<[number, number, number]> = [
          [78, 66, 2.4],
          [184, 74, 2.0],
          [192, 168, 2.8],
          [66, 178, 1.8],
          [164, 198, 2.1],
        ];
        ctx.fillStyle = '#111827';
        splatters.forEach(([sx, sy, sr]) => {
          ctx.beginPath();
          ctx.arc(sx, sy, sr, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.restore();
        break;
      }
      case 'stone_prayer_olive': {
        // Rich olive-moss Buddhist robe linen with crisp dark hem bands & vertical "南無阿弥陀仏" sutra (Gyomei)
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, '#55752f');
        grad.addColorStop(0.55, '#4b6829');
        grad.addColorStop(1, '#3d5521');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        // Top & bottom dark forest-olive border bands with ivory stitch lines
        ctx.fillStyle = '#31441b';
        ctx.fillRect(0, 0, w, 20);
        ctx.fillRect(0, h - 22, w, 22);
        ctx.fillStyle = '#ecfccb';
        ctx.fillRect(0, 20, w, 1.8);
        ctx.fillRect(0, h - 23.5, w, 1.8);

        // Subtle vertical linen bands framing the sacred prayer script
        ctx.fillStyle = 'rgba(24,35,12,0.22)';
        ctx.fillRect(w * 0.34, 24, w * 0.32, h - 48);

        ctx.save();
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 32px "Yu Mincho", "Hiragino Mincho ProN", "Noto Serif JP", serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(0,0,0,0.45)';
        ctx.shadowBlur = 3;
        const chars = ['南', '無', '阿', '弥', '陀', '仏'];
        chars.forEach((ch, idx) => {
          ctx.fillText(ch, w * 0.5, 42 + idx * 34);
        });
        ctx.restore();
        break;
      }
      case 'crimson_clouds': {
        // Deep midnight-indigo silk with stylized swirling traditional Japanese Kumo clouds & gold leaf
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, '#121a30');
        grad.addColorStop(0.55, '#192442');
        grad.addColorStop(1, '#0f1629');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        // Gold-leaf sunago dust specks
        for (let i = 0; i < 42; i++) {
          const fx = (i * 53 + 17) % w;
          const fy = (i * 79 + 29) % h;
          ctx.fillStyle = i % 3 === 0 ? 'rgba(254,240,138,0.45)' : 'rgba(245,158,11,0.32)';
          ctx.fillRect(fx, fy, 1.8, 1.8);
        }

        const drawJapaneseKumo = (cx: number, cy: number, scale: number, fill: string, edge: string) => {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.scale(scale, scale);
          ctx.fillStyle = fill;
          ctx.strokeStyle = edge;
          ctx.lineWidth = 2.1;

          // Elongated stylized Japanese auspicious cloud silhouette
          ctx.beginPath();
          ctx.moveTo(-42, 8);
          ctx.bezierCurveTo(-48, 8, -48, -4, -36, -4);
          ctx.bezierCurveTo(-34, -14, -20, -16, -14, -10);
          ctx.bezierCurveTo(-10, -24, 14, -24, 18, -9);
          ctx.bezierCurveTo(28, -12, 38, -4, 34, 4);
          ctx.bezierCurveTo(46, 4, 46, 13, 32, 13);
          ctx.lineTo(-34, 13);
          ctx.bezierCurveTo(-44, 13, -46, 10, -42, 8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Inner spiral curl lines
          ctx.strokeStyle = edge;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(-20, 0, 5, Math.PI * 0.3, Math.PI * 1.7);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(14, -2, 6, Math.PI * 1.2, Math.PI * 0.4);
          ctx.stroke();
          ctx.restore();
        };

        drawJapaneseKumo(64, 54, 0.92, '#b91c1c', '#fde68a');
        drawJapaneseKumo(192, 92, 0.86, '#d97706', '#fef08a');
        drawJapaneseKumo(74, 152, 0.88, '#c2410c', '#fde68a');
        drawJapaneseKumo(188, 198, 0.96, '#dc2626', '#fef08a');
        drawJapaneseKumo(128, 232, 0.72, '#b45309', '#fef08a');

        // Gold hem trim
        ctx.fillStyle = '#d97706';
        ctx.fillRect(0, h - 8, w, 8);
        break;
      }
      case 'wisteria_cascade': {
        // Twilight violet-indigo silk with painterly cascading Japanese Fuji (Wisteria) blossom clusters
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, '#2a1147');
        grad.addColorStop(0.45, '#4c2378');
        grad.addColorStop(0.82, '#3b1b60');
        grad.addColorStop(1, '#1f0c36');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        // Dark curving wisteria branches across upper shoulder
        ctx.strokeStyle = '#1b0a2e';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(0, 14);
        ctx.bezierCurveTo(70, 26, 170, 4, w, 20);
        ctx.stroke();

        // Delicate sage-violet leaves near upper vines
        [24, 68, 122, 174, 224].forEach((lx, i) => {
          ctx.save();
          ctx.translate(lx, 18 + (i % 2) * 5);
          ctx.rotate(i % 2 === 0 ? -0.45 : 0.45);
          ctx.fillStyle = '#4c7c59';
          ctx.beginPath();
          ctx.ellipse(0, 0, 9, 3.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // Graceful tapering Fuji blossom racemes cascading downward
        const racemes: Array<[number, number]> = [
          [28, 138],
          [72, 186],
          [116, 128],
          [158, 204],
          [202, 152],
          [236, 118],
        ];
        racemes.forEach(([cx, dropLen], ci) => {
          // Central thin stem
          ctx.strokeStyle = 'rgba(216,180,254,0.35)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(cx, 16);
          ctx.quadraticCurveTo(cx + (ci % 2 === 0 ? 5 : -5), dropLen * 0.55, cx, dropLen);
          ctx.stroke();

          for (let y = 20; y < dropLen; y += 9) {
            const t = (y - 20) / Math.max(1, dropLen - 20);
            const spread = Math.max(2.5, (1 - t * 0.78) * 15);
            const petalR = Math.max(2.6, (1 - t * 0.48) * 5.6);
            const sway = Math.sin(t * Math.PI) * (ci % 2 === 0 ? 4 : -4);

            // Outer lavender petal pair
            ctx.fillStyle = t < 0.35 ? '#a855f7' : t < 0.7 ? '#c084fc' : '#f3e8ff';
            ctx.beginPath();
            ctx.ellipse(cx + sway - spread * 0.48, y, petalR * 0.85, petalR * 1.15, -0.25, 0, Math.PI * 2);
            ctx.ellipse(cx + sway + spread * 0.48, y + 2, petalR * 0.85, petalR * 1.15, 0.25, 0, Math.PI * 2);
            ctx.fill();

            // Luminous pale-lilac inner highlight petals
            ctx.fillStyle = '#fae8ff';
            ctx.beginPath();
            ctx.ellipse(cx + sway, y + 3, petalR * 0.65, petalR * 0.9, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        });
        break;
      }
    }

    drawClothWeaveOverlay(ctx, w, h, true);
    ctx.restore();
  });
}

export function createStoreObiTexture(spec: DisplayOutfitSpec, aniso: number): THREE.CanvasTexture {
  return makeCanvasTexture(256, 128, aniso, (ctx, w, h) => {
    if (spec.pattern === 'pink_asanoha') {
      // Iconic Nezuko red & white Ichimatsu checkered obi + emerald obijime cord
      const cell = 16;
      for (let y = 0; y < h; y += cell) {
        for (let x = 0; x < w; x += cell) {
          const isRed = ((x / cell) + (y / cell)) % 2 === 0;
          ctx.fillStyle = isRed ? '#dc2626' : '#f8fafc';
          ctx.fillRect(x, y, cell, cell);
        }
      }
      // Subtle silk sheen + center green braided obijime cord line
      ctx.fillStyle = '#15803d';
      ctx.fillRect(0, h * 0.42, w, h * 0.16);
      ctx.strokeStyle = '#86efac';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(0, h * 0.5);
      ctx.lineTo(w, h * 0.5);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (spec.pattern === 'charcoal_villager') {
      // Mountain woven checkered charcoal & warm stone obi
      const cell = 16;
      for (let y = 0; y < h; y += cell) {
        for (let x = 0; x < w; x += cell) {
          ctx.fillStyle = ((x / cell) + (y / cell)) % 2 === 0 ? '#1c1917' : '#57534e';
          ctx.fillRect(x, y, cell, cell);
        }
      }
      ctx.fillStyle = '#a8a29e';
      ctx.fillRect(0, h * 0.45, w, h * 0.1);
    } else if (spec.pattern === 'butterfly_medic') {
      // Soft lilac silk obi with deep violet upper/lower weave & pearl obijime
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#7c3aed');
      grad.addColorStop(0.22, '#c084fc');
      grad.addColorStop(0.78, '#c084fc');
      grad.addColorStop(1, '#7c3aed');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, h * 0.44, w, h * 0.12);
    } else {
      // Crisp Demon Slayer Corps leather belt with stitched borders & accent stripe
      ctx.fillStyle = spec.obiColor;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = spec.obiStripe;
      ctx.fillRect(0, h * 0.36, w, h * 0.28);
      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(0, 12);
      ctx.lineTo(w, 12);
      ctx.moveTo(0, h - 12);
      ctx.lineTo(w, h - 12);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(0, 0, w, 6);
    ctx.fillRect(0, h - 6, w, 6);
  });
}

export function createBraidedCordTexture(aniso: number): THREE.CanvasTexture {
  return makeCanvasTexture(128, 64, aniso, (ctx, w, h) => {
    ctx.fillStyle = '#e5e7eb';
    ctx.fillRect(0, 0, w, h);

    // Classic Kumihimo diagonal chevron braid plait highlights & recessed strand grooves
    const step = 16;
    for (let x = -w; x < w * 2; x += step) {
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + step, h * 0.5);
      ctx.lineTo(x, h);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(x + step * 0.48, 0);
      ctx.lineTo(x + step * 1.48, h * 0.5);
      ctx.lineTo(x + step * 0.48, h);
      ctx.stroke();
    }
  });
}

export function buildEllipticalBraidedRingGeo(
  rx: number,
  rz: number,
  tubeR: number,
  uSegs = 56,
  vSegs = 10,
  twists = 18
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const vCols = vSegs + 1;

  for (let r = 0; r <= uSegs; r++) {
    const u = r / uSegs;
    const theta = u * Math.PI * 2;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    const cx = sinT * rx;
    const cz = cosT * rz;
    const rawNx = sinT / rx;
    const rawNz = cosT / rz;
    const nLen = Math.hypot(rawNx, rawNz) || 1;
    const nx = rawNx / nLen;
    const nz = rawNz / nLen;

    for (let c = 0; c <= vSegs; c++) {
      const v = c / vSegs;
      const phi = v * Math.PI * 2;
      const braidMod = 1.0 + 0.30 * Math.cos(3 * phi + twists * theta);
      const rad = tubeR * braidMod;
      const offOut = Math.cos(phi) * rad;
      const offUp = Math.sin(phi) * rad;
      pos.push(cx + nx * offOut, offUp, cz + nz * offOut);
      uv.push(u * twists, v * 2);
    }
  }

  for (let r = 0; r < uSegs; r++) {
    for (let c = 0; c < vSegs; c++) {
      const a = r * vCols + c;
      const b = r * vCols + (c + 1);
      const d = (r + 1) * vCols + c;
      const e = (r + 1) * vCols + (c + 1);
      idx.push(a, d, b, b, d, e);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

export function buildBraidedHangingTailGeo(
  length = 0.155,
  topRadius = 0.0135,
  uSegs = 10,
  rows = 16,
  twists = 4.5
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const vCols = uSegs + 1;

  for (let r = 0; r <= rows; r++) {
    const t = r / rows;
    const y = -t * length;
    const zCurve = Math.sin(t * Math.PI) * 0.009 + t * 0.004;
    // Taper subtly along tail and pinch neatly at knotted tassel tip
    const baseR = t > 0.9 ? THREE.MathUtils.lerp(topRadius * 0.88, topRadius * 0.25, (t - 0.9) / 0.1) : topRadius * (1.0 - t * 0.12);

    for (let c = 0; c <= uSegs; c++) {
      const u = c / uSegs;
      const phi = u * Math.PI * 2;
      const braidMod = 1.0 + 0.30 * Math.cos(3 * phi + twists * t * Math.PI * 2);
      const rad = baseR * braidMod;
      pos.push(Math.cos(phi) * rad, y, zCurve + Math.sin(phi) * rad);
      uv.push(u * 2, t * twists);
    }
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < uSegs; c++) {
      const a = r * vCols + c;
      const b = r * vCols + (c + 1);
      const d = (r + 1) * vCols + c;
      const e = (r + 1) * vCols + (c + 1);
      idx.push(a, b, d, b, e, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function createPleatedLowerTexture(
  baseHex: string,
  accentHex: string,
  isSkirt: boolean,
  aniso: number
): THREE.CanvasTexture {
  return makeCanvasTexture(256, 256, aniso, (ctx, w, h) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, w, h);

    // Crisp vertical anime knife-pleat shadows for hakama trousers & pleated skirts
    const pleatCount = isSkirt ? 12 : 6;
    const step = w / pleatCount;
    for (let i = 0; i < pleatCount; i++) {
      const px = i * step;
      const pg = ctx.createLinearGradient(px, 0, px + step, 0);
      pg.addColorStop(0, 'rgba(0,0,0,0.34)');
      pg.addColorStop(0.18, 'rgba(255,255,255,0.06)');
      pg.addColorStop(0.75, 'rgba(0,0,0,0.04)');
      pg.addColorStop(1, 'rgba(0,0,0,0.28)');
      ctx.fillStyle = pg;
      ctx.fillRect(px, 0, step, h);
    }

    // Subtle hem piping accent
    ctx.fillStyle = accentHex;
    ctx.fillRect(0, h - (isSkirt ? 16 : 8), w, isSkirt ? 12 : 5);

    drawClothWeaveOverlay(ctx, w, h, false);
  });
}

function createMetsuBackKanjiTexture(aniso: number): THREE.CanvasTexture {
  return makeCanvasTexture(256, 256, aniso, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 184px "Yu Mincho", "Hiragino Mincho ProN", "Noto Serif JP", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 6;
    ctx.fillText('滅', w * 0.5, h * 0.52);
    ctx.restore();
  });
}

function createStorePlaqueTexture(
  title: string,
  subtitle: string,
  badge: string,
  aniso: number
): THREE.CanvasTexture {
  return makeCanvasTexture(192, 72, aniso, (ctx, w, h) => {
    ctx.fillStyle = '#241811';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#c5a059';
    ctx.lineWidth = 5;
    ctx.strokeRect(4, 4, w - 8, h - 8);

    ctx.fillStyle = '#8b1e24';
    ctx.fillRect(10, 10, w - 20, 20);
    ctx.fillStyle = '#f5e7c8';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badge, w * 0.5, 20);

    ctx.fillStyle = '#f8f0dc';
    ctx.font = 'bold 17px serif';
    ctx.fillText(title, w * 0.5, 50);

    ctx.fillStyle = '#d4af37';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(subtitle, w * 0.5, 74);
  });
}

function createStorefrontBannerTexture(
  topLine: string,
  bottomLine: string,
  aniso: number
): THREE.CanvasTexture {
  return makeCanvasTexture(512, 160, aniso, (ctx, w, h) => {
    // Deep indigo traditional Japanese Gofukuya noren dye
    ctx.fillStyle = '#1b263b';
    ctx.fillRect(0, 0, w, h);

    // Subtle fabric panel dividers (4 noren curtains)
    ctx.fillStyle = '#0f172a';
    for (let i = 1; i < 4; i++) {
      ctx.fillRect((w / 4) * i - 3, 28, 6, h - 28);
    }

    // Gold border trim
    ctx.strokeStyle = '#c5a059';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, w - 12, h - 12);

    // Crimson hanko emblem on left and right
    ctx.fillStyle = '#8b1e24';
    ctx.fillRect(22, 34, 42, 42);
    ctx.fillRect(w - 64, 34, 42, 42);
    ctx.fillStyle = '#f5e7c8';
    ctx.font = 'bold 26px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('衣', 43, 55);
    ctx.fillText('絹', w - 43, 55);

    ctx.fillStyle = '#f8f0dc';
    ctx.font = 'bold 34px serif';
    ctx.fillText(topLine, w * 0.5, 62);

    ctx.fillStyle = '#e6c57a';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(bottomLine, w * 0.5, 114);
  });
}

export interface BuiltGrandClothingStore {
  group: THREE.Group;
  counterNpcPos: THREE.Vector3;
  counterNpcRotY: number;
  counterInteractPos: THREE.Vector3;
  dispose: () => void;
}

export function buildGrandClothingStore(params: {
  worldX: number;
  worldZ: number;
  maxAniso: number;
  materials: ClothingStoreMaterials;
  addObbCollider: (
    cx: number,
    cz: number,
    hw: number,
    hd: number,
    rotY?: number,
    minY?: number,
    maxY?: number
  ) => void;
  registerRainRoof: (
    cx: number,
    cz: number,
    hw: number,
    hd: number,
    rotY: number,
    baseY: number,
    eaveY: number,
    peakY: number
  ) => void;
}): BuiltGrandClothingStore {
  const { worldX, worldZ, maxAniso, materials, addObbCollider, registerRainRoof } = params;
  const group = new THREE.Group();
  group.position.set(worldX, 0, worldZ);

  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];
  const ownedTexs: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ownedGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    ownedMats.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    ownedTexs.push(t);
    return t;
  };
  const sharedStdMatMap = new Map<string, THREE.MeshStandardMaterial>();
  const getSharedStdMat = (color: THREE.ColorRepresentation, roughness: number, metalness: number) => {
    const key = `${String(color)}|${roughness.toFixed(2)}|${metalness.toFixed(2)}`;
    let m = sharedStdMatMap.get(key);
    if (!m) {
      m = trackMat(new THREE.MeshStandardMaterial({ color, roughness, metalness }));
      sharedStdMatMap.set(key, m);
    }
    return m;
  };

  // Dedicated high-craft interior materials (varied roughness & metalness)
  const hinokiFloorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc29864,
      roughness: 0.62,
      metalness: 0.04,
    })
  );
  const darkLacquerMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2a1a12,
      roughness: 0.34,
      metalness: 0.08,
    })
  );
  const hangerWoodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8a5a32,
      roughness: 0.52,
      metalness: 0.05,
    })
  );
  const brassHookMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd4af37,
      roughness: 0.24,
      metalness: 0.88,
    })
  );
  const redCarpetMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7c1d23,
      roughness: 0.88,
      metalness: 0.0,
    })
  );
  const ceilingWoodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x6b472b,
      roughness: 0.78,
      metalness: 0.02,
    })
  );
  const interiorLanternMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfff8e1,
      map: createChochinLanternTexture('warm'),
    })
  );

  // Helper to place a box mesh cleanly
  const addBox = (
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    parent: THREE.Object3D = group
  ) => {
    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };

  // ===========================================================================
  // 1. FOUNDATION, VERANDA (ENGAWA), ENTRY STEPS & GROUND FLOOR
  // ===========================================================================
  // Sunken Ishigaki stone foundation
  addBox(CLOTHING_STORE_WIDTH + 1.4, 0.52, CLOTHING_STORE_DEPTH + 1.4, materials.ishigakiStoneMat, 0, -0.09, 0);
  // Wide wooden engawa veranda
  addBox(CLOTHING_STORE_WIDTH + 1.1, 0.14, CLOTHING_STORE_DEPTH + 1.1, materials.warmWoodMat, 0, 0.09, 0);
  // Ground floor polished hinoki floor (top = 0.22)
  addBox(CLOTHING_STORE_WIDTH - 0.1, 0.12, CLOTHING_STORE_DEPTH - 0.1, hinokiFloorMat, 0, 0.16, 0);
  // Central crimson runner carpet leading from front entrance straight to the counter
  addBox(3.4, 0.02, 11.4, redCarpetMat, -0.5, CLOTHING_STORE_FLOOR1_Y + 0.012, 1.4);
  // Wide stone entry steps on South facade
  addBox(6.2, 0.14, 0.65, materials.ishigakiStoneMat, 0, 0.07, CLOTHING_STORE_HALF_D + 0.35);
  addBox(6.4, 0.09, 0.65, materials.ishigakiStoneMat, 0, 0.03, CLOTHING_STORE_HALF_D + 0.95);

  // ===========================================================================
  // 2. EXTERIOR WALLS (TWO FULL STORIES: Y = 0.22 -> Y = 7.82)
  // ===========================================================================
  const WALL_H = 7.6;
  const WALL_CY = CLOTHING_STORE_FLOOR1_Y + WALL_H * 0.5;
  const T = 0.32;

  // Back wall (North, lz = -8.0)
  addBox(CLOTHING_STORE_WIDTH, WALL_H, T, materials.plasterWallMat, 0, WALL_CY, -CLOTHING_STORE_HALF_D);
  addBox(CLOTHING_STORE_WIDTH + 0.08, 1.15, T + 0.06, materials.yakisugiCharredMat, 0, 0.8, -CLOTHING_STORE_HALF_D);

  // West wall (lx = -12.0) & East wall (lx = +12.0)
  [-CLOTHING_STORE_HALF_W, CLOTHING_STORE_HALF_W].forEach((wx) => {
    addBox(T, WALL_H, CLOTHING_STORE_DEPTH, materials.plasterWallMat, wx, WALL_CY, 0);
    addBox(T + 0.06, 1.15, CLOTHING_STORE_DEPTH + 0.08, materials.yakisugiCharredMat, wx, 0.8, 0);
  });

  // Front wall (South, lz = +8.0): 5.4m wide central entrance open on 1st floor!
  const DOOR_HALF = 2.7;
  const sideWingW = CLOTHING_STORE_HALF_W - DOOR_HALF; // 9.3m
  const sideWingCenterX = DOOR_HALF + sideWingW * 0.5; // 7.35m
  [-1, 1].forEach((s) => {
    addBox(sideWingW, WALL_H, T, materials.plasterWallMat, s * sideWingCenterX, WALL_CY, CLOTHING_STORE_HALF_D);
    addBox(sideWingW + 0.06, 1.15, T + 0.06, materials.yakisugiCharredMat, s * sideWingCenterX, 0.8, CLOTHING_STORE_HALF_D);
  });
  // Upper wall lintel above the 5.4m entrance (from y = 3.55 up to y = 7.82)
  addBox(DOOR_HALF * 2 + 0.1, 4.28, T, materials.plasterWallMat, 0, 5.68, CLOTHING_STORE_HALF_D);

  // Heavy structural dark-cedar pillars & exterior timber framing
  const pillarGeo = trackGeo(new THREE.BoxGeometry(0.42, WALL_H + 0.1, 0.42));
  const pillarCoords: [number, number][] = [
    [-12, -8],
    [-6, -8],
    [0, -8],
    [6, -8],
    [12, -8],
    [-12, 0],
    [12, 0],
    [-12, 8],
    [-7.4, 8],
    [-2.75, 8],
    [2.75, 8],
    [7.4, 8],
    [12, 8],
  ];
  pillarCoords.forEach(([px, pz]) => {
    const p = new THREE.Mesh(pillarGeo, materials.darkWoodMat);
    p.position.set(px, WALL_CY, pz);
    group.add(p);
  });

  // Glowing Shoji Lattice Windows (both 1st and 2nd floors on all 4 facades for warm sunlit ambiance!)
  const addShojiWindow = (w: number, h: number, x: number, y: number, z: number, rotY = 0) => {
    const winGrp = new THREE.Group();
    winGrp.position.set(x, y, z);
    winGrp.rotation.y = rotY;
    const glass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, 0.14)), materials.shojiPaperMat);
    winGrp.add(glass);
    // Horizontal & vertical dark cedar frame bars
    addBox(w + 0.16, 0.12, 0.22, materials.darkWoodMat, 0, h * 0.5, 0, winGrp);
    addBox(w + 0.16, 0.12, 0.22, materials.darkWoodMat, 0, -h * 0.5, 0, winGrp);
    const cols = Math.max(2, Math.round(w / 0.85));
    for (let i = 0; i <= cols; i++) {
      const bx = -w * 0.5 + (w / cols) * i;
      addBox(0.08, h, 0.2, materials.darkWoodMat, bx, 0, 0, winGrp);
    }
    group.add(winGrp);
  };

  // Front facade windows (1st & 2nd floor)
  [-7.4, 7.4].forEach((wx) => {
    addShojiWindow(3.8, 1.55, wx, 2.2, CLOTHING_STORE_HALF_D + 0.02, 0);
    addShojiWindow(3.8, 1.65, wx, 5.75, CLOTHING_STORE_HALF_D + 0.02, 0);
  });
  addShojiWindow(4.6, 1.65, 0, 5.75, CLOTHING_STORE_HALF_D + 0.02, 0);
  // Back facade upper windows
  [-7.2, 0, 7.2].forEach((wx) => {
    addShojiWindow(4.0, 1.65, wx, 5.75, -CLOTHING_STORE_HALF_D - 0.02, 0);
  });
  // Side facade windows (East & West, both floors)
  [-4.0, 4.0].forEach((wz) => {
    addShojiWindow(3.6, 1.55, -CLOTHING_STORE_HALF_W - 0.02, 2.2, wz, Math.PI * 0.5);
    addShojiWindow(3.6, 1.55, CLOTHING_STORE_HALF_W + 0.02, 2.2, wz, Math.PI * 0.5);
    addShojiWindow(3.6, 1.65, -CLOTHING_STORE_HALF_W - 0.02, 5.75, wz, Math.PI * 0.5);
    addShojiWindow(3.6, 1.65, CLOTHING_STORE_HALF_W + 0.02, 5.75, wz, Math.PI * 0.5);
  });

  // ===========================================================================
  // 3. GRAND TWO-TIER KAWARA ROOF, ENTRANCE NOREN & LANTERNS
  // ===========================================================================
  // Mid-level perimeter eaves (Hisashi) between 1st & 2nd story
  addBox(CLOTHING_STORE_WIDTH + 1.8, 0.22, 1.15, materials.kawaraRoofMat, 0, 3.85, CLOTHING_STORE_HALF_D + 0.45);
  addBox(CLOTHING_STORE_WIDTH + 1.8, 0.22, 1.15, materials.kawaraRoofMat, 0, 3.85, -CLOTHING_STORE_HALF_D - 0.45);
  addBox(1.15, 0.22, CLOTHING_STORE_DEPTH + 1.8, materials.kawaraRoofMat, -CLOTHING_STORE_HALF_W - 0.45, 3.85, 0);
  addBox(1.15, 0.22, CLOTHING_STORE_DEPTH + 1.8, materials.kawaraRoofMat, CLOTHING_STORE_HALF_W + 0.45, 3.85, 0);

  // Grand upper ceiling slab (y = 7.72)
  addBox(CLOTHING_STORE_WIDTH + 0.4, 0.22, CLOTHING_STORE_DEPTH + 0.4, ceilingWoodMat, 0, 7.72, 0);

  // Grand Irimoya-style pitched Kawara Roof
  const roofPyr = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(18.6, 3.2, 4)),
    materials.kawaraRoofMat
  );
  roofPyr.rotation.y = Math.PI / 4;
  roofPyr.scale.set(1.06, 1.0, 0.72);
  roofPyr.position.set(0, 9.35, 0);
  group.add(roofPyr);
  // Roof ridge beam & golden shachihoko finials
  addBox(12.8, 0.42, 0.48, materials.darkWoodMat, 0, 10.75, 0);
  [-6.4, 6.4].forEach((fx) => {
    addBox(0.38, 0.72, 0.38, brassHookMat, fx, 11.1, 0);
  });

  // Grand Storefront Indigo Noren Curtain Banner above main doorway
  const norenTex = trackTex(
    createStorefrontBannerTexture('CASA DAS SEDAS · NISHIJIN', '1º ANDAR: ROUPAS · 2º ANDAR: HAORIS', maxAniso)
  );
  const norenMat = trackMat(
    new THREE.MeshBasicMaterial({ map: norenTex, side: THREE.DoubleSide })
  );
  const norenMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5.3, 1.28)), norenMat);
  norenMesh.position.set(0, 3.1, CLOTHING_STORE_HALF_D + 0.28);
  group.add(norenMesh);

  // Sculpted Glowing Front Entrance Lanterns (Chōchin) with lacquer rims & brass finials
  const storeChochinPts: THREE.Vector2[] = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const bulge = Math.sin(t * Math.PI);
    storeChochinPts.push(new THREE.Vector2(0.16 + bulge * 0.11, (t - 0.5) * 0.56));
  }
  const frontLanternGeo = trackGeo(new THREE.LatheGeometry(storeChochinPts, 12));
  const frontLanternCapGeo = trackGeo(new THREE.CylinderGeometry(0.17, 0.19, 0.07, 10));
  const frontLanternCordGeo = trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.45, 6));
  const frontLanternFinialGeo = trackGeo(new THREE.ConeGeometry(0.055, 0.15, 8));
  [-3.25, 3.25].forEach((lx) => {
    const cord = new THREE.Mesh(frontLanternCordGeo, darkLacquerMat);
    cord.position.set(lx, 3.6, CLOTHING_STORE_HALF_D + 0.65);
    const capTop = new THREE.Mesh(frontLanternCapGeo, darkLacquerMat);
    capTop.position.set(lx, 3.4, CLOTHING_STORE_HALF_D + 0.65);
    const lan = new THREE.Mesh(frontLanternGeo, materials.chochinRedMat);
    lan.position.set(lx, 3.12, CLOTHING_STORE_HALF_D + 0.65);
    const capBot = new THREE.Mesh(frontLanternCapGeo, darkLacquerMat);
    capBot.position.set(lx, 2.84, CLOTHING_STORE_HALF_D + 0.65);
    const finial = new THREE.Mesh(frontLanternFinialGeo, brassHookMat);
    finial.rotation.x = Math.PI;
    finial.position.set(lx, 2.71, CLOTHING_STORE_HALF_D + 0.65);
    group.add(cord, capTop, lan, capBot, finial);
  });

  // ===========================================================================
  // 4. SECOND FLOOR SLAB (WITH STAIRWELL OPENING) & GRAND WOODEN STAIRCASE
  // ===========================================================================
  // Slab A: Main West & Center gallery (lx: -11.9 .. +7.1, lz: -7.9 .. +7.9)
  const slabAW = 19.0;
  addBox(slabAW, 0.24, CLOTHING_STORE_DEPTH - 0.2, hinokiFloorMat, -11.9 + slabAW * 0.5, CLOTHING_STORE_FLOOR2_Y - 0.12, 0);
  // Slab B: North-East Stair Landing (lx: +7.1 .. +11.9, lz: -7.9 .. -4.2)
  const slabBD = 3.7;
  addBox(4.8, 0.24, slabBD, hinokiFloorMat, 9.5, CLOTHING_STORE_FLOOR2_Y - 0.12, -7.9 + slabBD * 0.5);
  // Slab C: South-East Balcony Strip (lx: +7.1 .. +11.9, lz: +2.8 .. +7.9)
  const slabCD = 5.1;
  addBox(4.8, 0.24, slabCD, hinokiFloorMat, 9.5, CLOTHING_STORE_FLOOR2_Y - 0.12, 2.8 + slabCD * 0.5);
  // Tatami accent mat on 2nd floor center gallery
  addBox(12.4, 0.03, 9.8, materials.tatamiMat, -2.2, CLOTHING_STORE_FLOOR2_Y + 0.015, 0.2);

  // Grand Walkable Wooden Staircase (16 sculpted steps from lz = +2.8 up to lz = -4.2)
  const STEP_COUNT = 16;
  const stairW = STAIR_MAX_X - STAIR_MIN_X; // 4.2m wide
  const stairMidX = (STAIR_MIN_X + STAIR_MAX_X) * 0.5; // 9.3m
  const stairSpanZ = STAIR_BOTTOM_Z - STAIR_TOP_Z; // 7.0m
  const riseTotal = CLOTHING_STORE_FLOOR2_Y - CLOTHING_STORE_FLOOR1_Y; // 3.80m
  const stepD = stairSpanZ / STEP_COUNT;
  const stepH = riseTotal / STEP_COUNT;

  for (let i = 0; i < STEP_COUNT; i++) {
    const topY = CLOTHING_STORE_FLOOR1_Y + (i + 1) * stepH;
    const zPos = STAIR_BOTTOM_Z - (i + 0.5) * stepD;
    // Solid support block underneath so stairs never look floating from 1st floor
    const solidH = topY - CLOTHING_STORE_FLOOR1_Y;
    addBox(stairW - 0.12, solidH, stepD + 0.04, materials.darkWoodMat, stairMidX, CLOTHING_STORE_FLOOR1_Y + solidH * 0.5, zPos);
    // Warm hinoki tread cap
    addBox(stairW, 0.06, stepD + 0.06, hinokiFloorMat, stairMidX, topY - 0.03, zPos);
  }

  // Left-side solid stairwell divider wall (lx = 7.12, lz = -4.2 .. +2.8, rising into 2nd-floor safety balustrade)
  addBox(0.22, 4.75, stairSpanZ + 0.2, materials.darkWoodMat, STAIR_MIN_X - 0.08, CLOTHING_STORE_FLOOR1_Y + 2.38, (STAIR_BOTTOM_Z + STAIR_TOP_Z) * 0.5);
  // 2nd-floor safety railing cap along West edge of stairwell
  addBox(0.26, 0.14, stairSpanZ + 0.4, darkLacquerMat, STAIR_MIN_X - 0.08, CLOTHING_STORE_FLOOR2_Y + 1.05, (STAIR_BOTTOM_Z + STAIR_TOP_Z) * 0.5);
  // 2nd-floor safety railing across South drop edge of stairwell (lz = +2.88, lx = 7.1 .. 11.8)
  addBox(4.7, 0.12, 0.16, darkLacquerMat, 9.45, CLOTHING_STORE_FLOOR2_Y + 1.02, STAIR_BOTTOM_Z + 0.12);
  addBox(4.7, 0.1, 0.12, materials.darkWoodMat, 9.45, CLOTHING_STORE_FLOOR2_Y + 0.52, STAIR_BOTTOM_Z + 0.12);
  for (let p = 0; p < 5; p++) {
    addBox(0.14, 1.02, 0.14, materials.darkWoodMat, 7.2 + p * 1.12, CLOTHING_STORE_FLOOR2_Y + 0.51, STAIR_BOTTOM_Z + 0.12);
  }

  // Clear directional wooden sign right beside the staircase entrance
  const stairSignTex = trackTex(
    createStorePlaqueTexture('2º ANDAR · HAORIS', '10 Haoris em Cabides ↑', 'ESCADA SUPERIOR', maxAniso)
  );
  const stairSignMat = trackMat(new THREE.MeshBasicMaterial({ map: stairSignTex }));
  const stairSign = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 0.78, 0.08)), stairSignMat);
  stairSign.position.set(STAIR_MIN_X - 0.18, 2.35, STAIR_BOTTOM_Z + 0.2);
  group.add(stairSign);

  // ===========================================================================
  // 5. INTERIOR CEILING LANTERNS (BOTH FLOORS FOR WARM MUSEUM LIGHTING)
  // ===========================================================================
  const hangLanGeo = frontLanternGeo;
  const hangCordGeo = trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.52, 6));
  const lanternGrid: [number, number][] = [
    [-7.2, -3.5],
    [-1.2, -3.5],
    [4.6, -3.5],
    [-7.2, 3.0],
    [-1.2, 3.0],
    [4.6, 3.0],
  ];
  [3.42, 7.15].forEach((lanY) => {
    lanternGrid.forEach(([lx, lz]) => {
      const cord = new THREE.Mesh(hangCordGeo, darkLacquerMat);
      cord.position.set(lx, lanY + 0.44, lz);
      const capTop = new THREE.Mesh(frontLanternCapGeo, darkLacquerMat);
      capTop.position.set(lx, lanY + 0.26, lz);
      const orb = new THREE.Mesh(hangLanGeo, interiorLanternMat);
      orb.position.set(lx, lanY, lz);
      const capBot = new THREE.Mesh(frontLanternCapGeo, darkLacquerMat);
      capBot.position.set(lx, lanY - 0.26, lz);
      group.add(cord, capTop, orb, capBot);
    });
  });

  // ===========================================================================
  // 6. RECEPTION COUNTER (BALCÃO) + SILK BOLTS + SOROBAN ABACUS (1ST FLOOR)
  // ===========================================================================
  const COUNTER_X = -1.6;
  const COUNTER_Z = -5.2;
  const COUNTER_W = 5.4;
  const COUNTER_D = 1.05;
  const counterGrp = new THREE.Group();
  counterGrp.position.set(COUNTER_X, CLOTHING_STORE_FLOOR1_Y, COUNTER_Z);
  // Main wooden counter cabinet & polished dark lacquer top
  addBox(COUNTER_W, 1.02, COUNTER_D, materials.warmWoodMat, 0, 0.51, 0, counterGrp);
  addBox(COUNTER_W + 0.16, 0.1, COUNTER_D + 0.18, darkLacquerMat, 0, 1.05, 0, counterGrp);
  // Decorative front carved wood slats
  for (let s = -2.2; s <= 2.21; s += 0.55) {
    addBox(0.08, 0.84, 0.08, darkLacquerMat, s, 0.5, COUNTER_D * 0.5 + 0.03, counterGrp);
  }
  // Wooden Soroban (Japanese abacus) + Ledger book + Brush pot + Counter Lantern
  addBox(0.56, 0.05, 0.26, darkLacquerMat, -1.65, 1.13, 0.12, counterGrp);
  addBox(0.46, 0.04, 0.36, materials.shojiPaperMat, 1.35, 1.12, 0.08, counterGrp);
  const counterLan = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.13, 0.15, 0.3, 8)), interiorLanternMat);
  counterLan.position.set(2.15, 1.25, -0.15);
  counterGrp.add(counterLan);

  // Tall Silk-Bolt Display Shelf behind the counter (lz = -7.35)
  const boltShelf = new THREE.Group();
  boltShelf.position.set(COUNTER_X, CLOTHING_STORE_FLOOR1_Y, -7.35);
  addBox(5.8, 2.55, 0.62, materials.darkWoodMat, 0, 1.28, 0, boltShelf);
  const boltColors = [0x8b1e24, 0x10b981, 0xf59e0b, 0x6366f1, 0xf472b6, 0x0ea5e9, 0x4d6b2a, 0xd97706];
  const boltGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.56, 8));
  boltGeo.rotateZ(Math.PI * 0.5);
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 6; col++) {
      const bMat = getSharedStdMat(boltColors[(row * 6 + col) % boltColors.length], 0.72, 0.05);
      const bolt = new THREE.Mesh(boltGeo, bMat);
      bolt.position.set(-2.15 + col * 0.86, 0.62 + row * 0.68, 0.12);
      boltShelf.add(bolt);
    }
  }
  group.add(counterGrp, boltShelf);

  // Counter collider (ground floor only)
  addObbCollider(
    worldX + COUNTER_X,
    worldZ + COUNTER_Z,
    COUNTER_W * 0.5 + 0.12,
    COUNTER_D * 0.5 + 0.15,
    0,
    0,
    3.2
  );

  // ===========================================================================
  // 7. SHARED WOODEN DISPLAY RACK + HANGER BUILDER (MULTI-PART 3D MODELS)
  // ===========================================================================
  const rackPostGeo = trackGeo(new THREE.CylinderGeometry(0.042, 0.048, 2.18, 8));
  const rackBarGeo = trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 1.48, 8));
  rackBarGeo.rotateZ(Math.PI * 0.5);
  const rackFootGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.08, 0.72));
  const rackBasePlinthGeo = trackGeo(new THREE.BoxGeometry(1.56, 0.09, 0.78));
  const hangerArmGeo = trackGeo(new THREE.BoxGeometry(0.35, 0.048, 0.042));
  const hookStemGeo = trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.14, 6));
  const hookCurveGeo = trackGeo(new THREE.TorusGeometry(0.048, 0.014, 6, 12, Math.PI * 1.25));
  const plaqueStandGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.44, 0.06));
  const plaqueBoardGeo = trackGeo(new THREE.BoxGeometry(0.84, 0.32, 0.04));

  const buildWoodenDisplayRack = (
    name: string,
    subtitle: string,
    badge: string
  ): THREE.Group => {
    const rack = new THREE.Group();

    // Grounded wooden plinth & twin feet
    const plinth = new THREE.Mesh(rackBasePlinthGeo, darkLacquerMat);
    plinth.position.set(0, 0.045, 0);
    rack.add(plinth);
    [-0.64, 0.64].forEach((rx) => {
      const foot = new THREE.Mesh(rackFootGeo, materials.darkWoodMat);
      foot.position.set(rx, 0.12, 0);
      const post = new THREE.Mesh(rackPostGeo, materials.darkWoodMat);
      post.position.set(rx, 1.18, 0);
      // Decorative brass top finial
      const finial = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.065, 8, 8)), brassHookMat);
      finial.position.set(rx, 2.28, 0);
      rack.add(foot, post, finial);
    });

    // Horizontal top cedar crossbar + lower stabilizing rail
    const topBar = new THREE.Mesh(rackBarGeo, hangerWoodMat);
    topBar.position.set(0, 2.12, 0);
    const lowRail = new THREE.Mesh(rackBarGeo, darkLacquerMat);
    lowRail.position.set(0, 0.22, -0.14);
    rack.add(topBar, lowRail);

    // Sculpted wooden coat hanger + curved brass hook hanging right from the crossbar!
    const hanger = new THREE.Group();
    hanger.position.set(0, 2.02, 0);
    const hookCurve = new THREE.Mesh(hookCurveGeo, brassHookMat);
    hookCurve.position.set(0, 0.12, 0);
    hookCurve.rotation.y = Math.PI * 0.5;
    const hookStem = new THREE.Mesh(hookStemGeo, brassHookMat);
    hookStem.position.set(0, 0.04, 0);
    const leftArm = new THREE.Mesh(hangerArmGeo, hangerWoodMat);
    leftArm.position.set(-0.165, -0.055, 0);
    leftArm.rotation.z = 0.24;
    const rightArm = new THREE.Mesh(hangerArmGeo, hangerWoodMat);
    rightArm.position.set(0.165, -0.055, 0);
    rightArm.rotation.z = -0.24;
    const hangerTie = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.56, 6)), hangerWoodMat);
    hangerTie.rotation.z = Math.PI * 0.5;
    hangerTie.position.set(0, -0.14, 0);
    hanger.add(hookCurve, hookStem, leftArm, rightArm, hangerTie);
    rack.add(hanger);

    // Front angled wooden description plaque so the player knows each garment's name
    const plaqueTex = trackTex(createStorePlaqueTexture(name, subtitle, badge, maxAniso));
    const plaqueMat = trackMat(new THREE.MeshBasicMaterial({ map: plaqueTex }));
    const stand = new THREE.Mesh(plaqueStandGeo, darkLacquerMat);
    stand.position.set(0, 0.24, 0.54);
    const board = new THREE.Mesh(plaqueBoardGeo, plaqueMat);
    board.position.set(0, 0.48, 0.58);
    board.rotation.x = -0.48;
    rack.add(stand, board);

    return rack;
  };

  // ===========================================================================
  // 8. GROUND FLOOR (1º ANDAR): 10 DEMON SLAYER-INSPIRED OUTFITS ON HANGERS
  // ===========================================================================
  // Sculpted anatomical anime torso (broad tailored shoulders, nipped waist, subtle chest curve)
  const torsoProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.11, 0.04),
    new THREE.Vector2(0.275, -0.02),
    new THREE.Vector2(0.285, -0.14),
    new THREE.Vector2(0.268, -0.34),
    new THREE.Vector2(0.242, -0.54),
    new THREE.Vector2(0.252, -0.71),
  ];
  const sculptedTorsoGeo = trackGeo(new THREE.LatheGeometry(torsoProfile, 18));
  // LatheGeometry puts u=0 at +Z and u=0.5 at -Z; rotateY(Math.PI) FIRST places u=0.5 on +Z (front chest),
  // THEN scale(wideX, 1, flatZ) flattens front-to-back while keeping full shoulder width along X!
  sculptedTorsoGeo.rotateY(Math.PI);
  sculptedTorsoGeo.scale(1.02, 1.0, 0.36);

  // Standing Gakuran Tsume-eri collar + inner crisp white collar liner
  const gakuranCollarGeo = trackGeo(new THREE.CylinderGeometry(0.105, 0.125, 0.125, 14, 1, true));
  gakuranCollarGeo.rotateY(Math.PI);
  gakuranCollarGeo.scale(1.0, 1.0, 0.78);
  const gakuranWhiteRimGeo = trackGeo(new THREE.CylinderGeometry(0.098, 0.104, 0.036, 14, 1, true));
  gakuranWhiteRimGeo.rotateY(Math.PI);
  gakuranWhiteRimGeo.scale(1.0, 1.0, 0.76);
  const gakuranClaspGeo = trackGeo(new THREE.BoxGeometry(0.036, 0.016, 0.018));

  // Crossed Y-shaped Kimono Eri collar lapels & inner Juban collar
  const kimonoLapelGeo = trackGeo(new THREE.BoxGeometry(0.072, 0.34, 0.028));
  const kimonoJubanGeo = trackGeo(new THREE.BoxGeometry(0.038, 0.28, 0.024));

  // 3D Tailored Gakuran placket, embossed dome buttons, breast pockets & lower tunic skirt hem
  const placketGeo = trackGeo(new THREE.BoxGeometry(0.056, 0.66, 0.022));
  const domeBtnGeo = trackGeo(new THREE.SphereGeometry(0.018, 8, 8));
  domeBtnGeo.scale(1.0, 1.0, 0.52);
  const smallBtnGeo = trackGeo(new THREE.SphereGeometry(0.011, 7, 7));
  smallBtnGeo.scale(1.0, 1.0, 0.55);
  const pocketBodyGeo = trackGeo(new THREE.BoxGeometry(0.125, 0.12, 0.022));
  const pocketFlapGeo = trackGeo(new THREE.BoxGeometry(0.132, 0.038, 0.028));
  const tunicSkirtHemGeo = trackGeo(
    new THREE.CylinderGeometry(0.258, 0.284, 0.175, 16, 1, false)
  );
  tunicSkirtHemGeo.rotateY(Math.PI);
  tunicSkirtHemGeo.scale(1.03, 1.0, 0.39);

  // Contoured waist belt / kimono obi wrapping tightly around the sculpted waist (rotateY FIRST, scale SECOND!)
  const corpsBeltGeo = trackGeo(new THREE.CylinderGeometry(0.258, 0.264, 0.105, 16, 1, true));
  corpsBeltGeo.rotateY(Math.PI);
  corpsBeltGeo.scale(1.03, 1.0, 0.40);
  const kimonoObiGeo = trackGeo(new THREE.CylinderGeometry(0.262, 0.268, 0.215, 16, 1, true));
  kimonoObiGeo.rotateY(Math.PI);
  kimonoObiGeo.scale(1.04, 1.0, 0.42);
  const buckleFrameTopGeo = trackGeo(new THREE.BoxGeometry(0.115, 0.018, 0.024));
  const buckleFrameSideGeo = trackGeo(new THREE.BoxGeometry(0.018, 0.115, 0.024));
  const buckleProngGeo = trackGeo(new THREE.BoxGeometry(0.055, 0.014, 0.026));
  const obijimeCordGeo = trackGeo(buildEllipticalBraidedRingGeo(0.281, 0.117, 0.0145, 56, 10, 18));
  const frontBraidKnotCoreGeo = trackGeo(new THREE.SphereGeometry(0.022, 10, 8));
  frontBraidKnotCoreGeo.scale(1.25, 0.92, 0.78);
  const frontBraidKnotLoopGeo = trackGeo(new THREE.TorusGeometry(0.021, 0.0085, 7, 12));
  const frontBraidTailGeo = trackGeo(buildBraidedHangingTailGeo(0.155, 0.013, 10, 16, 4.5));
  const frontBraidTipBeadGeo = trackGeo(new THREE.CylinderGeometry(0.010, 0.013, 0.022, 8));
  const backObiCenterFoldGeo = trackGeo(new THREE.BoxGeometry(0.09, 0.105, 0.048));
  const backObiBowWingGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.12, 0.055));

  // Tailored cylindrical Corps sleeves + sculpted wide hanging Tamoto kimono sleeves + hollow dark cuffs
  const shoulderCapGeo = trackGeo(new THREE.SphereGeometry(0.096, 10, 8));
  shoulderCapGeo.scale(1.05, 0.86, 0.85);
  const sleeveTailoredGeo = trackGeo(new THREE.CylinderGeometry(0.082, 0.072, 0.62, 12, 1, true));
  sleeveTailoredGeo.scale(1.0, 1.0, 0.82);
  const sleeveCuffTrimGeo = trackGeo(new THREE.CylinderGeometry(0.076, 0.076, 0.068, 12, 1, true));
  sleeveCuffTrimGeo.scale(1.0, 1.0, 0.84);
  const sleeveHollowCapGeo = trackGeo(new THREE.CircleGeometry(0.068, 10));
  sleeveHollowCapGeo.rotateX(Math.PI * 0.5);

  // Wide Kimono / Mist hanging Tamoto sleeve (vertical gravity-draped drop well clear of rack posts!)
  const sleeveWideBodyGeo = trackGeo(new THREE.CylinderGeometry(0.095, 0.125, 0.68, 12, 1, false));
  sleeveWideBodyGeo.scale(1.18, 1.0, 0.56);
  const sleeveWideRimGeo = trackGeo(new THREE.CylinderGeometry(0.124, 0.132, 0.06, 12, 1, true));
  sleeveWideRimGeo.scale(1.2, 1.0, 0.58);
  const sleeveWideHollowGeo = trackGeo(new THREE.BoxGeometry(0.026, 0.34, 0.082));

  // Sleeveless Sound Hashira gold arm-rings + jeweled bands
  const armholeRingGeo = trackGeo(new THREE.TorusGeometry(0.105, 0.02, 7, 14));
  const bicepBandGeo = trackGeo(new THREE.TorusGeometry(0.082, 0.018, 7, 14));
  const gemStudGeo = trackGeo(new THREE.OctahedronGeometry(0.022, 0));

  // Pleated Hakama trouser legs (wide flared upper + 3D knife-pleat ridges + wrapped Kyahan shins)
  const hakamaLegGeo = trackGeo(new THREE.CylinderGeometry(0.125, 0.158, 0.56, 12));
  hakamaLegGeo.scale(1.0, 1.0, 0.58);
  const hakamaPleatGeo = trackGeo(new THREE.BoxGeometry(0.022, 0.52, 0.022));
  const kyahanShinGeo = trackGeo(new THREE.CylinderGeometry(0.088, 0.074, 0.24, 10));
  kyahanShinGeo.scale(1.0, 1.0, 0.74);
  const kyahanStrapGeo = trackGeo(new THREE.CylinderGeometry(0.091, 0.086, 0.022, 10));
  kyahanStrapGeo.scale(1.0, 1.0, 0.76);

  // Fluted pleated anime skirt (Love Corps) & wrapped full-length Kimono lower robe
  const pleatedSkirtGeo = trackGeo(new THREE.CylinderGeometry(0.245, 0.41, 0.62, 16, 1, false));
  pleatedSkirtGeo.rotateY(Math.PI);
  pleatedSkirtGeo.scale(1.04, 1.0, 0.46);
  const skirtPleatRibGeo = trackGeo(new THREE.BoxGeometry(0.024, 0.6, 0.024));
  const kimonoLowerRobeGeo = trackGeo(new THREE.CylinderGeometry(0.248, 0.305, 0.84, 16, 1, false));
  kimonoLowerRobeGeo.rotateY(Math.PI);
  kimonoLowerRobeGeo.scale(1.04, 1.0, 0.42);
  const kimonoOverlapFoldGeo = trackGeo(new THREE.BoxGeometry(0.04, 0.82, 0.032));

  // Shared materials for Demon Slayer details
  const crispWhiteCollarMat = getSharedStdMat('#f8fafc', 0.68, 0.02);
  const hollowDarkMat = getSharedStdMat('#0b0c10', 0.96, 0.0);
  const darkStrapMat = getSharedStdMat('#18181b', 0.82, 0.05);
  const metsuTex = trackTex(createMetsuBackKanjiTexture(maxAniso));
  const metsuPlateMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: metsuTex,
      transparent: true,
      alphaTest: 0.15,
      roughness: 0.65,
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  const metsuPlateGeo = trackGeo(new THREE.PlaneGeometry(0.26, 0.26));
  const braidedCordTex = trackTex(createBraidedCordTexture(maxAniso));
  const getSharedBraidedCordMat = (hex: string): THREE.MeshStandardMaterial =>
    trackMat(
      new THREE.MeshStandardMaterial({
        color: hex,
        map: braidedCordTex,
        roughness: 0.62,
        metalness: 0.05,
      })
    );
  const cordAsanohaMat = getSharedBraidedCordMat('#16a34a');
  const cordVillagerMat = getSharedBraidedCordMat('#a8a29e');
  const cordButterflyMat = getSharedBraidedCordMat('#f1f5f9');

  CLOTHING_STORE_OUTFITS.forEach((spec, idx) => {
    const rack = buildWoodenDisplayRack(
      spec.name,
      `${spec.priceCoins} Mon · ${spec.subtitle}`,
      `TRAJE ${idx + 1}/10 · 1º ANDAR`
    );
    rack.position.set(spec.localX, CLOTHING_STORE_FLOOR1_Y, spec.localZ);
    rack.rotation.y = spec.rotY;

    const garment = new THREE.Group();
    garment.position.set(0, 1.97, 0);

    const isKimonoStyle =
      spec.pattern === 'pink_asanoha' ||
      spec.pattern === 'charcoal_villager' ||
      spec.pattern === 'butterfly_medic';
    const isCorpsGakuranStyle = !isKimonoStyle;

    // Omit flat 2D buttons on textured corps torso because we place real sculpted 3D buttons & pockets!
    const fabricTex = trackTex(
      createOutfitFabricTexture(spec, maxAniso, { omitFlatButtons: isCorpsGakuranStyle })
    );
    const topMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: fabricTex,
        roughness: isKimonoStyle ? 0.68 : 0.76,
        metalness: 0.04,
        side: THREE.DoubleSide,
      })
    );
    const obiTex = trackTex(createStoreObiTexture(spec, maxAniso));
    const obiTexMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: obiTex,
        roughness: isKimonoStyle ? 0.62 : 0.56,
        metalness: 0.06,
        side: THREE.DoubleSide,
      })
    );
    const lowerTex = trackTex(
      createPleatedLowerTexture(spec.lowerColor, spec.topAccent, Boolean(spec.isSkirt), maxAniso)
    );
    const lowerMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: lowerTex,
        roughness: 0.78,
        metalness: 0.03,
      })
    );
    const sleeveSolidMat = getSharedStdMat(spec.sleeveColor, 0.76, 0.04);
    const topAccentMat = getSharedStdMat(spec.topAccent, 0.68, 0.08);
    const obiStripeMat = getSharedStdMat(spec.obiStripe, 0.52, 0.14);
    const accentMetalMat = getSharedStdMat(spec.buttonColor, 0.28, 0.72);
    const kyahanWrapMat = getSharedStdMat(
      spec.pattern === 'gakuran_flame'
        ? '#f8fafc'
        : spec.pattern === 'gakuran_water'
        ? '#e2e8f0'
        : spec.obiColor,
      0.78,
      0.04
    );

    // 1. Sculpted Tapered Torso
    const torso = new THREE.Mesh(sculptedTorsoGeo, topMat);
    garment.add(torso);

    // 2. Authentic Collar, Placket, 3D Buttons, Chest Pockets & Back "滅" Emblem
    if (isCorpsGakuranStyle) {
      // Standing Tsume-eri collar + crisp white inner liner + front brass clasp
      const collar = new THREE.Mesh(gakuranCollarGeo, topMat);
      collar.position.set(0, 0.055, 0);
      const whiteRim = new THREE.Mesh(gakuranWhiteRimGeo, crispWhiteCollarMat);
      whiteRim.position.set(0, 0.118, 0);
      const clasp = new THREE.Mesh(gakuranClaspGeo, accentMetalMat);
      clasp.position.set(0, 0.072, 0.094);
      garment.add(collar, whiteRim, clasp);

      // Raised center button placket + 5 gleaming 3D embossed buttons
      const placket = new THREE.Mesh(placketGeo, topAccentMat);
      placket.position.set(0, -0.35, 0.098);
      garment.add(placket);
      for (let b = 0; b < 5; b++) {
        const by = -0.11 - b * 0.12;
        const bz = 0.109 - Math.abs(b - 1.5) * 0.0025;
        const btn = new THREE.Mesh(domeBtnGeo, accentMetalMat);
        btn.position.set(0, by, bz);
        garment.add(btn);
      }

      // Twin tailored 3D breast pockets with beveled top flaps & micro buttons
      [-1, 1].forEach((side) => {
        const px = side * 0.135;
        const pocket = new THREE.Mesh(pocketBodyGeo, topMat);
        pocket.position.set(px, -0.255, 0.09);
        pocket.rotation.y = side * 0.2;
        const flap = new THREE.Mesh(pocketFlapGeo, topAccentMat);
        flap.position.set(px, -0.205, 0.096);
        flap.rotation.y = side * 0.2;
        const pBtn = new THREE.Mesh(smallBtnGeo, accentMetalMat);
        pBtn.position.set(px, -0.215, 0.112);
        garment.add(pocket, flap, pBtn);
      });

      // Continuous seamless lower Gakuran jacket skirt hem below waist belt (zero split flaps)
      const lowerJacketHem = new THREE.Mesh(tunicSkirtHemGeo, topMat);
      lowerJacketHem.position.set(0, -0.82, 0);
      garment.add(lowerJacketHem);

      // Iconic White Calligraphic 「滅」 (Destroy) Kanji Plaque on the upper back!
      const metsuBack = new THREE.Mesh(metsuPlateGeo, metsuPlateMat);
      metsuBack.position.set(0, -0.26, -0.108);
      metsuBack.rotation.y = Math.PI;
      garment.add(metsuBack);

      // Crisp White Corps Leather Belt + Sculpted Metallic Buckle Frame & Prong
      const belt = new THREE.Mesh(corpsBeltGeo, obiTexMat);
      belt.position.set(0, -0.71, 0);
      garment.add(belt);

      const buckleTop = new THREE.Mesh(buckleFrameTopGeo, accentMetalMat);
      buckleTop.position.set(0, -0.66, 0.115);
      const buckleBot = new THREE.Mesh(buckleFrameTopGeo, accentMetalMat);
      buckleBot.position.set(0, -0.76, 0.115);
      const buckleL = new THREE.Mesh(buckleFrameSideGeo, accentMetalMat);
      buckleL.position.set(-0.052, -0.71, 0.115);
      const buckleR = new THREE.Mesh(buckleFrameSideGeo, accentMetalMat);
      buckleR.position.set(0.052, -0.71, 0.115);
      const buckleProng = new THREE.Mesh(buckleProngGeo, accentMetalMat);
      buckleProng.position.set(-0.012, -0.71, 0.118);
      garment.add(buckleTop, buckleBot, buckleL, buckleR, buckleProng);
    } else {
      // Authentic Kimono Crossed Y-Collar (Eri — left over right!) + White Inner Juban Collar
      const collarBack = new THREE.Mesh(gakuranCollarGeo, topAccentMat);
      collarBack.position.set(0, 0.035, -0.01);
      garment.add(collarBack);

      const eriMat =
        spec.pattern === 'pink_asanoha'
          ? getSharedStdMat('#9d2648', 0.72, 0.04)
          : spec.pattern === 'butterfly_medic'
          ? getSharedStdMat('#a78bfa', 0.68, 0.04)
          : getSharedStdMat('#1c1917', 0.82, 0.04);

      // Wearer's LEFT collar (+X on front-facing garment) cleanly overlaps ON TOP of wearer's RIGHT (-X)!
      const eriLeftWearer = new THREE.Mesh(kimonoLapelGeo, eriMat);
      eriLeftWearer.position.set(0.048, -0.155, 0.110);
      eriLeftWearer.rotation.z = -0.34;
      eriLeftWearer.rotation.x = -0.05;
      const eriRightWearer = new THREE.Mesh(kimonoLapelGeo, eriMat);
      eriRightWearer.position.set(-0.056, -0.15, 0.100);
      eriRightWearer.rotation.z = 0.34;
      eriRightWearer.rotation.x = -0.05;

      const jubanL = new THREE.Mesh(kimonoJubanGeo, crispWhiteCollarMat);
      jubanL.position.set(0.038, -0.115, 0.102);
      jubanL.rotation.z = -0.34;
      jubanL.rotation.x = -0.05;
      const jubanR = new THREE.Mesh(kimonoJubanGeo, crispWhiteCollarMat);
      jubanR.position.set(-0.045, -0.11, 0.095);
      jubanR.rotation.z = 0.34;
      jubanR.rotation.x = -0.05;
      garment.add(eriLeftWearer, eriRightWearer, jubanL, jubanR);

      // Wide Patterned Kimono Obi Sash + Sculpted Front 3D Braided Obijime Cord, Knot & Hanging Tails (+Z)
      const obi = new THREE.Mesh(kimonoObiGeo, obiTexMat);
      obi.position.set(0, -0.7, 0);
      const cordMat =
        spec.pattern === 'pink_asanoha'
          ? cordAsanohaMat
          : spec.pattern === 'butterfly_medic'
          ? cordButterflyMat
          : cordVillagerMat;
      const obijime = new THREE.Mesh(obijimeCordGeo, cordMat);
      obijime.position.set(0, -0.7, 0);
      garment.add(obi, obijime);

      // Front Center Braided Knot (Musubi) + Twin Hanging Braided Strands ("trança") on FRONT (+Z) of Obi
      const frontBraidKnot = new THREE.Mesh(frontBraidKnotCoreGeo, cordMat);
      frontBraidKnot.position.set(0, -0.7, 0.126);
      garment.add(frontBraidKnot);
      [-1, 1].forEach((side) => {
        const knotLoop = new THREE.Mesh(frontBraidKnotLoopGeo, cordMat);
        knotLoop.position.set(side * 0.024, -0.698, 0.122);
        knotLoop.rotation.set(0.12, side * 0.22, side * 0.42);
        garment.add(knotLoop);

        const braidTail = new THREE.Mesh(frontBraidTailGeo, cordMat);
        braidTail.position.set(side * 0.018, -0.712, 0.126);
        braidTail.rotation.z = side * 0.16;
        const tipBead = new THREE.Mesh(frontBraidTipBeadGeo, accentMetalMat);
        tipBead.position.set(0, -0.152, 0.004);
        braidTail.add(tipBead);
        garment.add(braidTail);
      });

      // Sculpted Back Obi Sash Fold / Butterfly Bow centered cleanly on -Z back waist (obi fabric only!)
      [-1, 1].forEach((side) => {
        const bowWing = new THREE.Mesh(backObiBowWingGeo, obiTexMat);
        bowWing.position.set(side * 0.085, -0.69, -0.130);
        bowWing.rotation.z = side * 0.24;
        bowWing.rotation.y = -side * 0.18;
        garment.add(bowWing);
      });
      const bowCenter = new THREE.Mesh(backObiCenterFoldGeo, obiTexMat);
      bowCenter.position.set(0, -0.69, -0.144);
      garment.add(bowCenter);
    }

    // 3. Sculpted Sleeves (Tailored Corps / Wide Hanging Tamoto / Sleeveless Sound Hashira Armbands)
    const usePatternOnSleeves =
      spec.pattern === 'pink_asanoha' ||
      spec.pattern === 'butterfly_medic' ||
      spec.pattern === 'charcoal_villager' ||
      spec.pattern === 'mist_loose';
    const sleeveMat = usePatternOnSleeves ? topMat : sleeveSolidMat;

    if (!spec.sleeveless) {
      [-1, 1].forEach((side) => {
        // Rounded shoulder drape cap joining torso to sleeve seamlessly
        const shCap = new THREE.Mesh(shoulderCapGeo, sleeveMat);
        shCap.position.set(side * 0.285, -0.075, 0);
        garment.add(shCap);

        if (spec.wideSleeves) {
          // Smooth gravity-draped wide Kimono / Mist Tamoto sleeves hanging vertically clear of rack posts
          const sGrp = new THREE.Group();
          sGrp.position.set(side * 0.368, -0.405, 0);
          sGrp.rotation.z = side * 0.05;
          const sBody = new THREE.Mesh(sleeveWideBodyGeo, sleeveMat);
          const sRim = new THREE.Mesh(
            sleeveWideRimGeo,
            spec.pattern === 'mist_loose' ? topAccentMat : obiStripeMat
          );
          sRim.position.set(0, -0.318, 0);
          const sHollow = new THREE.Mesh(sleeveWideHollowGeo, hollowDarkMat);
          sHollow.position.set(side * 0.138, 0.04, 0);
          sGrp.add(sBody, sRim, sHollow);
          garment.add(sGrp);
        } else {
          // Tailored Demon Slayer Corps cylindrical sleeves joined flush to shoulder caps
          const sGrp = new THREE.Group();
          sGrp.position.set(side * 0.33, -0.365, 0);
          sGrp.rotation.z = side * 0.09;
          const sTube = new THREE.Mesh(sleeveTailoredGeo, sleeveMat);
          const sCuff = new THREE.Mesh(
            sleeveCuffTrimGeo,
            spec.pattern === 'thunder_trim' || spec.pattern === 'love_floral'
              ? topAccentMat
              : sleeveSolidMat
          );
          sCuff.position.set(0, -0.28, 0);
          const sHollow = new THREE.Mesh(sleeveHollowCapGeo, hollowDarkMat);
          sHollow.position.set(0, -0.312, 0);
          sGrp.add(sTube, sCuff, sHollow);

          if (isCorpsGakuranStyle) {
            const cuffBtn = new THREE.Mesh(smallBtnGeo, accentMetalMat);
            cuffBtn.position.set(side * 0.076, -0.265, 0.01);
            cuffBtn.rotation.y = side * Math.PI * 0.5;
            sGrp.add(cuffBtn);
          }
          garment.add(sGrp);
        }
      });
    } else {
      // Flashy Tengen Uzui Sound Hashira sleeveless gold armhole trims + twin jeweled bicep bands!
      const gemColors = ['#38bdf8', '#f43f5e', '#4ade80'];
      [-1, 1].forEach((side) => {
        const armTrim = new THREE.Mesh(armholeRingGeo, accentMetalMat);
        armTrim.position.set(side * 0.295, -0.12, 0);
        armTrim.rotation.y = Math.PI * 0.5;
        garment.add(armTrim);

        // Twin gleaming gold metallic bicep arm-rings hovering stylishly alongside the display
        [-0.28, -0.35].forEach((by, bi) => {
          const band = new THREE.Mesh(bicepBandGeo, accentMetalMat);
          band.position.set(side * 0.39, by, 0);
          band.rotation.x = Math.PI * 0.5;
          band.rotation.y = side * 0.14;
          garment.add(band);

          const gem = new THREE.Mesh(
            gemStudGeo,
            getSharedStdMat(gemColors[(bi + (side > 0 ? 1 : 0)) % gemColors.length], 0.16, 0.45)
          );
          gem.position.set(side * 0.39, by, 0.088);
          garment.add(gem);
        });
      });
    }

    // 4. Lower Garment: Fluted Pleated Skirt / Wrapped Kimono Robe OR Pleated Hakama + Kyahan Shins
    if (spec.isSkirt) {
      if (isKimonoStyle) {
        // Full-length tailored Japanese Kimono lower robe with front left-over-right overlap fold
        const robeMat =
          spec.pattern === 'pink_asanoha' || spec.pattern === 'butterfly_medic' ? topMat : lowerMat;
        const robe = new THREE.Mesh(kimonoLowerRobeGeo, robeMat);
        robe.position.set(0, -1.16, 0);
        const overlapFold = new THREE.Mesh(kimonoOverlapFoldGeo, topAccentMat);
        overlapFold.position.set(0.06, -1.16, 0.126);
        overlapFold.rotation.z = 0.025;
        garment.add(robe, overlapFold);
      } else {
        // Mitsuri-style Fluted Pleated Anime Corps Skirt with clean upright radial pleats
        const skirt = new THREE.Mesh(pleatedSkirtGeo, lowerMat);
        skirt.position.set(0, -1.1, 0);
        garment.add(skirt);
        for (let pi = 0; pi < 8; pi++) {
          const ang = (pi / 8) * Math.PI * 2;
          const rib = new THREE.Mesh(skirtPleatRibGeo, topAccentMat);
          rib.position.set(Math.sin(ang) * 0.335, -1.1, Math.cos(ang) * 0.150);
          rib.rotation.order = 'YXZ';
          rib.rotation.set(-0.20, ang, 0);
          garment.add(rib);
        }
      }
    } else {
      // Wide-leg Pleated Hakama Trousers tapering cleanly into crisp Kyahan shin-wraps with tie straps!
      [-1, 1].forEach((side) => {
        const lx = side * 0.145;
        const leg = new THREE.Mesh(hakamaLegGeo, lowerMat);
        leg.position.set(lx, -1.07, 0);
        garment.add(leg);

        // Crisp 3D front & back hakama knife-pleat folds
        [-0.035, 0.035].forEach((po) => {
          const pleatF = new THREE.Mesh(hakamaPleatGeo, lowerMat);
          pleatF.position.set(lx + po, -1.07, 0.088);
          const pleatB = new THREE.Mesh(hakamaPleatGeo, lowerMat);
          pleatB.position.set(lx + po, -1.07, -0.088);
          garment.add(pleatF, pleatB);
        });

        // Snug Kyahan shin bindings with twin horizontal binding cords
        const kyahan = new THREE.Mesh(kyahanShinGeo, kyahanWrapMat);
        kyahan.position.set(lx, -1.46, 0);
        garment.add(kyahan);
        [-1.39, -1.46, -1.53].forEach((sy) => {
          const strap = new THREE.Mesh(kyahanStrapGeo, darkStrapMat);
          strap.position.set(lx, sy, 0);
          garment.add(strap);
        });
      });
    }

    rack.add(garment);
    group.add(rack);

    // Register 1st-floor-only OBB collider for this rack
    addObbCollider(worldX + spec.localX, worldZ + spec.localZ, 0.85, 0.52, spec.rotY, 0, 3.2);
  });

  // ===========================================================================
  // 9. UPPER FLOOR (2º ANDAR): 10 DEMON SLAYER-INSPIRED SEAMLESS HAORIS ON HANGERS
  // ===========================================================================
  // Single continuous sculpted Haori coat geometry (zero partitions / zero boxy wing gaps):
  // wraps seamlessly from nape Eri & curved shoulders -> draped chest lapels -> flared A-line coat hem,
  // with integrated contrasting Eri trim & shoulder Katasuberi lining via multi-material groups [outer, lining].
  const buildSeamlessDisplayHaoriBodyGeo = (): THREE.BufferGeometry => {
    const cols = 25;
    const rowProfiles: Array<{
      y: number;
      rx: number;
      rz: number;
      zOff: number;
      thetaGap: number;
    }> = [
      { y: 0.055, rx: 0.158, rz: 0.095, zOff: 0.008, thetaGap: 0.28 },
      { y: 0.015, rx: 0.278, rz: 0.118, zOff: 0.012, thetaGap: 0.31 },
      { y: -0.065, rx: 0.348, rz: 0.128, zOff: 0.016, thetaGap: 0.35 },
      { y: -0.24, rx: 0.358, rz: 0.132, zOff: 0.018, thetaGap: 0.37 },
      { y: -0.46, rx: 0.372, rz: 0.136, zOff: 0.020, thetaGap: 0.39 },
      { y: -0.70, rx: 0.392, rz: 0.144, zOff: 0.022, thetaGap: 0.41 },
      { y: -0.96, rx: 0.416, rz: 0.154, zOff: 0.024, thetaGap: 0.43 },
      { y: -1.24, rx: 0.442, rz: 0.166, zOff: 0.026, thetaGap: 0.45 },
    ];
    const rows = rowProfiles.length;
    const colFracs: number[] = [];
    for (let c = 0; c < cols; c++) {
      if (c === 0) colFracs.push(0.0);
      else if (c === 1) colFracs.push(0.042);
      else if (c === cols - 2) colFracs.push(0.958);
      else if (c === cols - 1) colFracs.push(1.0);
      else colFracs.push(0.042 + ((c - 1) / (cols - 3)) * (0.958 - 0.042));
    }

    const pos: number[] = [];
    const uv: number[] = [];
    for (let r = 0; r < rows; r++) {
      const prof = rowProfiles[r];
      const v = r / (rows - 1);
      const uvV = 1.0 - v;
      const thetaLen = Math.PI * 2 - prof.thetaGap * 2;
      for (let c = 0; c < cols; c++) {
        const u = colFracs[c];
        const theta = prof.thetaGap + u * thetaLen;
        // Soft natural vertical fabric drape folds along back & lower hem
        const fold =
          r >= 3 ? Math.sin(u * Math.PI * 8) * 0.0085 * ((r - 2) / (rows - 3)) : 0;
        const x = Math.sin(theta) * (prof.rx + fold);
        const z = Math.cos(theta) * (prof.rz + fold) + prof.zOff;
        pos.push(x, prof.y, z);
        uv.push(u, uvV);
      }
    }

    const outerIdx: number[] = [];
    const trimIdx: number[] = [];
    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cols - 1; c++) {
        const a = r * cols + c;
        const b = r * cols + (c + 1);
        const d = (r + 1) * cols + c;
        const e = (r + 1) * cols + (c + 1);
        // Slim contrasting Eri lapels (edges) + arched nape Eri band (top row)
        const isTrim = c === 0 || c === cols - 2 || r === 0;
        const dst = isTrim ? trimIdx : outerIdx;
        dst.push(a, d, b, b, d, e);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const allIdx = [...outerIdx, ...trimIdx];
    geo.setIndex(allIdx);
    geo.clearGroups();
    geo.addGroup(0, outerIdx.length, 0);
    geo.addGroup(outerIdx.length, trimIdx.length, 1);
    geo.computeVertexNormals();
    return trackGeo(geo);
  };

  // Sculpted seamless vertical gravity-draped Tamoto sleeve geometry clearing the wooden rack posts cleanly
  const buildSeamlessDisplaySleeveGeo = (side: -1 | 1): THREE.BufferGeometry => {
    const cols = 15;
    const rows = 8;
    const pos: number[] = [];
    const uv: number[] = [];

    for (let r = 0; r < rows; r++) {
      const v = r / (rows - 1);
      const uvV = 1.0 - v;
      // Hang naturally downward from curved shoulder seam (max outer x <= ±0.56m, well inside ±0.595m posts)
      const cx = side * (0.315 + Math.pow(v, 0.7) * 0.12);
      const cy = -0.025 - v * 0.78;
      const cz = 0.012;
      const radX = THREE.MathUtils.lerp(0.086, 0.122, Math.pow(v, 0.6));
      const radZ = THREE.MathUtils.lerp(0.106, 0.082, v);
      for (let c = 0; c < cols; c++) {
        const u = c / (cols - 1);
        const theta = u * Math.PI * 2;
        const x = cx + Math.sin(theta) * radX;
        const z = cz + Math.cos(theta) * radZ;
        pos.push(x, cy, z);
        uv.push(u, uvV);
      }
    }

    const outerIdx: number[] = [];
    const trimIdx: number[] = [];
    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cols - 1; c++) {
        const a = r * cols + c;
        const b = r * cols + (c + 1);
        const d = (r + 1) * cols + c;
        const e = (r + 1) * cols + (c + 1);
        const dst = r === rows - 2 ? trimIdx : outerIdx;
        dst.push(a, d, b, b, d, e);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex([...outerIdx, ...trimIdx]);
    geo.clearGroups();
    geo.addGroup(0, outerIdx.length, 0);
    geo.addGroup(outerIdx.length, trimIdx.length, 1);
    geo.computeVertexNormals();
    return trackGeo(geo);
  };

  const seamlessDisplayHaoriGeo = buildSeamlessDisplayHaoriBodyGeo();
  const seamlessDisplaySleeveLGeo = buildSeamlessDisplaySleeveGeo(-1);
  const seamlessDisplaySleeveRGeo = buildSeamlessDisplaySleeveGeo(1);

  // Subtle curved inner silk nape Katasuberi lining backing the open neck
  const haoriInnerSilkGeo = trackGeo(
    new THREE.CylinderGeometry(0.28, 0.305, 0.34, 14, 1, true, Math.PI * 0.72, Math.PI * 0.56)
  );
  haoriInnerSilkGeo.scale(1.06, 1.0, 0.32);

  // Arched braided Haori-Himo front chest cord + sculpted central bow knot + twin hanging silk tassels
  const haoriCordArcGeo = trackGeo(new THREE.TorusGeometry(0.122, 0.014, 6, 12, Math.PI * 0.85));
  const haoriKnotGeo = trackGeo(new THREE.SphereGeometry(0.034, 8, 8));
  haoriKnotGeo.scale(1.18, 0.88, 0.72);
  const haoriTasselGeo = trackGeo(new THREE.ConeGeometry(0.022, 0.11, 7));

  // Shared Giyu split-bicolor half textures (1 burgundy + 1 Kikko, reused cleanly on sleeves)
  let giyuBurgundyMat: THREE.MeshStandardMaterial | null = null;
  let giyuKikkoMat: THREE.MeshStandardMaterial | null = null;

  CLOTHING_STORE_HAORIS.forEach((spec, idx) => {
    const rack = buildWoodenDisplayRack(
      spec.name,
      `${spec.priceCoins} Mon · ${spec.subtitle}`,
      `HAORI ${idx + 1}/10 · 2º ANDAR`
    );
    rack.position.set(spec.localX, CLOTHING_STORE_FLOOR2_Y, spec.localZ);
    rack.rotation.y = spec.rotY;

    const haori = new THREE.Group();
    haori.position.set(0, 1.97, 0);

    const patTex = trackTex(createHaoriPatternTexture(spec, maxAniso));
    const outerMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: patTex,
        roughness: 0.7,
        metalness: 0.05,
        side: THREE.DoubleSide,
      })
    );
    const liningMat = getSharedStdMat(spec.liningColor, 0.8, 0.03);
    const cordMat = getSharedStdMat(spec.cordColor, 0.5, 0.14);

    // Special Giyu split-bicolor sleeve materials so +X (right) is Burgundy and -X (left) is Kikko seamlessly!
    let leftSideMat: THREE.MeshStandardMaterial = outerMat;
    let rightSideMat: THREE.MeshStandardMaterial = outerMat;
    if (spec.pattern === 'split_bicolor') {
      if (!giyuBurgundyMat) {
        const bTex = trackTex(createSplitHaoriHalfTexture('burgundy', maxAniso));
        giyuBurgundyMat = trackMat(
          new THREE.MeshStandardMaterial({
            map: bTex,
            roughness: 0.7,
            metalness: 0.05,
            side: THREE.DoubleSide,
          })
        );
      }
      if (!giyuKikkoMat) {
        const kTex = trackTex(createSplitHaoriHalfTexture('kikko', maxAniso));
        giyuKikkoMat = trackMat(
          new THREE.MeshStandardMaterial({
            map: kTex,
            roughness: 0.7,
            metalness: 0.05,
            side: THREE.DoubleSide,
          })
        );
      }
      rightSideMat = giyuBurgundyMat;
      leftSideMat = giyuKikkoMat;
    }

    // 1. Single Continuous Seamless Haori Coat Body (back + flared front lapels + nape Eri collar)
    const coatMesh = new THREE.Mesh(seamlessDisplayHaoriGeo, [outerMat, liningMat]);
    haori.add(coatMesh);

    // 2. Soft Inner Katasuberi Silk Upper-Back Lining inside open collar
    const innerSilk = new THREE.Mesh(haoriInnerSilkGeo, liningMat);
    innerSilk.position.set(0, -0.18, 0.018);
    haori.add(innerSilk);

    // 3. Seamless Draped Tamoto Sleeves flowing vertically clear of rack posts
    const sleeveL = new THREE.Mesh(seamlessDisplaySleeveLGeo, [leftSideMat, liningMat]);
    const sleeveR = new THREE.Mesh(seamlessDisplaySleeveRGeo, [rightSideMat, liningMat]);
    haori.add(sleeveL, sleeveR);

    // 4. Arched Braided Haori-Himo Chest Cord + Central Sculpted Bow Knot + Twin Silk Tassels
    const cordArc = new THREE.Mesh(haoriCordArcGeo, cordMat);
    cordArc.position.set(0, -0.34, 0.142);
    cordArc.rotation.z = Math.PI * 1.075;
    const knot = new THREE.Mesh(haoriKnotGeo, cordMat);
    knot.position.set(0, -0.455, 0.148);
    haori.add(cordArc, knot);

    [-1, 1].forEach((side) => {
      const tassel = new THREE.Mesh(haoriTasselGeo, cordMat);
      tassel.position.set(side * 0.032, -0.525, 0.146);
      tassel.rotation.z = side * 0.22;
      haori.add(tassel);
    });

    rack.add(haori);
    group.add(rack);

    // Register 2nd-floor-only OBB collider for this haori rack
    addObbCollider(worldX + spec.localX, worldZ + spec.localZ, 0.88, 0.52, spec.rotY, 3.3, 7.6);
  });

  // ===========================================================================
  // 10. COLLIDERS (FLOOR-AWARE MIN-Y / MAX-Y) & RAIN ROOF VOLUME
  // ===========================================================================
  // Exterior walls spanning both floors (minY: 0, maxY: 8.5)
  addObbCollider(worldX, worldZ - CLOTHING_STORE_HALF_D, CLOTHING_STORE_HALF_W + 0.15, 0.25, 0, 0, 8.5);
  addObbCollider(worldX - CLOTHING_STORE_HALF_W, worldZ, 0.25, CLOTHING_STORE_HALF_D + 0.15, 0, 0, 8.5);
  addObbCollider(worldX + CLOTHING_STORE_HALF_W, worldZ, 0.25, CLOTHING_STORE_HALF_D + 0.15, 0, 0, 8.5);
  // Front South wall left & right of 5.4m entrance
  addObbCollider(worldX - sideWingCenterX, worldZ + CLOTHING_STORE_HALF_D, sideWingW * 0.5 + 0.1, 0.25, 0, 0, 8.5);
  addObbCollider(worldX + sideWingCenterX, worldZ + CLOTHING_STORE_HALF_D, sideWingW * 0.5 + 0.1, 0.25, 0, 0, 8.5);
  // 2nd-floor front wall across the entrance width (blocks walking out the 2nd-floor window!)
  addObbCollider(worldX, worldZ + CLOTHING_STORE_HALF_D, DOOR_HALF + 0.2, 0.25, 0, 3.3, 8.5);
  // Interior stairwell divider wall (separates 1st floor from under-stair bulk & forms 2nd-floor side railing)
  addObbCollider(
    worldX + STAIR_MIN_X - 0.08,
    worldZ + (STAIR_BOTTOM_Z + STAIR_TOP_Z) * 0.5,
    0.2,
    stairSpanZ * 0.5 + 0.15,
    0,
    0,
    6.2
  );
  // 2nd-floor South stairwell guard railing (keeps player from stepping into stairwell drop)
  addObbCollider(worldX + 9.45, worldZ + STAIR_BOTTOM_Z + 0.12, 2.35, 0.2, 0, 3.3, 6.2);

  // Register rain roof so storms never rain inside either floor!
  registerRainRoof(
    worldX,
    worldZ,
    CLOTHING_STORE_HALF_W + 1.1,
    CLOTHING_STORE_HALF_D + 1.1,
    0,
    0,
    7.65,
    11.0
  );

  // Batch all static architecture, stair steps, display racks, hangers, silk bolts & garment pieces
  // sharing materials into merged BufferGeometries (~520 draw calls -> ~45 draw calls inside Vila Nishijin!)
  const batchedStoreGeos = batchStaticGroupByMaterial(group, true);
  for (let bi = 0; bi < batchedStoreGeos.length; bi++) {
    ownedGeos.push(batchedStoreGeos[bi]);
  }

  const counterNpcPos = new THREE.Vector3(
    worldX + COUNTER_X,
    CLOTHING_STORE_FLOOR1_Y,
    worldZ + COUNTER_Z - 1.05
  );
  const counterInteractPos = new THREE.Vector3(
    worldX + COUNTER_X,
    CLOTHING_STORE_FLOOR1_Y,
    worldZ + COUNTER_Z + 1.15
  );

  return {
    group,
    counterNpcPos,
    counterNpcRotY: 0, // Facing South (+Z) toward entering customers
    counterInteractPos,
    dispose: () => {
      ownedGeos.forEach((g) => g.dispose());
      ownedMats.forEach((m) => m.dispose());
      ownedTexs.forEach((t) => t.dispose());
    },
  };
}
