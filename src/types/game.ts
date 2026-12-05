export type ScreenPhase = 'title' | 'hub' | 'world';

export type BreathingStyleId = string;

export type HubTab =
  | 'status'
  | 'inventario'
  | 'estatisticas'
  | 'configuracoes'
  | 'respiracao'
  | 'guia';

export type AttributeKey =
  | 'kenjutsu'
  | 'vitality'
  | 'stamina'
  | 'breathing'
  | 'regeneration'
  | 'defense'
  | 'speed'
  | 'jump'
  | 'strength';

export interface AttributeProgress {
  key: AttributeKey;
  name: string;
  subtitle: string;
  description: string;
  howToTrain: string;
  level: number;
  currentExp: number;
  nextLevelExp: number;
  unitLabel: string;
  bonusPerLevel: number;
  baseValue: number;
}

export type VillagerClothingId =
  | 'villager_charcoal_tanjiro'
  | 'villager_indigo_samue'
  | 'villager_hemp_linen'
  | 'villager_bamboo_yukata'
  | 'villager_cedar_woodcutter'
  | 'villager_merchant_amber'
  | 'villager_blacksmith_apron'
  | 'villager_crimson_festival'
  | 'villager_mountain_slate'
  | 'villager_herbalist_sage'
  | 'villager_night_watch'
  | 'villager_plum_traveler';

export type HairStyleId =
  | 'anime_sun_breath_spiky'
  | 'anime_thunder_bolt_crop'
  | 'anime_water_calm_ponytail'
  | 'anime_flame_lion_mane'
  | 'anime_beast_wild_layered'
  | 'anime_butterfly_yakaimaki'
  | 'anime_mist_hime_cascade'
  | 'anime_love_triple_braids'
  | 'anime_wind_typhoon_spikes'
  | 'anime_serpent_asym_waves'
  | 'anime_sound_flamboyant_tie'
  | 'anime_flower_side_ponytail'
  | 'anime_nezuko_wavy_long'
  | 'anime_yoriichi_sun_mane'
  | 'anime_shadow_monarch_part'
  | 'anime_six_eyes_spiky_crown'
  | 'anime_samurai_topknot_taisho'
  | 'anime_twin_tails_butterfly';

export type AnimeFaceId =
  | 'face_01_determined'
  | 'face_02_serene_water'
  | 'face_03_fierce_wind'
  | 'face_04_blazing_spirit'
  | 'face_05_mist_dreamer'
  | 'face_06_gentle_smile'
  | 'face_07_sharp_viper'
  | 'face_08_thunder_focus'
  | 'face_09_cheek_scar'
  | 'face_10_brow_scar'
  | 'face_11_birthmark_slayer'
  | 'face_12_stoic_veteran'
  | 'face_13_youthful_bright'
  | 'face_14_crimson_intensity'
  | 'face_15_bandaged_bridge'
  | 'face_16_mountain_freckles'
  | 'face_17_half_smirk'
  | 'face_18_calm_meditation'
  | 'face_19_wild_fang'
  | 'face_20_noble_composed'
  | 'face_21_shadow_gaze'
  | 'face_22_unyielding_grit';

export type AnimeEyeStyleId =
  | 'round_kind' // 01. Tanjiro Kamado (Olhos amplos e bondosos Ufotable)
  | 'blaze_wide' // 02. Kyojuro Rengoku (Olhos de Chama radiantes com anéis concêntricos)
  | 'serene_half' // 03. Giyu Tomioka / Muichiro (Pálpebras serenas da Água/Névoa)
  | 'sharp_angled' // 04. Sanemi / Inosuke (Olhar angular feroz com pupila afiada)
  | 'narrow_focused' // 05. Obanai Iguro (Olhar estreito de Serpente e cílios afiados)
  | 'shinobu_compound' // 06. Shinobu Kocho (Olhos compostos da Borboleta sem pupila aparente)
  | 'zenitsu_droopy' // 07. Zenitsu Agatsuma (Canto externo caído expressivo da Respiração do Trovão)
  | 'mitsuri_lashes' // 08. Mitsuri Kanroji / Nezuko (Olhos grandes brilhantes com cílios longos e pinta de beleza)
  | 'yoriichi_solemn' // 09. Yoriichi Tsugikuni (Olhar ancestral solene do Sol)
  | 'tengen_flashy' // 10. Tengen Uzui (Olhar audacioso com pintura festiva carmesim ao redor do olho)
  | 'gyomei_blind' // 11. Gyomei Himejima (Olhos brancos espirituais do Hashira da Rocha)
  | 'kanao_floral'; // 12. Kanao Tsuyuri (Olhos suaves de Flor com gradiente cristalino lilás/luminoso)

export type AnimeBrowStyleId =
  | 'determined' // 01. Tanjiro Kamado (Sobrancelha firme e arqueada com determinação)
  | 'thick_flame' // 02. Kyojuro Rengoku (Sobrancelha espessa bifurcada em ponta de chama)
  | 'fierce' // 03. Sanemi / Inosuke (Sobrancelha agressiva inclinada de combate)
  | 'gentle' // 04. Nezuko / Kanao (Sobrancelha arqueada suave e acolhedora)
  | 'calm' // 05. Giyu / Muichiro (Sobrancelha reta e tranquila como água parada)
  | 'mitsuri_oval' // 06. Mitsuri Kanroji (Sobrancelhas curtas arredondadas estilo nobreza Heian / Hikimayu)
  | 'zenitsu_bolt' // 07. Zenitsu Agatsuma (Sobrancelha grossa com quebra angular de raio)
  | 'shinobu_thin' // 08. Shinobu Kocho (Sobrancelha fina e delicada caligráfica)
  | 'tengen_notched' // 09. Tengen Uzui (Sobrancelha espessa com talho de batalha)
  | 'yoriichi_noble'; // 10. Yoriichi Tsugikuni (Sobrancelha longa, clássica e solene)

export type AnimeNoseStyleId =
  | 'classic_ufotable' // 01. Tanjiro Kamado (Sombra triangular clássica Ufotable e dorso equilibrado)
  | 'sharp_aquiline' // 02. Rengoku / Giyu (Ponte nasal afiada e angulosa de Hashira)
  | 'delicate_button' // 03. Nezuko / Shinobu / Kanao (Nariz pequeno, delicado e suave)
  | 'broad_warrior' // 04. Gyomei / Uzui (Nariz mais largo e marcado de guerreiro)
  | 'upturned_youth' // 05. Zenitsu / Muichiro (Nariz jovem levemente arrebitado com brilho na ponta)
  | 'scarred_bridge' // 06. Sanemi / Genya (Ponte nasal marcada com cicatriz transversal de combate)
  | 'bandaged_taisho' // 07. Aprendiz de Dojo (Nariz com curativo de treino no dorso)
  | 'noble_straight'; // 08. Yoriichi / Kagaya (Ponte nasal reta e alongada tradicional)

export type AnimeMouthStyleId =
  | 'confident' // 01. Tanjiro Kamado (Sorriso confiante e determinado)
  | 'gentle_smile' // 02. Shinobu / Kanao (Sorriso sereno e acolhedor)
  | 'serious' // 03. Giyu / Muichiro (Linha labial firme e estoica)
  | 'smirk' // 04. Tengen / Sanemi (Sorriso audacioso de canto de boca)
  | 'grit_fang' // 05. Inosuke / Genya (Sorriso selvagem com presa canina aparente)
  | 'rengoku_grin' // 06. Kyojuro Rengoku (Sorriso aberto radiante e entusiasmado "Umai!")
  | 'nezuko_bamboo' // 07. Nezuko Kamado (Mordaça tradicional de bambu verde amarrada com fita vermelha)
  | 'battle_shout' // 08. Respiração Total (Boca aberta em grito de concentração de combate)
  | 'zenitsu_wavy' // 09. Zenitsu Agatsuma (Boca ondulada nervosa/expressiva)
  | 'cat_smile'; // 10. Mitsuri / Nezuko Chibi (Sorriso felino delicado em duplo arco)

export type AnimeSpecialMarkId =
  | 'none'
  | 'forehead_scar'
  | 'cheek_scar'
  | 'brow_scar'
  | 'nose_bandage'
  | 'freckles'
  | 'flame_mark'
  | 'under_eye_lines';

export type RuinRank =
  | 'E'
  | 'D'
  | 'D+'
  | 'C'
  | 'C+'
  | 'B'
  | 'B+'
  | 'A'
  | 'A+'
  | 'S'
  | 'S+'
  | 'SS'
  | 'SS+'
  | 'SSS'
  | 'SSS+'
  | 'EX';

export type RuinEquipmentId =
  | 'katana_thunder_ruin'
  | 'katana_flame_ruin'
  | 'katana_water_ruin'
  | 'katana_black_ruin'
  | 'outfit_flames_ruin';

export type EquippedWeaponId =
  | 'none'
  | 'katana_bamboo'
  | 'katana_wood'
  | 'katana_iron'
  | 'katana_steel'
  | 'katana_nichirin_slayer'
  | 'katana_thunder_ruin'
  | 'katana_flame_ruin'
  | 'katana_water_ruin'
  | 'katana_black_ruin'
  | 'axe_woodcutter';

// Kept for backward compatibility with older saves
export type HaoriStyleId = VillagerClothingId;

export interface CharacterAppearance {
  clothingStyle: VillagerClothingId;
  storeOutfitId?: string | null;
  storeHaoriId?: string | null;
  hairStyle: HairStyleId;
  faceStyle: AnimeFaceId;
  eyeStyle?: AnimeEyeStyleId;
  browStyle?: AnimeBrowStyleId;
  noseStyle?: AnimeNoseStyleId;
  mouthStyle?: AnimeMouthStyleId;
  specialMark?: AnimeSpecialMarkId;
  hairColor: string;
  eyeColor: string;
  skinTone?: string;
}

export type KatanaWeaponId = Exclude<EquippedWeaponId, 'none' | 'axe_woodcutter'>;

export type KatanaBladeMold =
  | 'shinai_staves'
  | 'wide_bokken'
  | 'standard_uchigatana'
  | 'slender_tachi'
  | 'serrated_lightning'
  | 'broad_flame_odachi'
  | 'wave_flowing';

export type KatanaHamonPattern =
  | 'none_bamboo'
  | 'wood_grain'
  | 'suguha'
  | 'gunome_midare'
  | 'choji_midare'
  | 'notare'
  | 'lightning_zag'
  | 'flame_lick'
  | 'water_flow';

export type KatanaTsubaStyle =
  | 'round_leather'
  | 'mokko_clover'
  | 'hexagon_forged'
  | 'sakura_imperial'
  | 'lightning_wheel'
  | 'flame_ring'
  | 'water_crest';

export type KatanaHiltWrapStyle =
  | 'shinai_leather'
  | 'silk_diamond'
  | 'ribbed_cord'
  | 'crossed_spiral';

export type KatanaScabbardPattern =
  | 'rattan_bands'
  | 'carved_oak_emerald'
  | 'obsidian_crimson_rings'
  | 'urushi_gold_makie'
  | 'thunder_cloud_indigo'
  | 'flame_lacquer_crimson'
  | 'water_seigaiha_blue';

export type KatanaSayaProfile =
  | 'straight_bamboo'
  | 'curved_oak'
  | 'hex_ribbons'
  | 'tachi_imperial'
  | 'bolt_sheath'
  | 'ember_wide_sheath'
  | 'wave_slender_sheath';

export interface KatanaProceduralSpec {
  // Dimensional / Geometry parameters
  bladeMold: KatanaBladeMold;
  sayaProfile: KatanaSayaProfile;
  bladeLength: number; // 3D length in meters (drives procedural ExtrudeGeometry & SVG proportion)
  bladeLengthCm: number; // Nagasa display length in cm
  bladeWidth: number; // spine-to-edge width in meters
  bladeThickness: number; // blade extrusion depth in meters
  bladeCurvature: number; // Sori curve intensity in meters (0 = straight)
  tipLengthFraction: number; // Kissaki tip proportion (0.06..0.15)
  isBundledStaves: boolean; // true for 4-stave Shinai bundle
  hiltLength: number; // Tsuka length in meters

  // Surface / Blade & Hamon parameters
  hamonPattern: KatanaHamonPattern;
  hamonLabel: string;
  hamonAmplitude: number;
  hamonFrequency: number;
  hamonHighlightHex: string;
  spineColorHex: string;
  midBodyColorHex: string;
  edgeColorHex: string;
  boHiColorHex: string | null;
  hasKanjiEngraving: boolean;
  bladeMeiKanji?: string; // Authentic chiseled swordsmith / relic Mei inscription on rare blades
  bladeMeiInlayHex?: string; // Kinzogan (gold) / Ginzogan (silver) metallic inlay color for the Mei
  bladeMeiSealKanji?: string; // Traditional Kao / square forge seal stamp below the Mei
  bladeRoughness: number;
  bladeMetalness: number;

  // Hilt / Tsuka-ito parameters
  hiltWrapStyle: KatanaHiltWrapStyle;
  hiltWrapLabel: string;
  hiltWrapColorHex: string;
  samegawaColorHex: string;
  fittingsColorHex: string;
  fittingsRoughness: number;
  fittingsMetalness: number;
  menukiGoldHex: string;
  hasPommelRing: boolean;
  hasHabakiCollar: boolean;

  // Tsuba (Guard) parameters
  tsubaStyle: KatanaTsubaStyle;
  tsubaLabel: string;
  tsubaPrimaryHex: string;
  tsubaAccentHex: string;
  tsubaRadius: number;
  tsubaRoughness: number;
  tsubaMetalness: number;
  tsubaJewelHex: string | null;

  // Scabbard (Saya) & Trail parameters
  scabbardPattern: KatanaScabbardPattern;
  scabbardPrimaryHex: string;
  scabbardAccentHex: string;
  scabbardRoughness: number;
  scabbardMetalness: number;
  sageoColorHex: string;
  slashTrailColorHex: string;
  bladeAura?: 'thunder' | 'flame_taisho' | 'water_contour' | 'abyss_black';
}

export interface VillageWeaponInfo {
  id: Exclude<EquippedWeaponId, 'none'>;
  name: string;
  subtitle: string;
  priceCoins: number;
  damageBonus: number;
  trainingExpMultiplier: number; // e.g., 1.5 for Bamboo Katana (+50% XP)
  combatExpMultiplier: number;
  bladeColorHex: string;
  hiltColorHex: string;
  isMetallic: boolean;
  description: string;
  badgeText: string;
  proceduralSpec?: KatanaProceduralSpec;
}

export const VILLAGE_WEAPONS: VillageWeaponInfo[] = [
  {
    id: 'katana_bamboo',
    name: 'Katana de Bambu (Shinai)',
    subtitle: 'Espada de Treinamento da Vila',
    priceCoins: 50,
    damageBonus: 4,
    trainingExpMultiplier: 1.5, // +50% XP on training!
    combatExpMultiplier: 1.0,
    bladeColorHex: '#ecc673',
    hiltColorHex: '#f5efe0',
    isMetallic: false,
    description:
      'Feita de tiras de bambu flexível amarradas com couro. Causa pouco dano real contra Onis, mas concede +50% a mais de EXP ao treinar esgrima!',
    badgeText: '+50% EXP de Treino · +4 Dano',
    proceduralSpec: {
      bladeMold: 'shinai_staves',
      sayaProfile: 'straight_bamboo',
      bladeLength: 1.04,
      bladeLengthCm: 66,
      bladeWidth: 0.03,
      bladeThickness: 0.015,
      bladeCurvature: 0,
      tipLengthFraction: 0.055,
      isBundledStaves: true,
      hiltLength: 0.27,
      hamonPattern: 'none_bamboo',
      hamonLabel: 'Nós de Bambu',
      hamonAmplitude: 0,
      hamonFrequency: 0,
      hamonHighlightHex: '#fef3c7',
      spineColorHex: '#b57e2e',
      midBodyColorHex: '#e8be66',
      edgeColorHex: '#f7df99',
      boHiColorHex: null,
      hasKanjiEngraving: false,
      bladeRoughness: 0.56,
      bladeMetalness: 0.04,
      hiltWrapStyle: 'shinai_leather',
      hiltWrapLabel: 'Couro Marfim',
      hiltWrapColorHex: '#f5efe0',
      samegawaColorHex: '#f5efe0',
      fittingsColorHex: '#7c4a21',
      fittingsRoughness: 0.52,
      fittingsMetalness: 0.18,
      menukiGoldHex: '#991b1b',
      hasPommelRing: false,
      hasHabakiCollar: false,
      tsubaStyle: 'round_leather',
      tsubaLabel: 'Disco de Couro',
      tsubaPrimaryHex: '#9b6b33',
      tsubaAccentHex: '#f5efe0',
      tsubaRadius: 0.054,
      tsubaRoughness: 0.68,
      tsubaMetalness: 0.05,
      tsubaJewelHex: null,
      scabbardPattern: 'rattan_bands',
      scabbardPrimaryHex: '#c49547',
      scabbardAccentHex: '#5c3a16',
      scabbardRoughness: 0.52,
      scabbardMetalness: 0.06,
      sageoColorHex: '#4d7c0f',
      slashTrailColorHex: '#fde68a',
    },
  },
  {
    id: 'katana_wood',
    name: 'Katana de Madeira (Bokken)',
    subtitle: 'Carvalho Vermelho Entalhado',
    priceCoins: 110,
    damageBonus: 9,
    trainingExpMultiplier: 1.15,
    combatExpMultiplier: 1.05,
    bladeColorHex: '#a83c17',
    hiltColorHex: '#059669',
    isMetallic: false,
    description:
      'Espada sólida de madeira de carvalho da montanha. Mais pesada que o bambu, caleja os músculos e oferece bom impacto em bonecos e defesa.',
    badgeText: '+15% EXP Treino · +9 Dano',
    proceduralSpec: {
      bladeMold: 'wide_bokken',
      sayaProfile: 'curved_oak',
      bladeLength: 1.09,
      bladeLengthCm: 70,
      bladeWidth: 0.043,
      bladeThickness: 0.017,
      bladeCurvature: 0.022,
      tipLengthFraction: 0.065,
      isBundledStaves: false,
      hiltLength: 0.278,
      hamonPattern: 'wood_grain',
      hamonLabel: 'Veios de Carvalho',
      hamonAmplitude: 0.45,
      hamonFrequency: 0.06,
      hamonHighlightHex: '#f6b266',
      spineColorHex: '#4a1608',
      midBodyColorHex: '#a83c17',
      edgeColorHex: '#e89b5a',
      boHiColorHex: null,
      hasKanjiEngraving: false,
      bladeRoughness: 0.42,
      bladeMetalness: 0.06,
      hiltWrapStyle: 'ribbed_cord',
      hiltWrapLabel: 'Corda Esmeralda',
      hiltWrapColorHex: '#059669',
      samegawaColorHex: '#f5e6d3',
      fittingsColorHex: '#b45309',
      fittingsRoughness: 0.36,
      fittingsMetalness: 0.5,
      menukiGoldHex: '#b45309',
      hasPommelRing: false,
      hasHabakiCollar: false,
      tsubaStyle: 'mokko_clover',
      tsubaLabel: 'Mokko 4 Lobos',
      tsubaPrimaryHex: '#6b2010',
      tsubaAccentHex: '#10b981',
      tsubaRadius: 0.062,
      tsubaRoughness: 0.46,
      tsubaMetalness: 0.12,
      tsubaJewelHex: null,
      scabbardPattern: 'carved_oak_emerald',
      scabbardPrimaryHex: '#7f2810',
      scabbardAccentHex: '#065f46',
      scabbardRoughness: 0.36,
      scabbardMetalness: 0.1,
      sageoColorHex: '#059669',
      slashTrailColorHex: '#f59e0b',
    },
  },
  {
    id: 'katana_iron',
    name: 'Katana de Ferro Forjado',
    subtitle: 'Lâmina da Forja da Vila',
    priceCoins: 240,
    damageBonus: 17,
    trainingExpMultiplier: 1.0,
    combatExpMultiplier: 1.15,
    bladeColorHex: '#d6d3d1',
    hiltColorHex: '#18181b',
    isMetallic: true,
    description:
      'Katana metálica tradicional forjada com minério de ferro local. Possui fio verdadeiro para defender a vila contra Onis durante a noite.',
    badgeText: 'Lâmina Afiada · +17 Dano',
    proceduralSpec: {
      bladeMold: 'standard_uchigatana',
      sayaProfile: 'hex_ribbons',
      bladeLength: 1.16,
      bladeLengthCm: 74,
      bladeWidth: 0.031,
      bladeThickness: 0.0075,
      bladeCurvature: 0.034,
      tipLengthFraction: 0.08,
      isBundledStaves: false,
      hiltLength: 0.285,
      hamonPattern: 'gunome_midare',
      hamonLabel: 'Gunome-Midare',
      hamonAmplitude: 0.9,
      hamonFrequency: 0.14,
      hamonHighlightHex: '#e5e7eb',
      spineColorHex: '#262321',
      midBodyColorHex: '#78716c',
      edgeColorHex: '#f8fafc',
      boHiColorHex: '#dc2626',
      hasKanjiEngraving: false,
      bladeRoughness: 0.28,
      bladeMetalness: 0.42,
      hiltWrapStyle: 'silk_diamond',
      hiltWrapLabel: 'Seda Ônix · Carmesim',
      hiltWrapColorHex: '#18181b',
      samegawaColorHex: '#dc2626',
      fittingsColorHex: '#d97706',
      fittingsRoughness: 0.28,
      fittingsMetalness: 0.56,
      menukiGoldHex: '#d97706',
      hasPommelRing: false,
      hasHabakiCollar: true,
      tsubaStyle: 'hexagon_forged',
      tsubaLabel: 'Hexágono Forjado',
      tsubaPrimaryHex: '#18181b',
      tsubaAccentHex: '#d97706',
      tsubaRadius: 0.067,
      tsubaRoughness: 0.3,
      tsubaMetalness: 0.48,
      tsubaJewelHex: null,
      scabbardPattern: 'obsidian_crimson_rings',
      scabbardPrimaryHex: '#121215',
      scabbardAccentHex: '#dc2626',
      scabbardRoughness: 0.2,
      scabbardMetalness: 0.16,
      sageoColorHex: '#dc2626',
      slashTrailColorHex: '#f8fafc',
    },
  },
  {
    id: 'katana_steel',
    name: 'Katana de Aço Tamahagane',
    subtitle: 'Obra-Prima do Ferreiro Local',
    priceCoins: 460,
    damageBonus: 28,
    trainingExpMultiplier: 1.05,
    combatExpMultiplier: 1.25,
    bladeColorHex: '#f8fafc',
    hiltColorHex: '#991b1b',
    isMetallic: true,
    description:
      'Forjada em aço carbono dobrado de altíssima pureza. A lâmina mais letal que um habitante pode adquirir antes do Exame da Seleção Final.',
    badgeText: 'Alto Impacto · +28 Dano',
    proceduralSpec: {
      bladeMold: 'slender_tachi',
      sayaProfile: 'tachi_imperial',
      bladeLength: 1.27,
      bladeLengthCm: 81,
      bladeWidth: 0.032,
      bladeThickness: 0.008,
      bladeCurvature: 0.066,
      tipLengthFraction: 0.115,
      isBundledStaves: false,
      hiltLength: 0.305,
      hamonPattern: 'choji_midare',
      hamonLabel: 'Choji-Midare',
      hamonAmplitude: 1.2,
      hamonFrequency: 0.095,
      hamonHighlightHex: '#fde68a',
      spineColorHex: '#252834',
      midBodyColorHex: '#94a3b8',
      edgeColorHex: '#ffffff',
      boHiColorHex: '#f59e0b',
      hasKanjiEngraving: true,
      bladeMeiKanji: '玉鋼鍛',
      bladeMeiInlayHex: '#fde68a',
      bladeMeiSealKanji: '匠',
      bladeRoughness: 0.2,
      bladeMetalness: 0.5,
      hiltWrapStyle: 'silk_diamond',
      hiltWrapLabel: 'Seda Imperial · Marfim',
      hiltWrapColorHex: '#991b1b',
      samegawaColorHex: '#f8fafc',
      fittingsColorHex: '#f5b841',
      fittingsRoughness: 0.22,
      fittingsMetalness: 0.62,
      menukiGoldHex: '#fbbf24',
      hasPommelRing: true,
      hasHabakiCollar: true,
      tsubaStyle: 'sakura_imperial',
      tsubaLabel: 'Sakura 8 Pétalas',
      tsubaPrimaryHex: '#6b0f1a',
      tsubaAccentHex: '#fbbf24',
      tsubaRadius: 0.071,
      tsubaRoughness: 0.22,
      tsubaMetalness: 0.52,
      tsubaJewelHex: '#e11d48',
      scabbardPattern: 'urushi_gold_makie',
      scabbardPrimaryHex: '#4c0519',
      scabbardAccentHex: '#fbbf24',
      scabbardRoughness: 0.16,
      scabbardMetalness: 0.22,
      sageoColorHex: '#f59e0b',
      slashTrailColorHex: '#fef3c7',
    },
  },
  {
    id: 'axe_woodcutter',
    name: 'Machado de Lenhador Taisho (Ono)',
    subtitle: 'Ferramenta Pesada de Corte de Madeira',
    priceCoins: 0,
    damageBonus: 2,
    trainingExpMultiplier: 1.0,
    combatExpMultiplier: 1.0,
    bladeColorHex: '#64748b',
    hiltColorHex: '#78350f',
    isMetallic: true,
    description:
      'Machado robusto concedido pelo lenhador Saburo em Okutama para cortar árvores e abastecer os fornos da vila.',
    badgeText: 'Corta Madeira · +2 Dano',
  },
];

export const RUIN_SPECIAL_WEAPONS: VillageWeaponInfo[] = [
  {
    id: 'katana_thunder_ruin',
    name: 'Katana do Trovão (Raikōjin)',
    subtitle: 'Relíquia Elemental · Aura de Relâmpagos',
    priceCoins: 0,
    damageBonus: 42,
    trainingExpMultiplier: 1.15,
    combatExpMultiplier: 1.38,
    bladeColorHex: '#fde047',
    hiltColorHex: '#eab308',
    isMetallic: true,
    description:
      'Lâmina ancestral serrilhada em aço relampejante das Ruínas Raiko. Envolta por uma aura solta de trovões elétricos, acelera o deslocamento e amplifica golpes críticos.',
    badgeText: 'Base +42 Dano · +12% Vel. · +14% Crítico · Aura Trovão',
    proceduralSpec: {
      bladeMold: 'serrated_lightning',
      sayaProfile: 'bolt_sheath',
      bladeLength: 1.35,
      bladeLengthCm: 86,
      bladeWidth: 0.036,
      bladeThickness: 0.0086,
      bladeCurvature: 0.044,
      tipLengthFraction: 0.135,
      isBundledStaves: false,
      hiltLength: 0.315,
      hamonPattern: 'lightning_zag',
      hamonLabel: 'Zigue-Zague Raikō',
      hamonAmplitude: 1.5,
      hamonFrequency: 0.16,
      hamonHighlightHex: '#fef08a',
      spineColorHex: '#0f172a',
      midBodyColorHex: '#eab308',
      edgeColorHex: '#e0f2fe',
      boHiColorHex: '#38bdf8',
      hasKanjiEngraving: true,
      bladeMeiKanji: '雷光神',
      bladeMeiInlayHex: '#fde047',
      bladeMeiSealKanji: '雷',
      bladeRoughness: 0.13,
      bladeMetalness: 0.68,
      hiltWrapStyle: 'crossed_spiral',
      hiltWrapLabel: 'Espiral Âmbar & Índigo',
      hiltWrapColorHex: '#fde047',
      samegawaColorHex: '#0f172a',
      fittingsColorHex: '#fbbf24',
      fittingsRoughness: 0.16,
      fittingsMetalness: 0.74,
      menukiGoldHex: '#38bdf8',
      hasPommelRing: true,
      hasHabakiCollar: true,
      tsubaStyle: 'lightning_wheel',
      tsubaLabel: 'Roda Relâmpago 4 Pontas',
      tsubaPrimaryHex: '#0f172a',
      tsubaAccentHex: '#fde047',
      tsubaRadius: 0.076,
      tsubaRoughness: 0.18,
      tsubaMetalness: 0.7,
      tsubaJewelHex: '#38bdf8',
      scabbardPattern: 'thunder_cloud_indigo',
      scabbardPrimaryHex: '#0f172a',
      scabbardAccentHex: '#facc15',
      scabbardRoughness: 0.14,
      scabbardMetalness: 0.32,
      sageoColorHex: '#fde047',
      slashTrailColorHex: '#fde047',
      bladeAura: 'thunder',
    },
  },
  {
    id: 'katana_flame_ruin',
    name: 'Katana das Chamas (Kagutsuchi)',
    subtitle: 'Relíquia Elemental · Aura Taishō Contornada',
    priceCoins: 0,
    damageBonus: 48,
    trainingExpMultiplier: 1.12,
    combatExpMultiplier: 1.4,
    bladeColorHex: '#fb923c',
    hiltColorHex: '#991b1b',
    isMetallic: true,
    description:
      'Espada larga escarlate resgatada dos baús da Ruína Raiko. Sua lâmina arde com aura volumosa de chamas em pintura tradicional Taishō, elevando o dano pesado.',
    badgeText: 'Base +48 Dano · +22% Golpe Pesado · Aura Chamas Taishō',
    proceduralSpec: {
      bladeMold: 'broad_flame_odachi',
      sayaProfile: 'ember_wide_sheath',
      bladeLength: 1.39,
      bladeLengthCm: 89,
      bladeWidth: 0.047,
      bladeThickness: 0.0105,
      bladeCurvature: 0.078,
      tipLengthFraction: 0.145,
      isBundledStaves: false,
      hiltLength: 0.335,
      hamonPattern: 'flame_lick',
      hamonLabel: 'Labareda Taishō',
      hamonAmplitude: 1.55,
      hamonFrequency: 0.11,
      hamonHighlightHex: '#fef08a',
      spineColorHex: '#23060a',
      midBodyColorHex: '#dc2626',
      edgeColorHex: '#fed7aa',
      boHiColorHex: '#f97316',
      hasKanjiEngraving: true,
      bladeMeiKanji: '迦具土',
      bladeMeiInlayHex: '#fef08a',
      bladeMeiSealKanji: '炎',
      bladeRoughness: 0.15,
      bladeMetalness: 0.58,
      hiltWrapStyle: 'ribbed_cord',
      hiltWrapLabel: 'Cordão Brasa & Marfim',
      hiltWrapColorHex: '#f8fafc',
      samegawaColorHex: '#b91c1c',
      fittingsColorHex: '#f59e0b',
      fittingsRoughness: 0.18,
      fittingsMetalness: 0.72,
      menukiGoldHex: '#facc15',
      hasPommelRing: true,
      hasHabakiCollar: true,
      tsubaStyle: 'flame_ring',
      tsubaLabel: 'Anel Solar de Chamas',
      tsubaPrimaryHex: '#7f1d1d',
      tsubaAccentHex: '#fbbf24',
      tsubaRadius: 0.08,
      tsubaRoughness: 0.18,
      tsubaMetalness: 0.65,
      tsubaJewelHex: '#f97316',
      scabbardPattern: 'flame_lacquer_crimson',
      scabbardPrimaryHex: '#23060a',
      scabbardAccentHex: '#f97316',
      scabbardRoughness: 0.14,
      scabbardMetalness: 0.26,
      sageoColorHex: '#ea580c',
      slashTrailColorHex: '#fb923c',
      bladeAura: 'flame_taisho',
    },
  },
  {
    id: 'katana_water_ruin',
    name: 'Katana das Águas (Suijin)',
    subtitle: 'Relíquia Elemental · Aura de Águas Contornadas',
    priceCoins: 0,
    damageBonus: 40,
    trainingExpMultiplier: 1.15,
    combatExpMultiplier: 1.38,
    bladeColorHex: '#38bdf8',
    hiltColorHex: '#0369a1',
    isMetallic: true,
    description:
      'Katana fluida e esguia de fio sinuoso forjada nas profundezas da Ruína Raiko. Envolvida por águas contornadas ukiyo-e, fortalece a defesa e o controle da respiração.',
    badgeText: 'Base +40 Dano · +14% Defesa · +24% Fôlego · Aura Águas',
    proceduralSpec: {
      bladeMold: 'wave_flowing',
      sayaProfile: 'wave_slender_sheath',
      bladeLength: 1.24,
      bladeLengthCm: 79,
      bladeWidth: 0.029,
      bladeThickness: 0.0074,
      bladeCurvature: 0.056,
      tipLengthFraction: 0.125,
      isBundledStaves: false,
      hiltLength: 0.295,
      hamonPattern: 'water_flow',
      hamonLabel: 'Ondas Hokusai',
      hamonAmplitude: 1.4,
      hamonFrequency: 0.09,
      hamonHighlightHex: '#f0f9ff',
      spineColorHex: '#082f49',
      midBodyColorHex: '#0284c7',
      edgeColorHex: '#f8fafc',
      boHiColorHex: '#7dd3fc',
      hasKanjiEngraving: true,
      bladeMeiKanji: '水神流',
      bladeMeiInlayHex: '#e0f2fe',
      bladeMeiSealKanji: '水',
      bladeRoughness: 0.14,
      bladeMetalness: 0.64,
      hiltWrapStyle: 'silk_diamond',
      hiltWrapLabel: 'Seda Cerúlea & Prata',
      hiltWrapColorHex: '#0369a1',
      samegawaColorHex: '#e0f2fe',
      fittingsColorHex: '#cbd5e1',
      fittingsRoughness: 0.18,
      fittingsMetalness: 0.72,
      menukiGoldHex: '#38bdf8',
      hasPommelRing: true,
      hasHabakiCollar: true,
      tsubaStyle: 'water_crest',
      tsubaLabel: 'Redemoinho Suijin',
      tsubaPrimaryHex: '#0c4a6e',
      tsubaAccentHex: '#7dd3fc',
      tsubaRadius: 0.068,
      tsubaRoughness: 0.2,
      tsubaMetalness: 0.62,
      tsubaJewelHex: '#38bdf8',
      scabbardPattern: 'water_seigaiha_blue',
      scabbardPrimaryHex: '#082f49',
      scabbardAccentHex: '#7dd3fc',
      scabbardRoughness: 0.16,
      scabbardMetalness: 0.24,
      sageoColorHex: '#38bdf8',
      slashTrailColorHex: '#38bdf8',
      bladeAura: 'water_contour',
    },
  },
  {
    id: 'katana_black_ruin',
    name: 'Katana Negra (Kurogane no Yami)',
    subtitle: 'Relíquia Mítica (1%) · Aura Sombria Abissal',
    priceCoins: 0,
    damageBonus: 100,
    trainingExpMultiplier: 1.25,
    combatExpMultiplier: 1.65,
    bladeColorHex: '#09090b',
    hiltColorHex: '#020205',
    isMetallic: true,
    description:
      'Lâmina Nichirin absolutamente negra forjada em ferro abissal das profundezas das ruínas (1% de drop em baús). Envolta por uma aura densa e muito escura que absorve a luz, concede 100 de dano base e poderosos bônus de crítico, velocidade, defesa, fôlego e regeneração.',
    badgeText: 'Base +100 Dano · +22% Crít. · +15% Vel. · +18% Dano · Aura Negra',
    proceduralSpec: {
      bladeMold: 'broad_flame_odachi',
      sayaProfile: 'ember_wide_sheath',
      bladeLength: 1.42,
      bladeLengthCm: 92,
      bladeWidth: 0.044,
      bladeThickness: 0.01,
      bladeCurvature: 0.064,
      tipLengthFraction: 0.145,
      isBundledStaves: false,
      hiltLength: 0.34,
      hamonPattern: 'flame_lick',
      hamonLabel: 'Fenda do Abismo',
      hamonAmplitude: 1.6,
      hamonFrequency: 0.12,
      hamonHighlightHex: '#27272a',
      spineColorHex: '#020204',
      midBodyColorHex: '#07070c',
      edgeColorHex: '#3f3f46',
      boHiColorHex: '#18181b',
      hasKanjiEngraving: true,
      bladeMeiKanji: '黒鉄闇',
      bladeMeiInlayHex: '#d4d4d8',
      bladeMeiSealKanji: '闇',
      bladeRoughness: 0.16,
      bladeMetalness: 0.82,
      hiltWrapStyle: 'crossed_spiral',
      hiltWrapLabel: 'Seda Obsidiana & Cinza',
      hiltWrapColorHex: '#09090b',
      samegawaColorHex: '#18181b',
      fittingsColorHex: '#27272a',
      fittingsRoughness: 0.22,
      fittingsMetalness: 0.78,
      menukiGoldHex: '#52525b',
      hasPommelRing: true,
      hasHabakiCollar: true,
      tsubaStyle: 'flame_ring',
      tsubaLabel: 'Eclipse Solar Negro',
      tsubaPrimaryHex: '#050507',
      tsubaAccentHex: '#27272a',
      tsubaRadius: 0.082,
      tsubaRoughness: 0.18,
      tsubaMetalness: 0.78,
      tsubaJewelHex: '#18181b',
      scabbardPattern: 'flame_lacquer_crimson',
      scabbardPrimaryHex: '#040406',
      scabbardAccentHex: '#1f1f27',
      scabbardRoughness: 0.14,
      scabbardMetalness: 0.36,
      sageoColorHex: '#09090b',
      slashTrailColorHex: '#090514',
      bladeAura: 'abyss_black',
    },
  },
  {
    id: 'katana_nichirin_slayer',
    name: 'Katana Nichirin (Seleção Final)',
    subtitle: 'Lâmina Oficial do Corpo de Caçadores · Cor Aleatória',
    priceCoins: 0,
    damageBonus: 40,
    trainingExpMultiplier: 1.1,
    combatExpMultiplier: 1.3,
    bladeColorHex: '#38bdf8',
    hiltColorHex: '#111827',
    isMetallic: true,
    description:
      'Forjada com areia e minério banhados pelo sol, a Katana Nichirin muda de cor ao ser empunhada por um Caçador aprovado na Seleção Final. Concede 40 de dano base equilibrado.',
    badgeText: 'Base +40 Dano · Lâmina Nichirin · +30% EXP Combate',
    proceduralSpec: {
      bladeMold: 'standard_uchigatana',
      sayaProfile: 'tachi_imperial',
      bladeLength: 1.24,
      bladeLengthCm: 78,
      bladeWidth: 0.034,
      bladeThickness: 0.0085,
      bladeCurvature: 0.044,
      tipLengthFraction: 0.1,
      isBundledStaves: false,
      hiltLength: 0.3,
      hamonPattern: 'gunome_midare',
      hamonLabel: 'Nichirin Solar',
      hamonAmplitude: 1.15,
      hamonFrequency: 0.14,
      hamonHighlightHex: '#e2e8f0',
      spineColorHex: '#0f172a',
      midBodyColorHex: '#38bdf8',
      edgeColorHex: '#f8fafc',
      boHiColorHex: null,
      hasKanjiEngraving: true,
      bladeMeiKanji: '日輪刀',
      bladeMeiInlayHex: '#facc15',
      bladeMeiSealKanji: '陽',
      bladeRoughness: 0.18,
      bladeMetalness: 0.72,
      hiltWrapStyle: 'silk_diamond',
      hiltWrapLabel: 'Seda Kisatsutai',
      hiltWrapColorHex: '#111827',
      samegawaColorHex: '#f8fafc',
      fittingsColorHex: '#d4af37',
      fittingsRoughness: 0.24,
      fittingsMetalness: 0.7,
      menukiGoldHex: '#facc15',
      hasPommelRing: false,
      hasHabakiCollar: true,
      tsubaStyle: 'sakura_imperial',
      tsubaLabel: 'Guarda Nichirin',
      tsubaPrimaryHex: '#18181b',
      tsubaAccentHex: '#d4af37',
      tsubaRadius: 0.07,
      tsubaRoughness: 0.24,
      tsubaMetalness: 0.68,
      tsubaJewelHex: null,
      scabbardPattern: 'obsidian_crimson_rings',
      scabbardPrimaryHex: '#0f172a',
      scabbardAccentHex: '#d4af37',
      scabbardRoughness: 0.18,
      scabbardMetalness: 0.28,
      sageoColorHex: '#1e293b',
      slashTrailColorHex: '#38bdf8',
    },
  },
];

export interface VillageAccessoryInfo {
  id: 'hunter_lantern';
  name: string;
  subtitle: string;
  priceCoins: number;
  description: string;
  badgeText: string;
}

export const VILLAGE_LANTERN: VillageAccessoryInfo = {
  id: 'hunter_lantern',
  name: 'Lanterna de Caçador Taishō (Chōchin)',
  subtitle: 'Acessório de Cintura · Lado Direito',
  priceCoins: 85,
  description:
    'Lanterna tradicional de papel washi encerado com armação de latão e chama dourada. Presa na cintura do lado oposto à bainha da katana para iluminar estradas e florestas durante a noite.',
  badgeText: 'Iluminação Noturna · Cintura',
};

export const VILLAGE_1_NAME = '"Vila Okutama" [1]';
export const VILLAGE_2_NAME = '"Vila Asakusa" [2]';
export const VILLAGE_3_NAME = '"Vila Kiri" [3]';
export const VILLAGE_4_NAME = '"Vila Hinokami" [4]';
export const VILLAGE_5_NAME = '"Vila Nishijin" [5]';
export const VILLAGE_6_NAME = '"Monte do Trovão" [Monte Raikō]';
export const VILLAGE_7_NAME = '"Mansão das Chamas" [Enmei-tei]';
export const VILLAGE_8_NAME = '"Casa do Mestre da Água" [Monte Sagiri]';
export const FINAL_SELECTION_NAME = '"Seleção Final" [Monte Fujikasane]';

export type QuestId =
  | 'woodcutter_timber'
  | 'nishijin_oni_hunt';

export interface QuestTemplate {
  id: QuestId;
  icon: string;
  title: string;
  npcName: string;
  npcRoleLabel: string;
  villageName: string;
  description: string;
  dialogueIntro: string;
  dialogueProgress: string;
  dialogueComplete: string;
  unitLabel: string;
  targetCount: number;
  rewardCoins: number;
  rewardExpKey: AttributeKey;
  rewardExpAmount: number;
  autoEquipsAxe?: boolean;
}

export const AVAILABLE_QUESTS: QuestTemplate[] = [
  {
    id: 'woodcutter_timber',
    icon: '🪓',
    title: 'Coleta de Lenha de Okutama',
    npcName: 'Saburo [Lenhador de Okutama]',
    npcRoleLabel: 'Mestre Lenhador da Vila Okutama',
    villageName: VILLAGE_1_NAME,
    description: 'Derrube 4 árvores na floresta ao redor da vila com o machado.',
    dialogueIntro:
      'Olá, jovem! O frio das montanhas de Okutama está chegando cedo. Se você puder cortar 4 árvores de carvalho para abastecer os moradores, eu lhe empresto meu Machado de Lenhador e pago 75 Mon e 3.500 de EXP pelo serviço!',
    dialogueProgress:
      'Ainda faltam algumas toras de carvalho! Equipe o Machado de Lenhador, aproxime-se das árvores ao redor da vila e golpeie [J] até derrubar as 4 árvores.',
    dialogueComplete:
      'Impressionante! Seus braços ficaram muito mais fortes cortando essa lenha. Aqui estão suas 75 moedas Mon e 3.500 de EXP como prometido!',
    unitLabel: 'árvores',
    targetCount: 4,
    rewardCoins: 75,
    rewardExpKey: 'strength',
    rewardExpAmount: 3500,
    autoEquipsAxe: true,
  },
  {
    id: 'nishijin_oni_hunt',
    icon: '👹',
    title: 'Caçada de Onis em Nishijin',
    npcName: 'Capitão Raizo [Vigília de Nishijin]',
    npcRoleLabel: 'Comandante da Vigília de Nishijin',
    villageName: VILLAGE_5_NAME,
    description: 'Elimine 5 Onis nas matas ou arredores das vilas para proteger Nishijin.',
    dialogueIntro:
      'Viajante! Onis perigosos vêm rondando as matas próximas à Vila Nishijin. Elimine 5 Onis e volte a falar comigo para receber 150 moedas Mon e 25.000 de EXP!',
    dialogueProgress:
      'Mantenha a guarda alta e controle sua respiração [R]. Elimine os 5 Onis e retorne até mim na Vila Nishijin!',
    dialogueComplete:
      'Você abateu os 5 Onis com bravura! A Vila Nishijin agradece sua coragem. Receba suas 150 moedas Mon e 25.000 de EXP!',
    unitLabel: 'Onis derrotados',
    targetCount: 5,
    rewardCoins: 150,
    rewardExpKey: 'vitality',
    rewardExpAmount: 25000,
  },
];

export interface ActiveQuestState {
  id: QuestId;
  icon?: string;
  title: string;
  npcName: string;
  villageName: string;
  description: string;
  unitLabel?: string;
  treesChopped: number;
  treesRequired: number;
  completed: boolean;
  rewardCoins: number;
  rewardExpKey?: AttributeKey;
  rewardExpAmount?: number;
  autoRepeat?: boolean;
  timesCompleted?: number;
}

export type VillagerClothingPatternId =
  | 'ribbed_tsumugi'
  | 'fine_herringbone'
  | 'meisen_pinstripe'
  | 'silk_slub'
  | 'tweed_taisho'
  | 'linen_kofu';

export const VILLAGER_CLOTHING_STYLES: {
  id: VillagerClothingId;
  name: string;
  primaryHex: string;
  secondaryHex: string;
  innerTunicHex: string;
  obiHex: string;
  trimHex: string;
  pattern: VillagerClothingPatternId;
  motifBadge: string;
  desc: string;
}[] = [
  {
    id: 'villager_charcoal_tanjiro',
    name: '01. Taishō Roman Clássico',
    primaryHex: '#232836',
    secondaryHex: '#232836',
    innerTunicHex: '#1b1f2b',
    obiHex: '#cbb5c4',
    trimHex: '#dfd0dc',
    pattern: 'meisen_pinstripe',
    motifBadge: 'Nagagi Riscado',
    desc: 'Quimono ajustado índigo riscado com subgola Han-eri branca e faixa Kaku-obi lilás — base limpa para haori.',
  },
  {
    id: 'villager_indigo_samue',
    name: '02. Carvão-Oliva Taishō',
    primaryHex: '#33302b',
    secondaryHex: '#33302b',
    innerTunicHex: '#262420',
    obiHex: '#cbd5e1',
    trimHex: '#e2e8f0',
    pattern: 'ribbed_tsumugi',
    motifBadge: 'Tsumugi Fino',
    desc: 'Quimono ajustado carvão-oliva canelado com gola cruzada e faixa Kaku-obi prata listrada.',
  },
  {
    id: 'villager_hemp_linen',
    name: '03. Salão Literário de Ueno',
    primaryHex: '#3e2d2c',
    secondaryHex: '#3e2d2c',
    innerTunicHex: '#2b2020',
    obiHex: '#d6bec8',
    trimHex: '#eadbe2',
    pattern: 'silk_slub',
    motifBadge: 'Seda Tsumugi',
    desc: 'Quimono ajustado mogno-escuro em seda fosca com subgola branca e faixa Kaku-obi rosé.',
  },
  {
    id: 'villager_bamboo_yukata',
    name: '04. Chá Verde de Uji',
    primaryHex: '#2b352c',
    secondaryHex: '#2b352c',
    innerTunicHex: '#1f2720',
    obiHex: '#d4ccb8',
    trimHex: '#e8e2d5',
    pattern: 'ribbed_tsumugi',
    motifBadge: 'Musgo Fino',
    desc: 'Quimono ajustado verde-musgo fosco com mangas rentes e faixa Kaku-obi marfim.',
  },
  {
    id: 'villager_cedar_woodcutter',
    name: '05. Madeira & Café de Okutama',
    primaryHex: '#3b3026',
    secondaryHex: '#3b3026',
    innerTunicHex: '#2a221b',
    obiHex: '#c9b8a6',
    trimHex: '#e5dacd',
    pattern: 'tweed_taisho',
    motifBadge: 'Lã Taishō',
    desc: 'Quimono ajustado marrom-café texturizado sem partes soltas, ideal para sobreposição.',
  },
  {
    id: 'villager_merchant_amber',
    name: '06. Outono Dourado de Asakusa',
    primaryHex: '#4a3d2d',
    secondaryHex: '#4a3d2d',
    innerTunicHex: '#332a1f',
    obiHex: '#dcc8a8',
    trimHex: '#efe2cb',
    pattern: 'linen_kofu',
    motifBadge: 'Linho Nobre',
    desc: 'Quimono ajustado ocre-escuro em linho Kōfu com gola tradicional e faixa areia.',
  },
  {
    id: 'villager_blacksmith_apron',
    name: '07. Ferro & Cinza Imperial',
    primaryHex: '#2c3038',
    secondaryHex: '#2c3038',
    innerTunicHex: '#1d2026',
    obiHex: '#b8bec8',
    trimHex: '#dce1e8',
    pattern: 'fine_herringbone',
    motifBadge: 'Espiga Fina',
    desc: 'Quimono ajustado grafite em trama espinha de peixe com corte limpo e faixa cinza.',
  },
  {
    id: 'villager_crimson_festival',
    name: '08. Vinho & Seda de Kyōto',
    primaryHex: '#462229',
    secondaryHex: '#462229',
    innerTunicHex: '#30171c',
    obiHex: '#d9c5cc',
    trimHex: '#efe2e7',
    pattern: 'meisen_pinstripe',
    motifBadge: 'Meisen Vinho',
    desc: 'Quimono ajustado bordô-escuro riscado com subgola Han-eri e faixa listrada.',
  },
  {
    id: 'villager_mountain_slate',
    name: '09. Névoa de Hakone',
    primaryHex: '#42474c',
    secondaryHex: '#42474c',
    innerTunicHex: '#2b2f33',
    obiHex: '#c8d0d8',
    trimHex: '#e2e8f0',
    pattern: 'fine_herringbone',
    motifBadge: 'Cinza Névoa',
    desc: 'Quimono ajustado cinza-pedra com mangas retas rentes e faixa clara na cintura.',
  },
  {
    id: 'villager_herbalist_sage',
    name: '10. Linho Marfim de Kamakura',
    primaryHex: '#635c51',
    secondaryHex: '#635c51',
    innerTunicHex: '#423d35',
    obiHex: '#d5c7cf',
    trimHex: '#ebe4e8',
    pattern: 'linen_kofu',
    motifBadge: 'Linho Sépia',
    desc: 'Quimono ajustado bege-acinzentado clássico sem camadas soltas e faixa lilás-pálido.',
  },
  {
    id: 'villager_night_watch',
    name: '11. Ébano Formal Taishō',
    primaryHex: '#18191d',
    secondaryHex: '#18191d',
    innerTunicHex: '#111216',
    obiHex: '#d4cdd6',
    trimHex: '#f1f5f9',
    pattern: 'silk_slub',
    motifBadge: 'Ébano Limpo',
    desc: 'Quimono ajustado preto cerimonial de silhueta estreita, pronto para receber haori.',
  },
  {
    id: 'villager_plum_traveler',
    name: '12. Ameixa Romântica Taishō',
    primaryHex: '#35293b',
    secondaryHex: '#35293b',
    innerTunicHex: '#251c29',
    obiHex: '#d4bed1',
    trimHex: '#eadce8',
    pattern: 'meisen_pinstripe',
    motifBadge: 'Ameixa Riscada',
    desc: 'Quimono ajustado ameixa-profundo riscado com subgola branca e faixa lilás listrada.',
  },
];

// Alias for compatibility
export const HAORI_STYLES = VILLAGER_CLOTHING_STYLES;

export const HAIR_STYLES: {
  id: HairStyleId;
  name: string;
  characterRef: string;
  lengthTag: 'Curto' | 'Médio' | 'Longo' | 'Coque/Preso';
  hasBangs: boolean;
  desc: string;
}[] = [
  {
    id: 'anime_sun_breath_spiky',
    name: '01. Chamas do Sol (Espetado Assimétrico)',
    characterRef: 'Tanjiro Kamado',
    lengthTag: 'Curto',
    hasBangs: true,
    desc: 'Mechas esculpidas em leque ao redor da coroa e franja partida dinâmica com pontas em degradê carmesim.',
  },
  {
    id: 'anime_thunder_bolt_crop',
    name: '02. Corte Angular do Trovão',
    characterRef: 'Zenitsu Agatsuma',
    lengthTag: 'Curto',
    hasBangs: true,
    desc: 'Blocos geométricos afiados em camadas sobre a testa e têmporas com corte em cinzel e degradê âmbar.',
  },
  {
    id: 'anime_water_calm_ponytail',
    name: '03. Rabo Baixo das Águas Calmas',
    characterRef: 'Giyu Tomioka',
    lengthTag: 'Médio',
    hasBangs: true,
    desc: 'Topo bagunçado em lâminas afiadas com franja assimétrica e rabo de cavalo baixo amarrado na nuca.',
  },
  {
    id: 'anime_flame_lion_mane',
    name: '04. Juba da Chama Imperial',
    characterRef: 'Kyojuro Rengoku',
    lengthTag: 'Longo',
    hasBangs: false,
    desc: 'Testa limpa emoldurada por duas grandes cortinas frontais e tufos em labareda curvados nas costas e ombros.',
  },
  {
    id: 'anime_beast_wild_layered',
    name: '05. Juba Selvagem da Montanha',
    characterRef: 'Inosuke Hashibira',
    lengthTag: 'Médio',
    hasBangs: true,
    desc: 'Fios lisos repicados em corte wolf cut rebelde até os ombros com pontas desfiadas em azul-anil.',
  },
  {
    id: 'anime_butterfly_yakaimaki',
    name: '06. Coque Borboleta Yakaimaki',
    characterRef: 'Shinobu Kocho',
    lengthTag: 'Coque/Preso',
    hasBangs: true,
    desc: 'Franja suave repartida ao meio com mechas laterais delicadas, coque tradicional e presilha de borboleta 3D.',
  },
  {
    id: 'anime_mist_hime_cascade',
    name: '07. Cascata Longa da Névoa',
    characterRef: 'Muichiro Tokito',
    lengthTag: 'Longo',
    hasBangs: true,
    desc: 'Cabelo longo escorrido em placas sedosas até a cintura com franja reta Hime-cut e pontas turquesa.',
  },
  {
    id: 'anime_love_triple_braids',
    name: '08. Tranças Triplas da Paixão',
    characterRef: 'Mitsuri Kanroji',
    lengthTag: 'Longo',
    hasBangs: true,
    desc: 'Franja romântica fofa com cachos nas bochechas e três tranças volumosas entrelaçadas em 3D com pontas verdes.',
  },
  {
    id: 'anime_wind_typhoon_spikes',
    name: '09. Espinhos do Tufão Cortante',
    characterRef: 'Sanemi Shinazugawa',
    lengthTag: 'Curto',
    hasBangs: false,
    desc: 'Coroa explosiva com mechas pontiagudas projetadas em estrela e franja curta afastada da testa.',
  },
  {
    id: 'anime_serpent_asym_waves',
    name: '10. Ondas Sinuosas da Serpente',
    characterRef: 'Obanai Iguro',
    lengthTag: 'Médio',
    hasBangs: true,
    desc: 'Franja ondulada caída sobre o olho direito com mechas sinuosas que contornam o maxilar e nuca em camadas.',
  },
  {
    id: 'anime_sound_flamboyant_tie',
    name: '11. Rabo Extravagante do Som',
    characterRef: 'Tengen Uzui',
    lengthTag: 'Médio',
    hasBangs: false,
    desc: 'Cabelo puxado para trás em alto volume com faixa frontal Taisho, rabo espesso e fios soltos assimétricos.',
  },
  {
    id: 'anime_flower_side_ponytail',
    name: '12. Rabo Lateral da Flor',
    characterRef: 'Kanao Tsuyuri',
    lengthTag: 'Médio',
    hasBangs: true,
    desc: 'Franja delicada com mechas curvas no rosto e rabo de cavalo lateral preso com enfeite de borboleta.',
  },
  {
    id: 'anime_nezuko_wavy_long',
    name: '13. Manto Ondulado Taisho',
    characterRef: 'Nezuko Kamado',
    lengthTag: 'Longo',
    hasBangs: true,
    desc: 'Longas ondas suaves em cascata volumosa com franja reta acima das sobrancelhas, fita e pontas alaranjadas.',
  },
  {
    id: 'anime_yoriichi_sun_mane',
    name: '14. Juba Solar Lendária',
    characterRef: 'Yoriichi Tsugikuni',
    lengthTag: 'Longo',
    hasBangs: false,
    desc: 'Rabo de cavalo alto monumental com pontas esvoaçantes em carmesim solar e duas mechas longas no rosto.',
  },
  {
    id: 'anime_shadow_monarch_part',
    name: '15. Corte Manhwa Monarca (Two-Block)',
    characterRef: 'Sung Jinwoo',
    lengthTag: 'Curto',
    hasBangs: true,
    desc: 'Franja densa em lâminas afiadas sobre os olhos, topete em meia-lua assimétrica e nuca em camadas repicadas.',
  },
  {
    id: 'anime_six_eyes_spiky_crown',
    name: '16. Coroa Espetada Antigravidade',
    characterRef: 'Satoru Gojo',
    lengthTag: 'Curto',
    hasBangs: false,
    desc: 'Tufos densos erguidos verticalmente em múltiplas direções com nuca ajustada e mechas laterais leves.',
  },
  {
    id: 'anime_samurai_topknot_taisho',
    name: '17. Chonmage Samurai Clássico',
    characterRef: 'Espadachim Taisho',
    lengthTag: 'Coque/Preso',
    hasBangs: false,
    desc: 'Laterais penteadas com precisão para trás formando um coque samurai elevado preso por cordão tradicional.',
  },
  {
    id: 'anime_twin_tails_butterfly',
    name: '18. Maria-Chiquinha Borboleta',
    characterRef: 'Aoi Kanzaki',
    lengthTag: 'Coque/Preso',
    hasBangs: true,
    desc: 'Duas caudas laterais simétricas presas no alto com laços duplos de borboleta e franja repartida leve.',
  },
];

export const ANIME_EYE_STYLES: {
  id: AnimeEyeStyleId;
  name: string;
  characterRef: string;
  desc: string;
}[] = [
  {
    id: 'round_kind',
    name: '01. Olhar Bondoso e Determinado',
    characterRef: 'Tanjiro Kamado',
    desc: 'Olhos amplos Ufotable com íris calorosa e reflexo lunar inferior.',
  },
  {
    id: 'blaze_wide',
    name: '02. Espírito Ardente da Chama',
    characterRef: 'Kyojuro Rengoku',
    desc: 'Olhos vibrantes bem abertos com anéis concêntricos de fogo na íris.',
  },
  {
    id: 'serene_half',
    name: '03. Serenidade das Águas Calmas',
    characterRef: 'Giyu Tomioka / Muichiro',
    desc: 'Pálpebras semi-cerradas profundas e olhar inabalável.',
  },
  {
    id: 'sharp_angled',
    name: '04. Fúria do Vento Cortante',
    characterRef: 'Sanemi Shinazugawa / Inosuke',
    desc: 'Formato poligonal afiado com pupila vertical intensa de combate.',
  },
  {
    id: 'narrow_focused',
    name: '05. Olhar Calculista da Serpente',
    characterRef: 'Obanai Iguro',
    desc: 'Olhos estreitos e penetrantes com pupila de víbora e cílios angulares.',
  },
  {
    id: 'shinobu_compound',
    name: '06. Íris Composta da Borboleta',
    characterRef: 'Shinobu Kocho',
    desc: 'Olhos grandes hipnóticos sem pupila central, com textura facetada de inseto.',
  },
  {
    id: 'zenitsu_droopy',
    name: '07. Centelha do Trovão',
    characterRef: 'Zenitsu Agatsuma',
    desc: 'Olhos expressivos com canto externo suavemente inclinado e brilho elétrico.',
  },
  {
    id: 'mitsuri_lashes',
    name: '08. Cílios Longos & Pinta do Amor',
    characterRef: 'Mitsuri Kanroji / Nezuko',
    desc: 'Olhos brilhantes com cílios inferiores destacados e pintinha abaixo dos olhos.',
  },
  {
    id: 'yoriichi_solemn',
    name: '09. Olhar Ancestral do Sol',
    characterRef: 'Yoriichi Tsugikuni',
    desc: 'Olhar solene, calmo e transcendental do criador da Respiração do Sol.',
  },
  {
    id: 'tengen_flashy',
    name: '10. Olhar Extravagante do Som',
    characterRef: 'Tengen Uzui',
    desc: 'Olhos afiados acompanhados de marcação artística carmesim festiva.',
  },
  {
    id: 'gyomei_blind',
    name: '11. Visão Espiritual da Rocha',
    characterRef: 'Gyomei Himejima',
    desc: 'Olhos brancos puros sem íris do guerreiro mais forte, com lágrima sutil.',
  },
  {
    id: 'kanao_floral',
    name: '12. Brilho Cristalino da Flor',
    characterRef: 'Kanao Tsuyuri',
    desc: 'Olhos delicados de observação suprema com reflexos duplos de pétala.',
  },
];

export const ANIME_BROW_STYLES: {
  id: AnimeBrowStyleId;
  name: string;
  characterRef: string;
  desc: string;
}[] = [
  {
    id: 'determined',
    name: '01. Sobrancelha Firme Determinada',
    characterRef: 'Tanjiro Kamado',
    desc: 'Traço caligráfico arqueado que transmite coragem e empatia.',
  },
  {
    id: 'thick_flame',
    name: '02. Sobrancelha Bifurcada da Chama',
    characterRef: 'Kyojuro Rengoku',
    desc: 'Sobrancelha espessa e imponente com ponta dupla em formato de labareda.',
  },
  {
    id: 'fierce',
    name: '03. Arco Agressivo de Batalha',
    characterRef: 'Sanemi / Genya',
    desc: 'Inclinada para o centro com ângulo feroz e intimidador.',
  },
  {
    id: 'gentle',
    name: '04. Traço Gentil e Acolhedor',
    characterRef: 'Nezuko Kamado',
    desc: 'Curvatura suave que suaviza a expressão facial.',
  },
  {
    id: 'calm',
    name: '05. Linha Serena Inabalável',
    characterRef: 'Giyu Tomioka / Muichiro',
    desc: 'Sobrancelha horizontal calma de quem domina a concentração constante.',
  },
  {
    id: 'mitsuri_oval',
    name: '06. Sobrancelha Oval (Hikimayu)',
    characterRef: 'Mitsuri Kanroji',
    desc: 'Sobrancelhas curtas e arredondadas inspiradas na nobreza clássica japonesa.',
  },
  {
    id: 'zenitsu_bolt',
    name: '07. Quebra Angular do Trovão',
    characterRef: 'Zenitsu Agatsuma',
    desc: 'Sobrancelha expressiva mais espessa na ponta com recorte em zigue-zague.',
  },
  {
    id: 'shinobu_thin',
    name: '08. Caligrafia Fina da Borboleta',
    characterRef: 'Shinobu Kocho',
    desc: 'Sobrancelha longa, fina e delicadamente arqueada.',
  },
  {
    id: 'tengen_notched',
    name: '09. Sobrancelha Espessa com Talho',
    characterRef: 'Tengen Uzui',
    desc: 'Traço largo de shinobi com falha estilizada na extremidade.',
  },
  {
    id: 'yoriichi_noble',
    name: '10. Sobrancelha Solene Ancestral',
    characterRef: 'Yoriichi Tsugikuni',
    desc: 'Traço longo e sereno da era Sengoku.',
  },
];

export const ANIME_NOSE_STYLES: {
  id: AnimeNoseStyleId;
  name: string;
  characterRef: string;
  desc: string;
}[] = [
  {
    id: 'classic_ufotable',
    name: '01. Clássico Ufotable (Olfato Aguçado)',
    characterRef: 'Tanjiro Kamado',
    desc: 'Ponte nasal equilibrada com sombra triangular cel-shaded característica.',
  },
  {
    id: 'sharp_aquiline',
    name: '02. Ponte Afiada de Hashira',
    characterRef: 'Kyojuro Rengoku / Giyu',
    desc: 'Nariz mais projetado, angular e escultural para perfil marcante.',
  },
  {
    id: 'delicate_button',
    name: '03. Delicado & Suave',
    characterRef: 'Nezuko / Shinobu / Kanao',
    desc: 'Traço minimalista e pequeno com sombra suave na ponta.',
  },
  {
    id: 'broad_warrior',
    name: '04. Nariz Firme da Montanha',
    characterRef: 'Gyomei / Tengen',
    desc: 'Base nasal mais larga e estruturada com narinas definidas.',
  },
  {
    id: 'upturned_youth',
    name: '05. Jovem Arrebitado',
    characterRef: 'Zenitsu / Muichiro',
    desc: 'Nariz curto levemente erguido com ponto de luz cel-shaded na ponta.',
  },
  {
    id: 'scarred_bridge',
    name: '06. Dorso Cortado por Cicatriz',
    characterRef: 'Sanemi / Genya Shinazugawa',
    desc: 'Nariz anguloso atravessado por uma cicatriz de combate no dorso.',
  },
  {
    id: 'bandaged_taisho',
    name: '07. Curativo de Treino no Dorso',
    characterRef: 'Aprendiz de Esgrima',
    desc: 'Nariz com esparadrapo branco cruzado de treinos intensos no dojo.',
  },
  {
    id: 'noble_straight',
    name: '08. Reto Aristocrático Clássico',
    characterRef: 'Yoriichi / Muzan / Kagaya',
    desc: 'Linha vertical fina, longa e simétrica de traço nobre.',
  },
];

export const ANIME_MOUTH_STYLES: {
  id: AnimeMouthStyleId;
  name: string;
  characterRef: string;
  desc: string;
}[] = [
  {
    id: 'confident',
    name: '01. Firme e Determinado',
    characterRef: 'Tanjiro Kamado',
    desc: 'Lábios firmes com leve curvatura confiante pronta para a batalha.',
  },
  {
    id: 'gentle_smile',
    name: '02. Sorriso Sereno da Borboleta',
    characterRef: 'Shinobu Kocho / Kanao',
    desc: 'Sorriso calmo, gentil e misterioso que nunca perde a compostura.',
  },
  {
    id: 'serious',
    name: '03. Estoico & Silencioso',
    characterRef: 'Giyu Tomioka / Muichiro',
    desc: 'Expressão séria e contida de total foco interior.',
  },
  {
    id: 'smirk',
    name: '04. Sorriso Audacioso de Canto',
    characterRef: 'Tengen Uzui / Sanemi',
    desc: 'Meio sorriso provocador e destemido diante do perigo.',
  },
  {
    id: 'grit_fang',
    name: '05. Presa Selvagem da Montanha',
    characterRef: 'Inosuke / Genya',
    desc: 'Sorriso feroz com dente canino pontiagudo visível no canto.',
  },
  {
    id: 'rengoku_grin',
    name: '06. Sorriso Radiante ("Umai!")',
    characterRef: 'Kyojuro Rengoku',
    desc: 'Sorriso largo, luminoso e contagiante com dentes brancos aparentes.',
  },
  {
    id: 'nezuko_bamboo',
    name: '07. Mordaça de Bambu Tradicional',
    characterRef: 'Nezuko Kamado',
    desc: 'Tubo de bambu verde selado sobre a boca com fita vermelha.',
  },
  {
    id: 'battle_shout',
    name: '08. Grito de Concentração Total',
    characterRef: 'Respiração em Combate',
    desc: 'Boca aberta liberando o fôlego máximo da técnica de respiração.',
  },
  {
    id: 'zenitsu_wavy',
    name: '09. Expressão Trêmula / Nervosa',
    characterRef: 'Zenitsu Agatsuma',
    desc: 'Linha ondulada expressiva típica dos momentos de susto na montanha.',
  },
  {
    id: 'cat_smile',
    name: '10. Sorriso Doce de Pétala',
    characterRef: 'Mitsuri Kanroji',
    desc: 'Sorriso delicado em duplo arco gracioso.',
  },
];

export const ANIME_SPECIAL_MARKS: {
  id: AnimeSpecialMarkId;
  name: string;
  desc: string;
}[] = [
  { id: 'none', name: '01. Sem Marca', desc: 'Rosto limpo sem cicatrizes ou marcas.' },
  {
    id: 'forehead_scar',
    name: '02. Cicatriz / Marca de Nascença (Tanjiro)',
    desc: 'Marca avermelhada clássica no canto esquerdo da testa.',
  },
  {
    id: 'flame_mark',
    name: '03. Marca do Caçador Despertada (Sol/Chama)',
    desc: 'Brasão ancestral em formato de labaredas carmesins na testa.',
  },
  {
    id: 'cheek_scar',
    name: '04. Cicatriz Costurada na Bochecha (Sanemi/Genya)',
    desc: 'Cicatriz horizontal de combate na maçã do rosto.',
  },
  {
    id: 'brow_scar',
    name: '05. Cicatriz Vertical no Olho',
    desc: 'Corte vertical de espada atravessando a sobrancelha direita.',
  },
  {
    id: 'nose_bandage',
    name: '06. Curativo Extra de Treino',
    desc: 'Adesivo médico sobre a ponte do nariz.',
  },
  {
    id: 'freckles',
    name: '07. Sardas da Montanha',
    desc: 'Sardas suaves nas bochechas e sob os olhos.',
  },
  {
    id: 'under_eye_lines',
    name: '08. Linhas de Vigília Noturna',
    desc: 'Traços de expressão maduros sob as pálpebras inferiores.',
  },
];

export const ANIME_FACE_STYLES: {
  id: AnimeFaceId;
  name: string;
  desc: string;
  eyeShape: AnimeEyeStyleId;
  browStyle: AnimeBrowStyleId;
  noseStyle?: AnimeNoseStyleId;
  mouthStyle: AnimeMouthStyleId;
  specialMark: AnimeSpecialMarkId;
}[] = [
  {
    id: 'face_01_determined',
    name: '01. Tanjiro Kamado — Olhar Gentil e Determinado',
    desc: 'Olhos amplos e bondosos inspirados no traço principal de Demon Slayer.',
    eyeShape: 'round_kind',
    browStyle: 'determined',
    noseStyle: 'classic_ufotable',
    mouthStyle: 'confident',
    specialMark: 'forehead_scar',
  },
  {
    id: 'face_02_serene_water',
    name: '02. Giyu Tomioka — Serenidade das Águas Calmas',
    desc: 'Olhar tranquilo e profundo, inabalável diante do perigo.',
    eyeShape: 'serene_half',
    browStyle: 'calm',
    noseStyle: 'sharp_aquiline',
    mouthStyle: 'serious',
    specialMark: 'none',
  },
  {
    id: 'face_03_fierce_wind',
    name: '03. Sanemi Shinazugawa — Fúria do Vento Cortante',
    desc: 'Olhos angulares intensos, ponte nasal marcada e expressão desafiadora.',
    eyeShape: 'sharp_angled',
    browStyle: 'fierce',
    noseStyle: 'scarred_bridge',
    mouthStyle: 'smirk',
    specialMark: 'cheek_scar',
  },
  {
    id: 'face_04_blazing_spirit',
    name: '04. Kyojuro Rengoku — Espírito Ardente Inabalável',
    desc: 'Olhos vibrantes, sobrancelhas bifurcadas e sorriso radiante.',
    eyeShape: 'blaze_wide',
    browStyle: 'thick_flame',
    noseStyle: 'sharp_aquiline',
    mouthStyle: 'rengoku_grin',
    specialMark: 'none',
  },
  {
    id: 'face_05_mist_dreamer',
    name: '05. Muichiro Tokito — Contemplativo da Névoa',
    desc: 'Olhar sereno e distante com nariz jovem e expressão calma.',
    eyeShape: 'serene_half',
    browStyle: 'calm',
    noseStyle: 'upturned_youth',
    mouthStyle: 'serious',
    specialMark: 'none',
  },
  {
    id: 'face_06_gentle_smile',
    name: '06. Shinobu Kocho — Sorriso Sereno da Borboleta',
    desc: 'Olhos compostos hipnóticos, sobrancelhas finas e sorriso gentil.',
    eyeShape: 'shinobu_compound',
    browStyle: 'shinobu_thin',
    noseStyle: 'delicate_button',
    mouthStyle: 'gentle_smile',
    specialMark: 'none',
  },
  {
    id: 'face_07_sharp_viper',
    name: '07. Obanai Iguro — Olhar Calculista da Serpente',
    desc: 'Foco cirúrgico com cílios angulares pronunciados.',
    eyeShape: 'narrow_focused',
    browStyle: 'determined',
    noseStyle: 'sharp_aquiline',
    mouthStyle: 'serious',
    specialMark: 'none',
  },
  {
    id: 'face_08_thunder_focus',
    name: '08. Zenitsu Agatsuma — Centelha Relâmpago',
    desc: 'Olhos expressivos e sobrancelhas em raio prontos para agir.',
    eyeShape: 'zenitsu_droopy',
    browStyle: 'zenitsu_bolt',
    noseStyle: 'upturned_youth',
    mouthStyle: 'zenitsu_wavy',
    specialMark: 'none',
  },
  {
    id: 'face_09_cheek_scar',
    name: '09. Genya Shinazugawa — Cicatriz de Batalha',
    desc: 'Rosto feroz com cicatriz no nariz e canino aparente.',
    eyeShape: 'sharp_angled',
    browStyle: 'fierce',
    noseStyle: 'scarred_bridge',
    mouthStyle: 'grit_fang',
    specialMark: 'cheek_scar',
  },
  {
    id: 'face_10_brow_scar',
    name: '10. Tengen Uzui — Extravagância do Som',
    desc: 'Pintura festiva no olho, sobrancelha com talho e sorriso audacioso.',
    eyeShape: 'tengen_flashy',
    browStyle: 'tengen_notched',
    noseStyle: 'broad_warrior',
    mouthStyle: 'smirk',
    specialMark: 'none',
  },
  {
    id: 'face_11_birthmark_slayer',
    name: '11. Yoriichi Tsugikuni — Sol Ancestral',
    desc: 'Olhar solene ancestral com marca despertada na testa.',
    eyeShape: 'yoriichi_solemn',
    browStyle: 'yoriichi_noble',
    noseStyle: 'noble_straight',
    mouthStyle: 'serious',
    specialMark: 'flame_mark',
  },
  {
    id: 'face_12_stoic_veteran',
    name: '12. Gyomei Himejima — Guardião da Rocha',
    desc: 'Olhos espirituais brancos, nariz robusto e semblante devoto.',
    eyeShape: 'gyomei_blind',
    browStyle: 'determined',
    noseStyle: 'broad_warrior',
    mouthStyle: 'serious',
    specialMark: 'under_eye_lines',
  },
  {
    id: 'face_13_youthful_bright',
    name: '13. Mitsuri Kanroji — Pétala do Amor',
    desc: 'Cílios longos com pintinha de beleza, sobrancelha oval e sorriso doce.',
    eyeShape: 'mitsuri_lashes',
    browStyle: 'mitsuri_oval',
    noseStyle: 'delicate_button',
    mouthStyle: 'cat_smile',
    specialMark: 'none',
  },
  {
    id: 'face_14_crimson_intensity',
    name: '14. Nezuko Kamado — Bambu Protetor',
    desc: 'Olhos suaves com cílios destacados e mordaça tradicional de bambu.',
    eyeShape: 'mitsuri_lashes',
    browStyle: 'gentle',
    noseStyle: 'delicate_button',
    mouthStyle: 'nezuko_bamboo',
    specialMark: 'none',
  },
  {
    id: 'face_15_bandaged_bridge',
    name: '15. Aprendiz da Vila — Curativo no Nariz',
    desc: 'Jovem dedicado aos treinos da vila com esparadrapo no nariz.',
    eyeShape: 'round_kind',
    browStyle: 'determined',
    noseStyle: 'bandaged_taisho',
    mouthStyle: 'smirk',
    specialMark: 'nose_bandage',
  },
  {
    id: 'face_16_mountain_freckles',
    name: '16. Kanao Tsuyuri — Brilho da Flor',
    desc: 'Olhos cristalinos de flor, nariz delicado e sorriso acolhedor.',
    eyeShape: 'kanao_floral',
    browStyle: 'gentle',
    noseStyle: 'delicate_button',
    mouthStyle: 'gentle_smile',
    specialMark: 'none',
  },
  {
    id: 'face_17_half_smirk',
    name: '17. Inosuke Hashibira — Rei da Montanha',
    desc: 'Olhos grandes vibrantes, sobrancelhas firmes e sorriso desafiador.',
    eyeShape: 'sharp_angled',
    browStyle: 'determined',
    noseStyle: 'upturned_youth',
    mouthStyle: 'grit_fang',
    specialMark: 'none',
  },
  {
    id: 'face_18_calm_meditation',
    name: '18. Concentração Total — Grito de Batalha',
    desc: 'Olhar ardente e boca em grito de Respiração da Concentração Total.',
    eyeShape: 'blaze_wide',
    browStyle: 'fierce',
    noseStyle: 'sharp_aquiline',
    mouthStyle: 'battle_shout',
    specialMark: 'flame_mark',
  },
  {
    id: 'face_19_wild_fang',
    name: '19. Instinto Selvagem da Floresta',
    desc: 'Olhar feroz com pequeno canino aparente no sorriso.',
    eyeShape: 'blaze_wide',
    browStyle: 'fierce',
    noseStyle: 'scarred_bridge',
    mouthStyle: 'grit_fang',
    specialMark: 'cheek_scar',
  },
  {
    id: 'face_20_noble_composed',
    name: '20. Elegância Tradicional Taisho',
    desc: 'Traços finos e harmônicos da era clássica japonesa.',
    eyeShape: 'serene_half',
    browStyle: 'yoriichi_noble',
    noseStyle: 'noble_straight',
    mouthStyle: 'confident',
    specialMark: 'none',
  },
  {
    id: 'face_21_shadow_gaze',
    name: '21. Vigília da Meia-Noite',
    desc: 'Olhos atentos acostumados a vigiar a floresta escura.',
    eyeShape: 'narrow_focused',
    browStyle: 'fierce',
    noseStyle: 'sharp_aquiline',
    mouthStyle: 'smirk',
    specialMark: 'under_eye_lines',
  },
  {
    id: 'face_22_unyielding_grit',
    name: '22. Vontade Indomável',
    desc: 'Marcas de treino e olhar ardente que jamais recua.',
    eyeShape: 'blaze_wide',
    browStyle: 'determined',
    noseStyle: 'classic_ufotable',
    mouthStyle: 'grit_fang',
    specialMark: 'flame_mark',
  },
];

export interface InventoryItem {
  id: string;
  name: string;
  category: 'arma' | 'traje' | 'consumivel' | 'material';
  rarity: 'Padrao' | 'Refinado' | 'Ancestral';
  quantity: number;
  equipped?: boolean;
  weaponId?: EquippedWeaponId;
  clothingStyle?: VillagerClothingId;
  garmentSlot?: 'outfit' | 'haori';
  storeOutfitId?: string;
  storeHaoriId?: string;
  clothingPrimaryHex?: string;
  clothingSecondaryHex?: string;
  itemRank?: RuinRank;
  rankBonusPct?: number;
  ruinItemKey?: RuinEquipmentId;
  nichirinColorHex?: string;
  nichirinColorName?: string;
  description: string;
  statEffect: string;
}

export function createOutfitInventoryItem(clothingStyle: VillagerClothingId): InventoryItem {
  const cloth =
    VILLAGER_CLOTHING_STYLES.find((c) => c.id === clothingStyle) ||
    VILLAGER_CLOTHING_STYLES[0];
  return {
    id: `traje_${cloth.id}`,
    name: cloth.name,
    category: 'traje',
    rarity: 'Padrao',
    quantity: 1,
    equipped: true,
    garmentSlot: 'outfit',
    clothingStyle: cloth.id,
    clothingPrimaryHex: cloth.primaryHex,
    clothingSecondaryHex: cloth.obiHex || cloth.secondaryHex,
    description: cloth.desc,
    statEffect: `Traje Inicial · ${cloth.motifBadge}`,
  };
}

export function createStoreGarmentInventoryItem(params: {
  id: string;
  kind: 'outfit' | 'haori';
  name: string;
  subtitle: string;
  description: string;
  primaryHex: string;
  secondaryHex: string;
  equipped?: boolean;
}): InventoryItem {
  const isHaori = params.kind === 'haori';
  return {
    id: isHaori ? `store_haori_${params.id}` : `store_outfit_${params.id}`,
    name: params.name,
    category: 'traje',
    rarity: 'Refinado',
    quantity: 1,
    equipped: Boolean(params.equipped),
    garmentSlot: params.kind,
    storeOutfitId: isHaori ? undefined : params.id,
    storeHaoriId: isHaori ? params.id : undefined,
    clothingPrimaryHex: params.primaryHex,
    clothingSecondaryHex: params.secondaryHex,
    description: params.description,
    statEffect: isHaori
      ? `Haori de Nishijin · ${params.subtitle}`
      : `Traje de Nishijin · ${params.subtitle}`,
  };
}

export interface GameStatistics {
  katanaSwings: number;
  unarmedPunches: number;
  dummyHits: number;
  onisDefeated: number;
  damageDealt: number;
  damageTaken: number;
  distanceRunMeters: number;
  jumpsPerformed: number;
  exercisesCompleted: number;
  hpRegenerated: number;
  nightsSurvived: number;
  playTimeSeconds: number;
}

export type MobileHudElementId =
  | 'menu_panel'
  | 'minimap_panel'
  | 'clock_panel'
  | 'online_panel'
  | 'joystick'
  | 'btn_attack'
  | 'btn_heavy'
  | 'btn_roll'
  | 'btn_parry'
  | 'btn_lockon'
  | 'btn_shiftlock'
  | 'btn_jump'
  | 'btn_sprint'
  | 'btn_guard'
  | 'btn_exercise'
  | 'btn_recover'
  | 'btn_item'
  | 'btn_sheath';

export interface HudElementPosition {
  id: MobileHudElementId;
  label: string;
  shortLabel: string;
  xPercent: number;
  yPercent: number;
  scale: number;
}

export type MobileHudLayoutMap = Record<MobileHudElementId, HudElementPosition>;

export const DEFAULT_MOBILE_HUD_LAYOUT: MobileHudLayoutMap = {
  menu_panel: {
    id: 'menu_panel',
    label: 'Painel de Menu, Moedas & Vida (PV)',
    shortLabel: 'Menu & PV',
    xPercent: 16,
    yPercent: 11,
    scale: 0.88,
  },
  minimap_panel: {
    id: 'minimap_panel',
    label: 'Minimapa & Radar de NPCs',
    shortLabel: 'Minimapa',
    xPercent: 34,
    yPercent: 13,
    scale: 0.9,
  },
  clock_panel: {
    id: 'clock_panel',
    label: 'Relógio Dia/Noite & Tempo',
    shortLabel: 'Relógio Dia/Noite',
    xPercent: 84,
    yPercent: 11,
    scale: 0.88,
  },
  online_panel: {
    id: 'online_panel',
    label: 'Painel Online, Jogadores & Chat',
    shortLabel: 'Servidor Online',
    xPercent: 65,
    yPercent: 14,
    scale: 0.88,
  },
  joystick: {
    id: 'joystick',
    label: 'Analógico Virtual de Movimento',
    shortLabel: 'Analógico',
    xPercent: 14,
    yPercent: 74,
    scale: 1.0,
  },
  btn_sprint: {
    id: 'btn_sprint',
    label: 'Botão de Corrida Rápida',
    shortLabel: 'Correr',
    xPercent: 11,
    yPercent: 48,
    scale: 0.84,
  },
  btn_exercise: {
    id: 'btn_exercise',
    label: 'Botão de Exercício Físico (Força)',
    shortLabel: 'Treinar',
    xPercent: 23,
    yPercent: 52,
    scale: 0.82,
  },
  btn_recover: {
    id: 'btn_recover',
    label: 'Botão de Fôlego / Regeneração',
    shortLabel: 'Fôlego',
    xPercent: 27,
    yPercent: 67,
    scale: 0.84,
  },
  btn_item: {
    id: 'btn_item',
    label: 'Botão Rápido de Consumível (Cura)',
    shortLabel: 'Onigiri',
    xPercent: 28,
    yPercent: 83,
    scale: 0.86,
  },
  btn_attack: {
    id: 'btn_attack',
    label: 'Ataque Leve / Golpe Crítico',
    shortLabel: 'Leve',
    xPercent: 87,
    yPercent: 74,
    scale: 1.1,
  },
  btn_roll: {
    id: 'btn_roll',
    label: 'Rolamento / Esquiva (i-frames)',
    shortLabel: 'Rolar',
    xPercent: 73,
    yPercent: 84,
    scale: 0.96,
  },
  btn_parry: {
    id: 'btn_parry',
    label: 'Parry (Aparagem Precisa)',
    shortLabel: 'Parry',
    xPercent: 74,
    yPercent: 67,
    scale: 0.9,
  },
  btn_guard: {
    id: 'btn_guard',
    label: 'Botão de Bloqueio / Guarda',
    shortLabel: 'Defesa',
    xPercent: 61,
    yPercent: 78,
    scale: 0.88,
  },
  btn_heavy: {
    id: 'btn_heavy',
    label: 'Ataque Pesado (Quebra Postura)',
    shortLabel: 'Pesado',
    xPercent: 89,
    yPercent: 56,
    scale: 0.92,
  },
  btn_jump: {
    id: 'btn_jump',
    label: 'Botão de Pulo',
    shortLabel: 'Pular',
    xPercent: 76,
    yPercent: 51,
    scale: 0.88,
  },
  btn_lockon: {
    id: 'btn_lockon',
    label: 'Mira (Toque) / Shift Lock (Segurar)',
    shortLabel: 'Mira/Shift',
    xPercent: 63,
    yPercent: 58,
    scale: 0.9,
  },
  btn_shiftlock: {
    id: 'btn_shiftlock',
    label: 'Shift Lock (Integrado ao Botão Mira)',
    shortLabel: 'ShiftLock',
    xPercent: 89,
    yPercent: 40,
    scale: 0.84,
  },
  btn_sheath: {
    id: 'btn_sheath',
    label: 'Botão de Sacar / Embainhar Katana',
    shortLabel: 'Bainha',
    xPercent: 77,
    yPercent: 36,
    scale: 0.84,
  },
};

export type GraphicsPresetId =
  | 'alto'
  | 'medio'
  | 'baixo'
  | 'minimo'
  | 'ultra_baixo'
  | 'personalizado';
export type ViewDistanceLevel = 'alta' | 'media' | 'baixa' | 'ultra_baixa';
export type VegetationDensityLevel = 'alta' | 'media' | 'baixa' | 'minima';
export type TreeDensityLevel = 'alta' | 'media' | 'baixa';
export type NpcDensityLevel = 'alta' | 'media' | 'baixa';
export type ParticleQualityLevel = 'alta' | 'baixa' | 'desligada';
export type TargetFpsLimit = 60 | 45 | 30 | 24;

export interface GameSettings {
  cameraSensitivity: number;
  soundVolume: number;
  fov: number;
  showFloatingNumbers: boolean;
  dayDurationSeconds: number;
  nightDurationSeconds: number;
  mobileHudEnabled: boolean;
  hudScale: number;
  menuScale: number;
  autoRecalibrateScreen: boolean;
  lowTextureQuality?: boolean;
  graphicsPreset?: GraphicsPresetId;
  /** 3D render resolution scale multiplier (0.35, 0.45, 0.5, 0.65, 0.8, 1.0) */
  resolutionScale?: number;
  /** Automatically lowers 3D resolution if FPS drops below target, preventing lag/stutter */
  dynamicResolutionEnabled?: boolean;
  /** Frame rate cap to prevent mobile overheating and thermal throttling (60, 45, 30, 24) */
  targetFps?: TargetFpsLimit;
  /** WebGL MSAA antialiasing (disabling saves 25-40% GPU bandwidth on weak mobile chips) */
  antialiasEnabled?: boolean;
  /** Disables PMREM IBL cubemap, ACES tone mapping, and dynamic point lights for weak GPUs */
  simplifiedLighting?: boolean;
  /** World draw distance & flora streaming radius */
  viewDistance?: ViewDistanceLevel;
  /** Grass, reeds, ferns & shrub density */
  vegetationDensity?: VegetationDensityLevel;
  /** Forest tree density & aggressive billboard LOD distance */
  treeDensity?: TreeDensityLevel;
  /** Ambient NPC visibility distance, animation cadence, count & max simultaneous night Onis */
  npcDensity?: NpcDensityLevel;
  /** Global particle budget for combat, Oni ash, embers, dust, rain & ambient motes */
  particleQuality?: ParticleQualityLevel;
  /** 3D rain streaks, ground/roof ripples, splashes & drifting fog wisps */
  weatherParticlesEnabled?: boolean;
  /** Drifting day sakura petals/leaves & night forest fireflies */
  ambientParticlesEnabled?: boolean;
  /** Footstep dust, skid spray, landing impact, katana shockwaves & roll dust */
  groundCombatVfxEnabled?: boolean;
  /** World-space 3D billowing breathing vapor sprites */
  breathingVaporEnabled?: boolean;
  /** 3D volumetric cumulus cloud formations & gossamer fringes */
  volumetricCloudsEnabled?: boolean;
  /** GPU vertex wind-sway animation on trees, grass & shrubs */
  foliageWindEnabled?: boolean;
  /** Real-time spring physics on character/NPC hair, kimono & haori cloth */
  clothHairPhysicsEnabled?: boolean;
  /** When true, hides 3D hair on all village NPCs, travelers, guards, and masters */
  npcBaldMode?: boolean;
  /** Optical sun lens glare & specular flare overlay */
  sunGlareEnabled?: boolean;
  /** Reduces UI transitions and lowers HUD React update rate to prevent main-thread stutters */
  reduceUiAnimations?: boolean;
  hasCustomMobileHudLayout?: boolean;
  mobileHudLayout: MobileHudLayoutMap;
}

export const GRAPHICS_PRESET_SETTINGS: Record<
  Exclude<GraphicsPresetId, 'personalizado'>,
  Partial<GameSettings>
> = {
  alto: {
    graphicsPreset: 'alto',
    resolutionScale: 1.0,
    dynamicResolutionEnabled: false,
    targetFps: 60,
    antialiasEnabled: true,
    simplifiedLighting: false,
    lowTextureQuality: false,
    viewDistance: 'alta',
    vegetationDensity: 'alta',
    treeDensity: 'alta',
    npcDensity: 'alta',
    particleQuality: 'alta',
    weatherParticlesEnabled: true,
    ambientParticlesEnabled: true,
    groundCombatVfxEnabled: true,
    breathingVaporEnabled: true,
    volumetricCloudsEnabled: true,
    foliageWindEnabled: true,
    clothHairPhysicsEnabled: true,
    sunGlareEnabled: true,
    reduceUiAnimations: false,
  },
  medio: {
    graphicsPreset: 'medio',
    resolutionScale: 0.8,
    dynamicResolutionEnabled: false,
    targetFps: 45,
    antialiasEnabled: true,
    simplifiedLighting: false,
    lowTextureQuality: false,
    viewDistance: 'media',
    vegetationDensity: 'media',
    treeDensity: 'media',
    npcDensity: 'media',
    particleQuality: 'baixa',
    weatherParticlesEnabled: true,
    ambientParticlesEnabled: true,
    groundCombatVfxEnabled: true,
    breathingVaporEnabled: true,
    volumetricCloudsEnabled: true,
    foliageWindEnabled: true,
    clothHairPhysicsEnabled: true,
    sunGlareEnabled: true,
    reduceUiAnimations: false,
  },
  baixo: {
    graphicsPreset: 'baixo',
    resolutionScale: 0.65,
    dynamicResolutionEnabled: true,
    targetFps: 30,
    antialiasEnabled: false,
    simplifiedLighting: false,
    lowTextureQuality: true,
    viewDistance: 'baixa',
    vegetationDensity: 'baixa',
    treeDensity: 'media',
    npcDensity: 'media',
    particleQuality: 'baixa',
    weatherParticlesEnabled: true,
    ambientParticlesEnabled: false,
    groundCombatVfxEnabled: false,
    breathingVaporEnabled: false,
    volumetricCloudsEnabled: false,
    foliageWindEnabled: false,
    clothHairPhysicsEnabled: false,
    sunGlareEnabled: false,
    reduceUiAnimations: false,
  },
  minimo: {
    graphicsPreset: 'minimo',
    resolutionScale: 0.5,
    dynamicResolutionEnabled: true,
    targetFps: 30,
    antialiasEnabled: false,
    simplifiedLighting: true,
    lowTextureQuality: true,
    viewDistance: 'baixa',
    vegetationDensity: 'minima',
    treeDensity: 'baixa',
    npcDensity: 'baixa',
    particleQuality: 'desligada',
    weatherParticlesEnabled: false,
    ambientParticlesEnabled: false,
    groundCombatVfxEnabled: false,
    breathingVaporEnabled: false,
    volumetricCloudsEnabled: false,
    foliageWindEnabled: false,
    clothHairPhysicsEnabled: false,
    sunGlareEnabled: false,
    reduceUiAnimations: true,
  },
  ultra_baixo: {
    graphicsPreset: 'ultra_baixo',
    resolutionScale: 0.4,
    dynamicResolutionEnabled: true,
    targetFps: 30,
    antialiasEnabled: false,
    simplifiedLighting: true,
    lowTextureQuality: true,
    viewDistance: 'ultra_baixa',
    vegetationDensity: 'minima',
    treeDensity: 'baixa',
    npcDensity: 'baixa',
    particleQuality: 'desligada',
    weatherParticlesEnabled: false,
    ambientParticlesEnabled: false,
    groundCombatVfxEnabled: false,
    breathingVaporEnabled: false,
    volumetricCloudsEnabled: false,
    foliageWindEnabled: false,
    clothHairPhysicsEnabled: false,
    sunGlareEnabled: false,
    reduceUiAnimations: true,
  },
};

export function applyGraphicsPresetToSettings(
  prev: GameSettings,
  preset: Exclude<GraphicsPresetId, 'personalizado'>
): GameSettings {
  return {
    ...prev,
    ...GRAPHICS_PRESET_SETTINGS[preset],
  };
}

export interface FloatingGainEvent {
  id: string;
  label: string;
  sublabel?: string;
  color: string;
  timestamp: number;
  isLevelUp?: boolean;
}

export const ATTRIBUTE_EXP_GROWTH_FACTOR = 1.28;

export const INITIAL_ATTRIBUTES: Record<AttributeKey, AttributeProgress> = {
  kenjutsu: {
    key: 'kenjutsu',
    name: 'Esgrima & Kenjutsu',
    subtitle: 'Domínio de Katana e Espadas Japonesas',
    description:
      'Aumenta o dano e a destreza dos golpes de katana. Evolui atacando no ar com uma espada, treinando no Boneco de Treino (+50% com Katana de Bambu) e muito mais ao acertar Onis! Socos desarmados NÃO treinam esgrima.',
    howToTrain:
      'Equipe uma Katana e interaja com o Boneco de Treino na Vila, ou acerte Onis à noite com a espada.',
    level: 1,
    currentExp: 0,
    nextLevelExp: 90,
    unitLabel: 'Técnica Base',
    baseValue: 10,
    bonusPerLevel: 4,
  },
  vitality: {
    key: 'vitality',
    name: 'Vida Máxima',
    subtitle: 'Vigor Corporal',
    description:
      'Expande os pontos de vida totais (+120 PV por nível) para suportar ataques letais de Onis.',
    howToTrain: 'Receba dano em combate contra Onis ou pratique condicionamento físico ([E]).',
    level: 1,
    currentExp: 0,
    nextLevelExp: 90,
    unitLabel: 'PV Máximo',
    baseValue: 110,
    bonusPerLevel: 120,
  },
  stamina: {
    key: 'stamina',
    name: 'Stamina & Fôlego',
    subtitle: 'Resistência Cardiorrespiratória',
    description:
      'Aumenta a barra máxima de Estamina (+18 por nível) e acelera a recuperação do fôlego em todo esforço físico.',
    howToTrain:
      'Todo exercício com esforço físico aumenta a Stamina: condicionamento ([E]), corrida rápida, pulos, rolamentos, combate e corte de lenha.',
    level: 1,
    currentExp: 0,
    nextLevelExp: 80,
    unitLabel: 'Estamina Máx.',
    baseValue: 100,
    bonusPerLevel: 18,
  },
  breathing: {
    key: 'breathing',
    name: 'Respiração',
    subtitle: 'Capacidade Pulmonar & Concentração',
    description:
      'Fortalece os pulmões mesmo antes de despertar um Estilo de Respiração: acelera o enchimento da barra, reduz a perda de fôlego e amplia dano, velocidade e recuperação com fôlego alto.',
    howToTrain:
      'Segure [R] (ou FÔLEGO no mobile) no Mundo 3D para concentrar a respiração ou pratique exercícios físicos ([E]).',
    level: 1,
    currentExp: 0,
    nextLevelExp: 75,
    unitLabel: 'Cap. Pulmonar',
    baseValue: 100,
    bonusPerLevel: 12,
  },
  regeneration: {
    key: 'regeneration',
    name: 'Regeneração',
    subtitle: 'Recuperação Celular do Corpo',
    description:
      'Acelera a restauração contínua de vida. A fome baixa atrasa a regeneração; alimente-se com onigiris para mantê-la alta.',
    howToTrain:
      'Evolui ao realizar o treino físico de condicionamento ([E]), com crescimento ritmado e retardado junto à Vitalidade.',
    level: 1,
    currentExp: 0,
    nextLevelExp: 72,
    unitLabel: 'PV / seg',
    baseValue: 1.4,
    bonusPerLevel: 0.7,
  },
  defense: {
    key: 'defense',
    name: 'Defesa',
    subtitle: 'Resistência a Impactos',
    description: 'Reduz o dano recebido de garras e investidas de Onis.',
    howToTrain: 'Bloqueie ataques com a guarda (Clique Dir. / Z) ou resista a golpes de Onis.',
    level: 1,
    currentExp: 0,
    nextLevelExp: 80,
    unitLabel: 'Redução de Dano',
    baseValue: 3,
    bonusPerLevel: 2.2,
  },
  speed: {
    key: 'speed',
    name: 'Velocidade',
    subtitle: 'Passos da Montanha',
    description: 'Aumenta a velocidade de deslocamento, corrida e o impulso do rolamento.',
    howToTrain: 'Corra continuamente utilizando WASD e Corrida Rápida [C].',
    level: 1,
    currentExp: 0,
    nextLevelExp: 72,
    unitLabel: 'm/s',
    baseValue: 1.4,
    bonusPerLevel: 0.085,
  },
  jump: {
    key: 'jump',
    name: 'Pulo',
    subtitle: 'Impulso Vertical',
    description: 'Eleva a altura máxima do salto de forma equilibrada para superar obstáculos e esquivar.',
    howToTrain: 'Salte repetidamente pelo cenário pressionando [Espaço].',
    level: 1,
    currentExp: 0,
    nextLevelExp: 65,
    unitLabel: 'Força de Salto',
    baseValue: 5.1,
    bonusPerLevel: 0.14,
  },
  strength: {
    key: 'strength',
    name: 'Força Física',
    subtitle: 'Potência Muscular & Artes Marciais',
    description: 'Multiplica o impacto físico dos socos desarmados e cortes de espada.',
    howToTrain:
      'Dê socos em combate, corte árvores com o machado ou pratique exercícios físicos ([E]).',
    level: 1,
    currentExp: 0,
    nextLevelExp: 80,
    unitLabel: 'Força Bruta',
    baseValue: 10,
    bonusPerLevel: 3.8,
  },
};

export function getAttributeNextLevelExp(key: AttributeKey, level: number): number {
  const baseExp = INITIAL_ATTRIBUTES[key].nextLevelExp;
  const safeLevel = Math.max(1, Math.floor(level));
  let req = baseExp;
  for (let lv = 1; lv < safeLevel; lv += 1) {
    req = Math.round(req * ATTRIBUTE_EXP_GROWTH_FACTOR);
  }
  return req;
}

// Player starts as an ordinary villager WITHOUT any katana or Demon Slayer uniform!
// The chosen starting outfit is sent to inventory upon character creation.
export const INITIAL_INVENTORY: InventoryItem[] = [
  {
    id: 'rice_onigiri',
    name: 'Onigiri Caseiro da Manhã',
    category: 'consumivel',
    rarity: 'Padrao',
    quantity: 4,
    equipped: false,
    description:
      'Bolinho de arroz preparado em casa antes de sair para trabalhar e treinar na vila. Recupera 35 PV e dá energia muscular.',
    statEffect: 'Restaura 35 PV + +15 EXP Força',
  },
  {
    id: 'wisteria_tonic',
    name: 'Chá Medicinal de Ervas da Montanha',
    category: 'consumivel',
    rarity: 'Padrao',
    quantity: 2,
    equipped: false,
    description:
      'Infusão preparada pelo ervanário da vila. Restaura imediatamente 60 PV e auxilia na respiração.',
    statEffect: 'Restaura 60 PV ao usar',
  },
];

export function createConsumableInventoryItem(
  itemId: string,
  quantity: number
): InventoryItem | null {
  if (quantity <= 0) return null;
  const template = INITIAL_INVENTORY.find((item) => item.id === itemId);
  if (!template) return null;
  return {
    ...template,
    quantity,
    equipped: false,
  };
}

export interface BreathingMetrics {
  lungCapacity: number;
  fillPerSec: number;
  drainPerSec: number;
  holdDurationSec: number;
  combatBonusPct: number;
  combatBonusMult: number;
  speedBonusPct: number;
  speedBonusMult: number;
  staminaRegenWhileBreathing: number;
}

export function computeBreathingStats(
  breathingLevel: number,
  regenerationLevel: number
): BreathingMetrics {
  const bLvl = Math.max(1, Math.floor(breathingLevel || 1));
  const rLvl = Math.max(1, Math.floor(regenerationLevel || 1));
  const lungCapacity = 100 + (bLvl - 1) * 12;
  const fillPerSec = Number(
    (22 + Math.min(54, (bLvl - 1) * 3.8 + (rLvl - 1) * 1.2)).toFixed(1)
  );
  const drainPerSec = Number(
    Math.max(2.0, 23.0 / (1 + (bLvl - 1) * 0.44 + (rLvl - 1) * 0.14)).toFixed(1)
  );
  const holdDurationSec = Number((100 / drainPerSec).toFixed(1));
  const combatBonusPct = Math.round((0.12 + Math.min(0.24, (bLvl - 1) * 0.018)) * 100);
  const speedBonusPct = Math.round((0.06 + Math.min(0.1, (bLvl - 1) * 0.008)) * 100);
  const staminaRegenWhileBreathing = Number((44 + Math.min(26, (bLvl - 1) * 2.2)).toFixed(1));

  return {
    lungCapacity,
    fillPerSec,
    drainPerSec,
    holdDurationSec,
    combatBonusPct,
    combatBonusMult: 1 + combatBonusPct / 100,
    speedBonusPct,
    speedBonusMult: 1 + speedBonusPct / 100,
    staminaRegenWhileBreathing,
  };
}

export function computeAttributeValue(attr: AttributeProgress): number {
  if (attr.key === 'speed') {
    const lvl = Math.max(1, attr.level || 1);
    const linearGain = Math.min(9, lvl - 1) * 0.085 + Math.max(0, lvl - 10) * 0.04;
    return Number(Math.min(2.6, 1.4 + linearGain).toFixed(2));
  }
  if (attr.key === 'jump') {
    const lvl = Math.max(1, attr.level || 1);
    const linearGain = Math.min(9, lvl - 1) * 0.14 + Math.max(0, lvl - 10) * 0.06;
    return Number(Math.min(7.1, 5.1 + linearGain).toFixed(2));
  }
  return Number((attr.baseValue + (attr.level - 1) * attr.bonusPerLevel).toFixed(2));
}

export function getWeaponInfo(weaponId: EquippedWeaponId): VillageWeaponInfo | null {
  if (weaponId === 'none') return null;
  return (
    VILLAGE_WEAPONS.find((w) => w.id === weaponId) ||
    RUIN_SPECIAL_WEAPONS.find((w) => w.id === weaponId) ||
    null
  );
}

export function getKatanaProceduralSpec(
  weaponId: EquippedWeaponId,
  overrides?: Partial<KatanaProceduralSpec>
): KatanaProceduralSpec | null {
  const info = getWeaponInfo(weaponId);
  if (!info || !info.proceduralSpec) return null;
  return overrides ? { ...info.proceduralSpec, ...overrides } : info.proceduralSpec;
}

export interface OverallPillarSummary {
  id: 'combate' | 'vigor' | 'mobilidade';
  label: string;
  kanji: string;
  power: number;
  avgLevel: number;
  skillCount: number;
  skills: AttributeKey[];
}

export interface OverallRankTier {
  grade: string;
  rankKanji: string;
  rankName: string;
  minPower: number;
}

export interface OverallPowerSummary {
  geralPower: number;
  grade: string;
  rankKanji: string;
  rankName: string;
  totalLevel: number;
  averageLevel: number;
  attributeSumLevel: number;
  balancePct: number;
  synergyBonus: number;
  breathingBonus: number;
  progressToNextPct: number;
  pointsToNextTier: number;
  nextTier: OverallRankTier | null;
  highestSkill: { key: AttributeKey; name: string; level: number };
  lowestSkill: { key: AttributeKey; name: string; level: number };
  pillars: OverallPillarSummary[];
}

export const OVERALL_RANK_TIERS: OverallRankTier[] = [
  { grade: 'E', rankKanji: '初', rankName: 'Corpo Comum (Iniciante)', minPower: 100 },
  { grade: 'D', rankKanji: '鍛', rankName: 'Corpo Treinado', minPower: 750 },
  { grade: 'D+', rankKanji: '練', rankName: 'Corpo Calejado', minPower: 1650 },
  { grade: 'C', rankKanji: '剛', rankName: 'Combatente Firme', minPower: 2800 },
  { grade: 'C+', rankKanji: '勁', rankName: 'Combatente Ágil', minPower: 4250 },
  { grade: 'B', rankKanji: '猛', rankName: 'Lutador Experiente', minPower: 6000 },
  { grade: 'B+', rankKanji: '勇', rankName: 'Lutador Implacável', minPower: 8100 },
  { grade: 'A', rankKanji: '烈', rankName: 'Guerreiro de Elite', minPower: 10600 },
  { grade: 'A+', rankKanji: '傑', rankName: 'Mestre Marcial', minPower: 13600 },
  { grade: 'S', rankKanji: '極', rankName: 'Grão-Mestre', minPower: 17200 },
  { grade: 'S+', rankKanji: '覇', rankName: 'Soberano em Combate', minPower: 21500 },
  { grade: 'SS', rankKanji: '絶', rankName: 'Poder Transcendente', minPower: 26600 },
  { grade: 'SS+', rankKanji: '無', rankName: 'Aura Inabalável', minPower: 32600 },
  { grade: 'SSS', rankKanji: '皇', rankName: 'Monarca da Força', minPower: 39800 },
  { grade: 'SSS+', rankKanji: '天', rankName: 'Divindade Marcial', minPower: 48500 },
  { grade: 'EX', rankKanji: '神', rankName: 'Ápice Absoluto', minPower: 59000 },
];

const ATTRIBUTE_POWER_WEIGHTS: Record<AttributeKey, number> = {
  kenjutsu: 15,
  strength: 14,
  vitality: 14,
  stamina: 13,
  breathing: 13,
  defense: 12,
  regeneration: 11,
  speed: 11,
  jump: 10,
};

export function comparePlayerVsOniPower(
  playerGeralPower: number,
  oniPowerLevel: number
): { label: string; isDangerous: boolean; isSafe: boolean } {
  const ratio = playerGeralPower / Math.max(1, oniPowerLevel);
  if (ratio < 0.65) {
    return { label: 'PERIGO LETAL', isDangerous: true, isSafe: false };
  }
  if (ratio < 0.92) {
    return { label: 'ARRISCADO', isDangerous: true, isSafe: false };
  }
  if (ratio < 1.18) {
    return { label: 'EQUILIBRADO', isDangerous: false, isSafe: true };
  }
  return { label: 'VANTAGEM SEGURA', isDangerous: false, isSafe: true };
}

export function computeOverallPowerSummary(
  attributes: Record<AttributeKey, AttributeProgress>,
  learnedBreathingStyle: BreathingStyleId | null = null
): OverallPowerSummary {
  const list = Object.values(attributes) as AttributeProgress[];
  const safeCount = Math.max(1, list.length);

  let sumLevel = 0;
  let weightedLevelPower = 0;
  let minLevel = Infinity;
  let maxLevel = 0;

  let highestSkill: { key: AttributeKey; name: string; level: number } = {
    key: 'kenjutsu',
    name: INITIAL_ATTRIBUTES.kenjutsu.name,
    level: 1,
  };
  let lowestSkill: { key: AttributeKey; name: string; level: number } = {
    key: 'kenjutsu',
    name: INITIAL_ATTRIBUTES.kenjutsu.name,
    level: 1,
  };

  for (const attr of list) {
    const lvl = Math.max(1, Math.floor(attr.level || 1));
    const weight = ATTRIBUTE_POWER_WEIGHTS[attr.key] ?? 12;
    sumLevel += lvl;
    weightedLevelPower += lvl * weight;

    if (lvl > maxLevel) {
      maxLevel = lvl;
      highestSkill = { key: attr.key, name: attr.name, level: lvl };
    }
    if (lvl < minLevel) {
      minLevel = lvl;
      lowestSkill = { key: attr.key, name: attr.name, level: lvl };
    }
  }

  if (minLevel === Infinity) minLevel = 1;
  if (maxLevel === 0) maxLevel = 1;

  const averageLevel = Math.max(1, Math.round(sumLevel / safeCount));
  const balancePct = Math.round((minLevel / maxLevel) * 100);
  const synergyBonus = Math.max(0, minLevel - 1) * 15;
  const breathingBonus = learnedBreathingStyle !== null ? 45 : 0;

  const geralPower = Math.round(weightedLevelPower + synergyBonus + breathingBonus);

  let currentTierIndex = 0;
  for (let i = OVERALL_RANK_TIERS.length - 1; i >= 0; i--) {
    if (geralPower >= OVERALL_RANK_TIERS[i].minPower) {
      currentTierIndex = i;
      break;
    }
  }

  const currentTier = OVERALL_RANK_TIERS[currentTierIndex];
  const nextTier =
    currentTierIndex < OVERALL_RANK_TIERS.length - 1
      ? OVERALL_RANK_TIERS[currentTierIndex + 1]
      : null;

  const progressToNextPct = nextTier
    ? Math.min(
        100,
        Math.max(
          0,
          Math.round(
            ((geralPower - currentTier.minPower) /
              Math.max(1, nextTier.minPower - currentTier.minPower)) *
              100
          )
        )
      )
    : 100;

  const pointsToNextTier = nextTier ? Math.max(0, nextTier.minPower - geralPower) : 0;

  const buildPillar = (
    id: OverallPillarSummary['id'],
    label: string,
    kanji: string,
    skills: AttributeKey[]
  ): OverallPillarSummary => {
    let power = 0;
    let levelSum = 0;
    for (const k of skills) {
      const attr = attributes[k];
      const lvl = Math.max(1, Math.floor(attr?.level || 1));
      levelSum += lvl;
      power += lvl * (ATTRIBUTE_POWER_WEIGHTS[k] ?? 12);
    }
    return {
      id,
      label,
      kanji,
      power,
      avgLevel: Number((levelSum / Math.max(1, skills.length)).toFixed(1)),
      skillCount: skills.length,
      skills,
    };
  };

  const pillars: OverallPillarSummary[] = [
    buildPillar('combate', 'Combate', '剣', ['kenjutsu', 'strength']),
    buildPillar('vigor', 'Corpo & Vigor', '体', [
      'vitality',
      'stamina',
      'breathing',
      'defense',
      'regeneration',
    ]),
    buildPillar('mobilidade', 'Mobilidade', '風', ['speed', 'jump']),
  ];

  return {
    geralPower,
    grade: currentTier.grade,
    rankKanji: currentTier.rankKanji,
    rankName: currentTier.rankName,
    totalLevel: averageLevel,
    averageLevel,
    attributeSumLevel: sumLevel,
    balancePct,
    synergyBonus,
    breathingBonus,
    progressToNextPct,
    pointsToNextTier,
    nextTier,
    highestSkill,
    lowestSkill,
    pillars,
  };
}

export function computeOverallHunterRank(
  attributes: Record<AttributeKey, AttributeProgress>,
  learnedBreathingStyle: BreathingStyleId | null = null
): {
  rankName: string;
  rankKanji: string;
  totalLevel: number;
  attributeSumLevel: number;
} {
  const summary = computeOverallPowerSummary(attributes, learnedBreathingStyle);
  return {
    rankName: summary.rankName,
    rankKanji: summary.rankKanji,
    totalLevel: summary.averageLevel,
    attributeSumLevel: summary.attributeSumLevel,
  };
}

export function computeAutoScreenCalibration(
  currentLayout: MobileHudLayoutMap,
  preserveCustomPositions = false
): {
  deviceProfile: string;
  width: number;
  height: number;
  recommendedHudScale: number;
  recommendedMenuScale: number;
  recommendedFov: number;
  isTouchDevice: boolean;
  clampedLayout: MobileHudLayoutMap;
} {
  const width =
    typeof window !== 'undefined'
      ? Math.round(window.visualViewport?.width || window.innerWidth)
      : 1280;
  const height =
    typeof window !== 'undefined'
      ? Math.round(window.visualViewport?.height || window.innerHeight)
      : 720;
  const isTouchDevice =
    typeof window !== 'undefined' &&
    ('ontouchstart' in window || navigator.maxTouchPoints > 0 || width < 820);

  const aspect = width / Math.max(1, height);

  let deviceProfile = 'PC Desktop (Widescreen)';
  let recommendedHudScale = 0.85;
  let recommendedMenuScale = 0.85;
  let recommendedFov = 60;

  if (width < 520 && aspect < 1) {
    deviceProfile = `Celular Retrato (${width}×${height})`;
    recommendedHudScale = 0.74;
    recommendedMenuScale = 0.78;
    recommendedFov = 72;
  } else if (width < 940 && aspect >= 1) {
    deviceProfile = `Celular Paisagem (${width}×${height})`;
    recommendedHudScale = 0.78;
    recommendedMenuScale = 0.8;
    recommendedFov = 62;
  } else if (width < 1100) {
    deviceProfile = `Tablet / Tela Compacta (${width}×${height})`;
    recommendedHudScale = 0.84;
    recommendedMenuScale = 0.84;
    recommendedFov = 62;
  } else {
    deviceProfile = `PC / Monitor (${width}×${height})`;
    recommendedHudScale = width >= 1600 ? 0.92 : 0.86;
    recommendedMenuScale = width >= 1600 ? 0.9 : 0.86;
    recommendedFov = 60;
  }

  const minMarginX = preserveCustomPositions ? 5 : width < 520 ? 12 : 8;
  const maxMarginX = 100 - minMarginX;
  const minMarginY = preserveCustomPositions ? 6 : height < 500 ? 12 : 8;
  const maxMarginY = 100 - minMarginY;

  const clampedLayout: MobileHudLayoutMap = { ...currentLayout };
  (Object.keys(clampedLayout) as MobileHudElementId[]).forEach((key) => {
    const el = clampedLayout[key];
    let x = Math.max(minMarginX, Math.min(maxMarginX, el.xPercent));
    let y = Math.max(minMarginY, Math.min(maxMarginY, el.yPercent));

    if (!preserveCustomPositions) {
      if (width < 560) {
        if (key === 'menu_panel') {
          x = 50;
          y = 8;
        } else if (key === 'clock_panel') {
          x = 50;
          y = 20;
        } else if (key === 'minimap_panel') {
          x = 84;
          y = 32;
        } else if (key === 'online_panel') {
          x = 28;
          y = 32;
        }
      } else {
        if (key === 'menu_panel' && el.xPercent === 50 && el.yPercent === 8) {
          x = 18;
          y = 10;
        } else if (key === 'clock_panel' && el.xPercent === 50 && el.yPercent === 20) {
          x = 82;
          y = 10;
        } else if (key === 'minimap_panel' && el.xPercent === 84 && el.yPercent === 32) {
          x = 34;
          y = 13;
        } else if (key === 'online_panel' && el.xPercent === 28 && el.yPercent === 32) {
          x = 65;
          y = 14;
        }
      }
    }

    clampedLayout[key] = {
      ...el,
      xPercent: Math.round(x * 10) / 10,
      yPercent: Math.round(y * 10) / 10,
    };
  });

  return {
    deviceProfile,
    width,
    height,
    recommendedHudScale,
    recommendedMenuScale,
    recommendedFov,
    isTouchDevice,
    clampedLayout,
  };
}
