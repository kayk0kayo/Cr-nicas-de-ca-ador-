import {
  ActiveQuestState,
  AttributeKey,
  AttributeProgress,
  AVAILABLE_QUESTS,
  BreathingStyleId,
  CharacterAppearance,
  createOutfitInventoryItem,
  EquippedWeaponId,
  GameSettings,
  GameStatistics,
  getAttributeNextLevelExp,
  HAIR_STYLES,
  HairStyleId,
  INITIAL_ATTRIBUTES,
  INITIAL_INVENTORY,
  InventoryItem,
  VillagerClothingId,
} from '../types/game';
import {
  INITIAL_THUNDER_PROGRESS,
  sanitizeThunderProgress,
  ThunderMasterProgress,
} from './thunderBreathing';
import {
  FlameMasterProgress,
  INITIAL_FLAME_PROGRESS,
  sanitizeFlameProgress,
} from './flameBreathing';
import {
  INITIAL_WATER_PROGRESS,
  sanitizeWaterProgress,
  WaterMasterProgress,
} from './waterBreathing';
import {
  createInitialRaikoRuinState,
  RaikoRuinState,
  sanitizeRaikoRuinState,
} from './raikoRuinSystem';
import {
  createInitialSlayerCorpsState,
  sanitizeSlayerCorpsState,
  SlayerCorpsState,
} from './slayerCorpsSystem';

export const LEGACY_STORAGE_KEY = 'lamina_crepusculo_save_v2';
export const VAULT_PRIMARY_KEY = 'lamina_crepusculo_vault_v3';
export const VAULT_MIRROR_KEY = 'lamina_crepusculo_vault_mirror_v3';
const IDB_NAME = 'lamina_crepusculo_save_db_v3';
const IDB_STORE = 'vault_store';
const IDB_CURRENT_KEY = 'current_vault';
const IDB_PREVIOUS_KEY = 'previous_vault';
const CACHE_API_NAME = 'lamina-crepusculo-save-cache-v3';
const CACHE_API_URL = '/_lamina_crepusculo_save_cache_v3.json';
const LEGACY_SPAWN_KEY = 'demon_slayer_spawn_village_id_v1';
const LEGACY_SPAWN_BOUND_KEY = 'demon_slayer_spawn_bound_v1';

export const MAX_CHARACTER_SLOTS = 6;
export const MAX_BACKUPS_PER_CHARACTER = 5;
export const MAX_DELETED_CHARACTERS = 6;

export interface SavedWorldPosition {
  x: number;
  y: number;
  z: number;
  yaw: number;
  savedAt: number;
}

export interface CharacterSaveData {
  id: string;
  createdAt: number;
  updatedAt: number;
  hasCreatedCharacter: boolean;
  playerName: string;
  appearance: CharacterAppearance;
  coins: number;
  ownedWeapons: EquippedWeaponId[];
  equippedWeapon: EquippedWeaponId;
  ownedLantern: boolean;
  equippedLantern: boolean;
  equippedConsumableId: string;
  learnedBreathingStyle: BreathingStyleId | null;
  learnedBreathingStyles: BreathingStyleId[];
  thunderMasterProgress: ThunderMasterProgress;
  flameMasterProgress: FlameMasterProgress;
  waterMasterProgress: WaterMasterProgress;
  activeQuest: ActiveQuestState | null;
  hasSeenWakeUpCutscene: boolean;
  hasCompletedTutorial: boolean;
  attributes: Record<AttributeKey, AttributeProgress>;
  inventory: InventoryItem[];
  statistics: GameStatistics;
  spawnVillageId: number;
  spawnExplicitlyBound: boolean;
  raikoRuinState: RaikoRuinState;
  emmeiRuinState: RaikoRuinState;
  mizuchiRuinState: RaikoRuinState;
  slayerCorpsState: SlayerCorpsState;
  lastWorldPosition?: SavedWorldPosition | null;
}

export type BackupReason = 'auto' | 'manual' | 'pre_switch' | 'pre_edit' | 'pre_restore' | 'world_exit';

export interface CharacterBackupSnapshot {
  snapshotId: string;
  characterId: string;
  savedAt: number;
  reason: BackupReason;
  label: string;
  data: CharacterSaveData;
}

export interface DeletedCharacterRecord {
  deletedAt: number;
  data: CharacterSaveData;
}

export interface SaveVaultV3 {
  version: 3;
  revision: number;
  updatedAt: number;
  activeCharacterId: string | null;
  characters: CharacterSaveData[];
  deletedCharacters: DeletedCharacterRecord[];
  backups: Record<string, CharacterBackupSnapshot[]>;
  settings?: Partial<GameSettings>;
}

interface SaveEnvelope {
  format: 'LDC_VAULT_V3';
  revision: number;
  updatedAt: number;
  checksum: string;
  vault: SaveVaultV3;
}

export interface CacheLayerHealth {
  localStoragePrimary: boolean;
  localStorageMirror: boolean;
  indexedDb: boolean;
  cacheApi: boolean;
  persistentStorage: boolean | null;
  lastSavedAt: number | null;
  revision: number;
  recoveredFrom: string | null;
}

export const DEFAULT_APPEARANCE: CharacterAppearance = {
  clothingStyle: 'villager_charcoal_tanjiro',
  hairStyle: 'anime_sun_breath_spiky',
  faceStyle: 'face_01_determined',
  eyeStyle: 'round_kind',
  browStyle: 'determined',
  noseStyle: 'classic_ufotable',
  mouthStyle: 'confident',
  specialMark: 'none',
  hairColor: '#1e1b24',
  eyeColor: '#dc2626',
};

export const DEFAULT_STATISTICS: GameStatistics = {
  katanaSwings: 0,
  unarmedPunches: 0,
  dummyHits: 0,
  onisDefeated: 0,
  damageDealt: 0,
  damageTaken: 0,
  distanceRunMeters: 0,
  jumpsPerformed: 0,
  exercisesCompleted: 0,
  hpRegenerated: 0,
  nightsSurvived: 0,
  playTimeSeconds: 0,
};

export function generateCharacterId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `char_${Date.now().toString(36)}_${rand}`;
}

export function cloneAttributes(
  src?: Partial<Record<AttributeKey, Partial<AttributeProgress>>>
): Record<AttributeKey, AttributeProgress> {
  const result = {} as Record<AttributeKey, AttributeProgress>;
  (Object.keys(INITIAL_ATTRIBUTES) as AttributeKey[]).forEach((k) => {
    const base = INITIAL_ATTRIBUTES[k];
    const saved = src?.[k];
    let level =
      typeof saved?.level === 'number' && Number.isFinite(saved.level) && saved.level >= 1
        ? Math.floor(saved.level)
        : base.level;
    let currentExp =
      typeof saved?.currentExp === 'number' &&
      Number.isFinite(saved.currentExp) &&
      saved.currentExp >= 0
        ? Math.floor(saved.currentExp)
        : base.currentExp;
    const curveNextExp = getAttributeNextLevelExp(k, level);
    let nextLevelExp =
      typeof saved?.nextLevelExp === 'number' &&
      Number.isFinite(saved.nextLevelExp) &&
      saved.nextLevelExp >= 10
        ? Math.min(Math.floor(saved.nextLevelExp), curveNextExp)
        : curveNextExp;

    while (currentExp >= nextLevelExp) {
      currentExp -= nextLevelExp;
      level += 1;
      nextLevelExp = getAttributeNextLevelExp(k, level);
    }

    result[k] = {
      ...base,
      level,
      currentExp,
      nextLevelExp,
    };
  });
  return result;
}

export function createFreshCharacterData(overrides?: Partial<CharacterSaveData>): CharacterSaveData {
  const now = Date.now();
  const base: CharacterSaveData = {
    id: generateCharacterId(),
    createdAt: now,
    updatedAt: now,
    hasCreatedCharacter: false,
    playerName: '',
    appearance: { ...DEFAULT_APPEARANCE },
    coins: 120,
    ownedWeapons: ['none'],
    equippedWeapon: 'none',
    ownedLantern: false,
    equippedLantern: false,
    equippedConsumableId: 'rice_onigiri',
    learnedBreathingStyle: null,
    learnedBreathingStyles: [],
    thunderMasterProgress: { ...INITIAL_THUNDER_PROGRESS },
    flameMasterProgress: { ...INITIAL_FLAME_PROGRESS },
    waterMasterProgress: { ...INITIAL_WATER_PROGRESS },
    activeQuest: null,
    hasSeenWakeUpCutscene: false,
    hasCompletedTutorial: false,
    attributes: cloneAttributes(),
    inventory: INITIAL_INVENTORY.map((item) => ({ ...item })),
    statistics: { ...DEFAULT_STATISTICS },
    spawnVillageId: 1,
    spawnExplicitlyBound: false,
    raikoRuinState: createInitialRaikoRuinState(now),
    emmeiRuinState: createInitialRaikoRuinState(now),
    mizuchiRuinState: createInitialRaikoRuinState(now),
    slayerCorpsState: createInitialSlayerCorpsState(now),
    lastWorldPosition: null,
  };
  return overrides ? sanitizeCharacterData({ ...base, ...overrides }, base.id) : base;
}

export function sanitizeActiveQuest(raw: unknown): ActiveQuestState | null {
  if (!raw || typeof raw !== 'object') return null;
  const q = raw as Record<string, unknown>;
  const template = AVAILABLE_QUESTS.find((t) => t.id === q.id);
  if (!template) return null;
  if (q.completed === true) return null;
  const rawReq =
    typeof q.treesRequired === 'number' && Number.isFinite(q.treesRequired) && q.treesRequired > 0
      ? Math.floor(q.treesRequired)
      : template.targetCount;
  const rawProg =
    typeof q.treesChopped === 'number' && Number.isFinite(q.treesChopped) && q.treesChopped >= 0
      ? Math.floor(q.treesChopped)
      : 0;
  return {
    id: template.id,
    icon: typeof q.icon === 'string' && q.icon ? q.icon : template.icon,
    title: typeof q.title === 'string' && q.title ? q.title : template.title,
    npcName: typeof q.npcName === 'string' && q.npcName ? q.npcName : template.npcName,
    villageName:
      typeof q.villageName === 'string' && q.villageName ? q.villageName : template.villageName,
    description:
      typeof q.description === 'string' && q.description ? q.description : template.description,
    unitLabel: typeof q.unitLabel === 'string' && q.unitLabel ? q.unitLabel : template.unitLabel,
    treesChopped: Math.min(rawReq, rawProg),
    treesRequired: rawReq,
    completed: false,
    rewardCoins:
      typeof q.rewardCoins === 'number' && Number.isFinite(q.rewardCoins) && q.rewardCoins >= 0
        ? Math.floor(q.rewardCoins)
        : template.rewardCoins,
    rewardExpKey: template.rewardExpKey,
    rewardExpAmount:
      typeof q.rewardExpAmount === 'number' &&
      Number.isFinite(q.rewardExpAmount) &&
      q.rewardExpAmount >= 0
        ? Math.floor(q.rewardExpAmount)
        : template.rewardExpAmount,
    autoRepeat: Boolean(q.autoRepeat),
    timesCompleted:
      typeof q.timesCompleted === 'number' &&
      Number.isFinite(q.timesCompleted) &&
      q.timesCompleted >= 0
        ? Math.floor(q.timesCompleted)
        : 0,
  };
}

export function sanitizeCharacterData(
  raw: unknown,
  fallbackId?: string
): CharacterSaveData {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const now = Date.now();
  const rawName = typeof obj.playerName === 'string' ? obj.playerName.slice(0, 28) : '';
  const hasCreated = Boolean(
    obj.hasCreatedCharacter === true || rawName.trim().length >= 2
  );

  const rawAppearance = (
    obj.appearance && typeof obj.appearance === 'object' ? obj.appearance : {}
  ) as Record<string, unknown>;
  const resolvedClothing = (
    typeof rawAppearance.clothingStyle === 'string'
      ? rawAppearance.clothingStyle
      : typeof rawAppearance.haoriStyle === 'string'
      ? rawAppearance.haoriStyle
      : DEFAULT_APPEARANCE.clothingStyle
  ) as VillagerClothingId;

  const rawHair = typeof rawAppearance.hairStyle === 'string' ? rawAppearance.hairStyle : '';
  const validHairStyle = (
    HAIR_STYLES.some((h) => h.id === rawHair) ? rawHair : DEFAULT_APPEARANCE.hairStyle
  ) as HairStyleId;

  const appearance: CharacterAppearance = {
    ...DEFAULT_APPEARANCE,
    ...(rawAppearance as Partial<CharacterAppearance>),
    clothingStyle: resolvedClothing,
    hairStyle: validHairStyle,
    faceStyle:
      (typeof rawAppearance.faceStyle === 'string' && rawAppearance.faceStyle
        ? rawAppearance.faceStyle
        : DEFAULT_APPEARANCE.faceStyle) as CharacterAppearance['faceStyle'],
  };

  const ownedWeapons: EquippedWeaponId[] = Array.isArray(obj.ownedWeapons)
    ? Array.from(
        new Set([
          'none' as EquippedWeaponId,
          ...(obj.ownedWeapons.filter((w): w is EquippedWeaponId => typeof w === 'string')),
        ])
      )
    : ['none'];

  const rawEqWeapon = typeof obj.equippedWeapon === 'string' ? (obj.equippedWeapon as EquippedWeaponId) : 'none';
  const equippedWeapon: EquippedWeaponId = ownedWeapons.includes(rawEqWeapon) ? rawEqWeapon : 'none';

  const attributes = cloneAttributes(
    obj.attributes as Partial<Record<AttributeKey, Partial<AttributeProgress>>> | undefined
  );

  let inventory: InventoryItem[];
  if (Array.isArray(obj.inventory)) {
    const filtered = (obj.inventory as InventoryItem[])
      .filter(
        (it) =>
          it &&
          typeof it === 'object' &&
          typeof it.id === 'string' &&
          typeof it.quantity === 'number' &&
          it.quantity > 0 &&
          (!it.weaponId || ownedWeapons.includes(it.weaponId))
      )
      .map((it) => ({ ...it }));
    if (hasCreated) {
      const migrated = filtered
        .filter((it) => it.id !== 'villager_clothes_item')
        .map((it) => {
          if (
            it.category === 'traje' &&
            it.id.startsWith('traje_') &&
            typeof it.statEffect === 'string' &&
            it.statEffect.includes('Defesa Base')
          ) {
            return {
              ...it,
              statEffect: it.statEffect.replace(/^\+\d+\s*Defesa Base\s*·\s*/i, 'Traje Inicial · '),
            };
          }
          return it;
        });
      const hasBaseOutfit = migrated.some(
        (it) => it.category === 'traje' && it.garmentSlot !== 'haori' && !it.storeHaoriId
      );
      if (!hasBaseOutfit) {
        migrated.unshift(createOutfitInventoryItem(resolvedClothing));
      }
      inventory = migrated;
    } else {
      inventory = filtered;
    }
  } else if (hasCreated) {
    inventory = [
      createOutfitInventoryItem(resolvedClothing),
      ...INITIAL_INVENTORY.filter((it) => it.quantity > 0).map((it) => ({ ...it })),
    ];
  } else {
    inventory = INITIAL_INVENTORY.map((it) => ({ ...it }));
  }

  const rawStats = (
    obj.statistics && typeof obj.statistics === 'object' ? obj.statistics : {}
  ) as Partial<GameStatistics>;
  const statistics: GameStatistics = {
    ...DEFAULT_STATISTICS,
    ...rawStats,
  };

  const rawBreathing =
    typeof obj.learnedBreathingStyle === 'string' && obj.learnedBreathingStyle !== 'water'
      ? obj.learnedBreathingStyle
      : null;
  const rawBreathingList = Array.isArray(obj.learnedBreathingStyles)
    ? Array.from(
        new Set(
          (obj.learnedBreathingStyles as unknown[]).filter(
            (s): s is BreathingStyleId => typeof s === 'string' && s.trim().length > 0 && s !== 'water'
          )
        )
      )
    : [];
  if (rawBreathing && !rawBreathingList.includes(rawBreathing)) {
    rawBreathingList.push(rawBreathing);
  }
  const activeBreathing = rawBreathing || rawBreathingList[0] || null;

  const rawSpawn = typeof obj.spawnVillageId === 'number' ? Math.floor(obj.spawnVillageId) : 1;
  const spawnVillageId = rawSpawn >= 1 && rawSpawn <= 8 ? rawSpawn : 1;
  const spawnExplicitlyBound = Boolean(obj.spawnExplicitlyBound || spawnVillageId !== 1);

  const rawEqConsumable =
    typeof obj.equippedConsumableId === 'string' && obj.equippedConsumableId.trim().length > 0
      ? obj.equippedConsumableId
      : 'rice_onigiri';
  const hasSavedConsumable = inventory.some(
    (it) => it.id === rawEqConsumable && it.category === 'consumivel' && it.quantity > 0
  );
  const firstAvailableConsumable = inventory.find(
    (it) => it.category === 'consumivel' && it.quantity > 0
  );
  const equippedConsumableId = hasSavedConsumable
    ? rawEqConsumable
    : firstAvailableConsumable?.id || rawEqConsumable || 'rice_onigiri';

  let lastWorldPosition: SavedWorldPosition | null = null;
  if (obj.lastWorldPosition && typeof obj.lastWorldPosition === 'object') {
    const lp = obj.lastWorldPosition as Record<string, unknown>;
    if (
      typeof lp.x === 'number' &&
      Number.isFinite(lp.x) &&
      typeof lp.y === 'number' &&
      Number.isFinite(lp.y) &&
      typeof lp.z === 'number' &&
      Number.isFinite(lp.z) &&
      typeof lp.yaw === 'number' &&
      Number.isFinite(lp.yaw)
    ) {
      lastWorldPosition = {
        x: Math.max(-12000, Math.min(12000, lp.x)),
        y: Math.max(-200, Math.min(1000, lp.y)),
        z: Math.max(-12000, Math.min(12000, lp.z)),
        yaw: lp.yaw,
        savedAt: typeof lp.savedAt === 'number' && Number.isFinite(lp.savedAt) ? lp.savedAt : now,
      };
    }
  }

  return {
    id: typeof obj.id === 'string' && obj.id.trim().length > 0 ? obj.id : fallbackId || generateCharacterId(),
    createdAt: typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt) ? obj.createdAt : now,
    updatedAt: typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) ? obj.updatedAt : now,
    hasCreatedCharacter: hasCreated,
    playerName: rawName,
    appearance,
    coins: typeof obj.coins === 'number' && Number.isFinite(obj.coins) && obj.coins >= 0 ? Math.floor(obj.coins) : 120,
    ownedWeapons,
    equippedWeapon,
    ownedLantern: Boolean(obj.ownedLantern),
    equippedLantern: Boolean(obj.ownedLantern && obj.equippedLantern),
    equippedConsumableId,
    learnedBreathingStyle: activeBreathing,
    learnedBreathingStyles: rawBreathingList,
    thunderMasterProgress: sanitizeThunderProgress(obj.thunderMasterProgress),
    flameMasterProgress: sanitizeFlameProgress(obj.flameMasterProgress),
    waterMasterProgress: sanitizeWaterProgress(obj.waterMasterProgress),
    activeQuest: sanitizeActiveQuest(obj.activeQuest),
    hasSeenWakeUpCutscene: Boolean(obj.hasSeenWakeUpCutscene),
    hasCompletedTutorial: Boolean(obj.hasCompletedTutorial),
    attributes,
    inventory,
    statistics,
    spawnVillageId,
    spawnExplicitlyBound,
    raikoRuinState: sanitizeRaikoRuinState(obj.raikoRuinState, now),
    emmeiRuinState: sanitizeRaikoRuinState(obj.emmeiRuinState, now),
    mizuchiRuinState: sanitizeRaikoRuinState(obj.mizuchiRuinState, now),
    slayerCorpsState: sanitizeSlayerCorpsState(obj.slayerCorpsState, now),
    lastWorldPosition,
  };
}

export function cloneCharacterData(char: CharacterSaveData): CharacterSaveData {
  return sanitizeCharacterData(JSON.parse(JSON.stringify(char)), char.id);
}

/** Deterministic FNV-1a 32-bit hex checksum to detect torn/corrupted writes */
export function computeSaveChecksum(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

function wrapEnvelope(vault: SaveVaultV3): string {
  const vaultJson = JSON.stringify(vault);
  const checksum = computeSaveChecksum(vaultJson);
  const env: SaveEnvelope = {
    format: 'LDC_VAULT_V3',
    revision: vault.revision,
    updatedAt: vault.updatedAt,
    checksum,
    vault,
  };
  return JSON.stringify(env);
}

function sanitizeVault(raw: unknown): SaveVaultV3 | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.characters)) return null;

  const seenIds = new Set<string>();
  const characters: CharacterSaveData[] = [];
  for (const rawChar of obj.characters) {
    if (characters.length >= MAX_CHARACTER_SLOTS) break;
    const clean = sanitizeCharacterData(rawChar);
    if (!clean.hasCreatedCharacter) continue;
    if (seenIds.has(clean.id)) {
      clean.id = generateCharacterId();
    }
    seenIds.add(clean.id);
    characters.push(clean);
  }

  const deletedCharacters: DeletedCharacterRecord[] = [];
  if (Array.isArray(obj.deletedCharacters)) {
    for (const rec of obj.deletedCharacters) {
      if (deletedCharacters.length >= MAX_DELETED_CHARACTERS) break;
      if (rec && typeof rec === 'object' && 'data' in rec) {
        const r = rec as Record<string, unknown>;
        const cleanData = sanitizeCharacterData(r.data);
        if (cleanData.hasCreatedCharacter) {
          deletedCharacters.push({
            deletedAt: typeof r.deletedAt === 'number' ? r.deletedAt : Date.now(),
            data: cleanData,
          });
        }
      }
    }
  }

  const backups: Record<string, CharacterBackupSnapshot[]> = {};
  if (obj.backups && typeof obj.backups === 'object') {
    const rawBackups = obj.backups as Record<string, unknown>;
    for (const [charId, list] of Object.entries(rawBackups)) {
      if (!Array.isArray(list)) continue;
      const validList: CharacterBackupSnapshot[] = [];
      for (const snap of list) {
        if (!snap || typeof snap !== 'object') continue;
        const s = snap as Record<string, unknown>;
        const cleanData = sanitizeCharacterData(s.data, charId);
        if (!cleanData.hasCreatedCharacter) continue;
        validList.push({
          snapshotId:
            typeof s.snapshotId === 'string' && s.snapshotId
              ? s.snapshotId
              : `snap_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          characterId: charId,
          savedAt: typeof s.savedAt === 'number' ? s.savedAt : Date.now(),
          reason: (typeof s.reason === 'string' ? s.reason : 'auto') as BackupReason,
          label: typeof s.label === 'string' ? s.label : 'Backup Automático',
          data: cleanData,
        });
      }
      if (validList.length > 0) {
        backups[charId] = validList
          .sort((a, b) => b.savedAt - a.savedAt)
          .slice(0, MAX_BACKUPS_PER_CHARACTER);
      }
    }
  }

  const rawActiveId = typeof obj.activeCharacterId === 'string' ? obj.activeCharacterId : null;
  const activeCharacterId =
    rawActiveId && characters.some((c) => c.id === rawActiveId)
      ? rawActiveId
      : characters[0]?.id ?? null;

  return {
    version: 3,
    revision: typeof obj.revision === 'number' && Number.isFinite(obj.revision) ? Math.max(1, Math.floor(obj.revision)) : 1,
    updatedAt: typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) ? obj.updatedAt : Date.now(),
    activeCharacterId,
    characters,
    deletedCharacters,
    backups,
    settings:
      obj.settings && typeof obj.settings === 'object'
        ? (obj.settings as Partial<GameSettings>)
        : undefined,
  };
}

function parseEnvelopeString(raw: string | null): SaveVaultV3 | null {
  if (!raw || raw.trim().length < 2) return null;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (parsed && parsed.format === 'LDC_VAULT_V3' && parsed.vault && typeof parsed.checksum === 'string') {
      const vaultJson = JSON.stringify(parsed.vault);
      const expected = computeSaveChecksum(vaultJson);
      if (expected !== parsed.checksum) {
        return null;
      }
      return sanitizeVault(parsed.vault);
    }
    // Also allow unwrapped V3 vault object
    if (parsed && parsed.version === 3 && Array.isArray(parsed.characters)) {
      return sanitizeVault(parsed);
    }
    return null;
  } catch {
    return null;
  }
}

function readLegacySpawn(): { villageId: number; isBound: boolean } {
  if (typeof window === 'undefined') return { villageId: 1, isBound: false };
  try {
    const raw = window.localStorage.getItem(LEGACY_SPAWN_KEY);
    const parsed = raw ? Number(raw) : 1;
    const villageId = parsed >= 1 && parsed <= 7 ? parsed : 1;
    const isBound = window.localStorage.getItem(LEGACY_SPAWN_BOUND_KEY) === '1' || villageId !== 1;
    return { villageId, isBound };
  } catch {
    return { villageId: 1, isBound: false };
  }
}

function migrateLegacySave(): SaveVaultV3 | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return null;

    const legacySpawn = readLegacySpawn();
    const char = sanitizeCharacterData(
      {
        ...parsed,
        spawnVillageId: legacySpawn.villageId,
        spawnExplicitlyBound: legacySpawn.isBound,
      },
      'char_legacy_slot_1'
    );

    const characters = char.hasCreatedCharacter ? [char] : [];
    const now = Date.now();
    const backups: Record<string, CharacterBackupSnapshot[]> = {};
    if (char.hasCreatedCharacter) {
      backups[char.id] = [
        {
          snapshotId: `snap_migrated_${now.toString(36)}`,
          characterId: char.id,
          savedAt: now,
          reason: 'auto',
          label: 'Backup Inicial (Migração Segura)',
          data: cloneCharacterData(char),
        },
      ];
    }

    return {
      version: 3,
      revision: 1,
      updatedAt: now,
      activeCharacterId: char.hasCreatedCharacter ? char.id : null,
      characters,
      deletedCharacters: [],
      backups,
      settings:
        parsed.settings && typeof parsed.settings === 'object'
          ? (parsed.settings as Partial<GameSettings>)
          : undefined,
    };
  } catch {
    return null;
  }
}

export function createEmptyVault(settings?: Partial<GameSettings>): SaveVaultV3 {
  return {
    version: 3,
    revision: 0,
    updatedAt: Date.now(),
    activeCharacterId: null,
    characters: [],
    deletedCharacters: [],
    backups: {},
    settings,
  };
}

function isVaultBetter(candidate: SaveVaultV3, baseline: SaveVaultV3): boolean {
  // Always prefer a vault with actual characters over an empty vault
  if (candidate.characters.length > 0 && baseline.characters.length === 0) return true;
  if (candidate.characters.length === 0 && baseline.characters.length > 0) return false;
  if (candidate.revision !== baseline.revision) {
    return candidate.revision > baseline.revision;
  }
  return candidate.updatedAt > baseline.updatedAt;
}

/** Synchronous fast boot load from Primary localStorage, Mirror localStorage, or Legacy v2 */
export function loadVaultSync(): { vault: SaveVaultV3; recoveredFrom: string | null } {
  if (typeof window === 'undefined') {
    return { vault: createEmptyVault(), recoveredFrom: null };
  }

  let primaryVault: SaveVaultV3 | null = null;
  let mirrorVault: SaveVaultV3 | null = null;

  try {
    primaryVault = parseEnvelopeString(window.localStorage.getItem(VAULT_PRIMARY_KEY));
  } catch {
    primaryVault = null;
  }
  try {
    mirrorVault = parseEnvelopeString(window.localStorage.getItem(VAULT_MIRROR_KEY));
  } catch {
    mirrorVault = null;
  }

  if (primaryVault && mirrorVault) {
    if (isVaultBetter(mirrorVault, primaryVault)) {
      return { vault: mirrorVault, recoveredFrom: 'Espelho Local' };
    }
    return { vault: primaryVault, recoveredFrom: null };
  }
  if (primaryVault) {
    return { vault: primaryVault, recoveredFrom: null };
  }
  if (mirrorVault) {
    return { vault: mirrorVault, recoveredFrom: 'Espelho Local' };
  }

  const migrated = migrateLegacySave();
  if (migrated) {
    return {
      vault: migrated,
      recoveredFrom: migrated.characters.length > 0 ? 'Save Legado (Migrado)' : null,
    };
  }

  return { vault: createEmptyVault(), recoveredFrom: null };
}

// =========================================================================
// IndexedDB Layer (Independent Persistent Cache Engine)
// =========================================================================
function openSaveDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readIdbEnvelopes(): Promise<{
  current: SaveVaultV3 | null;
  previous: SaveVaultV3 | null;
  available: boolean;
}> {
  const db = await openSaveDb();
  if (!db) return { current: null, previous: null, available: false };
  try {
    const readKey = (key: string) =>
      new Promise<string | null>((resolve) => {
        try {
          const tx = db.transaction(IDB_STORE, 'readonly');
          const store = tx.objectStore(IDB_STORE);
          const req = store.get(key);
          req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : null);
          req.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      });
    const [curRaw, prevRaw] = await Promise.all([
      readKey(IDB_CURRENT_KEY),
      readKey(IDB_PREVIOUS_KEY),
    ]);
    db.close();
    return {
      current: parseEnvelopeString(curRaw),
      previous: parseEnvelopeString(prevRaw),
      available: true,
    };
  } catch {
    try {
      db.close();
    } catch {
      // Ignore
    }
    return { current: null, previous: null, available: false };
  }
}

async function writeIdbEnvelope(serializedEnvelope: string): Promise<boolean> {
  const db = await openSaveDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      const getCur = store.get(IDB_CURRENT_KEY);
      getCur.onsuccess = () => {
        if (typeof getCur.result === 'string' && getCur.result.length > 0) {
          store.put(getCur.result, IDB_PREVIOUS_KEY);
        }
        store.put(serializedEnvelope, IDB_CURRENT_KEY);
      };
      getCur.onerror = () => {
        store.put(serializedEnvelope, IDB_CURRENT_KEY);
      };
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      try {
        db.close();
      } catch {
        // Ignore
      }
      resolve(false);
    }
  });
}

// =========================================================================
// Browser Cache API Layer (4th Independent Persistent Mirror)
// =========================================================================
async function readCacheApiVault(): Promise<{ vault: SaveVaultV3 | null; available: boolean }> {
  if (typeof window === 'undefined' || !('caches' in window)) {
    return { vault: null, available: false };
  }
  try {
    const cache = await window.caches.open(CACHE_API_NAME);
    const resp = await cache.match(CACHE_API_URL);
    if (!resp) return { vault: null, available: true };
    const text = await resp.text();
    return { vault: parseEnvelopeString(text), available: true };
  } catch {
    return { vault: null, available: false };
  }
}

async function writeCacheApiEnvelope(serializedEnvelope: string): Promise<boolean> {
  if (typeof window === 'undefined' || !('caches' in window)) {
    return false;
  }
  try {
    const cache = await window.caches.open(CACHE_API_NAME);
    const resp = new Response(serializedEnvelope, {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'X-Save-Cache': 'LDC_VAULT_V3',
      },
    });
    await cache.put(CACHE_API_URL, resp);
    return true;
  } catch {
    return false;
  }
}

export async function requestBrowserPersistentStorage(): Promise<boolean | null> {
  if (typeof navigator === 'undefined' || !navigator.storage) return null;
  try {
    if (typeof navigator.storage.persisted === 'function') {
      const already = await navigator.storage.persisted();
      if (already) return true;
    }
    if (typeof navigator.storage.persist === 'function') {
      return await navigator.storage.persist();
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Checks IndexedDB and Browser Cache API on startup to recover saves if
 * localStorage was cleared, corrupted, or has an older revision.
 */
export async function hydrateVaultFromDeepCaches(currentVault: SaveVaultV3): Promise<{
  vault: SaveVaultV3;
  recoveredFrom: string | null;
  indexedDbAvailable: boolean;
  cacheApiAvailable: boolean;
}> {
  const [idbRes, cacheRes] = await Promise.all([readIdbEnvelopes(), readCacheApiVault()]);
  let best = currentVault;
  let recoveredFrom: string | null = null;

  if (idbRes.current && isVaultBetter(idbRes.current, best)) {
    best = idbRes.current;
    recoveredFrom = 'Cache IndexedDB';
  }
  if (idbRes.previous && isVaultBetter(idbRes.previous, best)) {
    best = idbRes.previous;
    recoveredFrom = 'Cache IndexedDB (Revisão Anterior)';
  }
  if (cacheRes.vault && isVaultBetter(cacheRes.vault, best)) {
    best = cacheRes.vault;
    recoveredFrom = 'Cache API do Navegador';
  }

  return {
    vault: best,
    recoveredFrom,
    indexedDbAvailable: idbRes.available,
    cacheApiAvailable: cacheRes.available,
  };
}

function writeLegacyMirror(vault: SaveVaultV3) {
  if (typeof window === 'undefined') return;
  const active =
    vault.characters.find((c) => c.id === vault.activeCharacterId) || vault.characters[0];
  if (!active) return;
  try {
    const legacyPayload = {
      hasCreatedCharacter: active.hasCreatedCharacter,
      playerName: active.playerName,
      appearance: active.appearance,
      coins: active.coins,
      ownedWeapons: active.ownedWeapons,
      equippedWeapon: active.equippedWeapon,
      ownedLantern: active.ownedLantern,
      equippedLantern: active.equippedLantern,
      learnedBreathingStyle: active.learnedBreathingStyle,
      learnedBreathingStyles: active.learnedBreathingStyles,
      thunderMasterProgress: active.thunderMasterProgress,
      flameMasterProgress: active.flameMasterProgress,
      hasSeenWakeUpCutscene: active.hasSeenWakeUpCutscene,
      attributes: active.attributes,
      inventory: active.inventory,
      statistics: active.statistics,
      settings: vault.settings,
    };
    window.localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(legacyPayload));
    window.localStorage.setItem(LEGACY_SPAWN_KEY, String(active.spawnVillageId));
    if (active.spawnExplicitlyBound) {
      window.localStorage.setItem(LEGACY_SPAWN_BOUND_KEY, '1');
    } else {
      window.localStorage.removeItem(LEGACY_SPAWN_BOUND_KEY);
    }
  } catch {
    // Ignore quota errors on legacy mirror
  }
}

export function persistVaultSyncLayers(
  vault: SaveVaultV3,
  options?: { allowEmptyOverwrite?: boolean }
): { serialized: string; primaryOk: boolean; mirrorOk: boolean } {
  if (typeof window === 'undefined') {
    return { serialized: '', primaryOk: false, mirrorOk: false };
  }

  // Empty-overwrite guard: never silently wipe existing saved characters unless explicitly allowed
  if (!options?.allowEmptyOverwrite && vault.characters.length === 0) {
    const existing = parseEnvelopeString(window.localStorage.getItem(VAULT_PRIMARY_KEY));
    if (existing && existing.characters.length > 0) {
      return { serialized: '', primaryOk: true, mirrorOk: true };
    }
  }

  const serialized = wrapEnvelope(vault);
  let primaryOk = false;
  let mirrorOk = false;

  try {
    window.localStorage.setItem(VAULT_PRIMARY_KEY, serialized);
    primaryOk = true;
  } catch {
    // Quota error? Try stripping oldest backup snapshots from a compact copy so active characters NEVER fail to save!
    try {
      const compactVault: SaveVaultV3 = {
        ...vault,
        backups: {},
        deletedCharacters: vault.deletedCharacters.slice(0, 2),
      };
      const compactSerialized = wrapEnvelope(compactVault);
      window.localStorage.setItem(VAULT_PRIMARY_KEY, compactSerialized);
      primaryOk = true;
    } catch {
      primaryOk = false;
    }
  }

  try {
    window.localStorage.setItem(VAULT_MIRROR_KEY, serialized);
    mirrorOk = true;
  } catch {
    mirrorOk = false;
  }

  writeLegacyMirror(vault);
  return { serialized, primaryOk, mirrorOk };
}

export async function persistVaultAllLayers(
  vault: SaveVaultV3,
  options?: { allowEmptyOverwrite?: boolean }
): Promise<{
  primaryOk: boolean;
  mirrorOk: boolean;
  indexedDbOk: boolean;
  cacheApiOk: boolean;
}> {
  const { serialized, primaryOk, mirrorOk } = persistVaultSyncLayers(vault, options);
  if (!serialized) {
    return { primaryOk, mirrorOk, indexedDbOk: false, cacheApiOk: false };
  }
  const [indexedDbOk, cacheApiOk] = await Promise.all([
    writeIdbEnvelope(serialized),
    writeCacheApiEnvelope(serialized),
  ]);
  return { primaryOk, mirrorOk, indexedDbOk, cacheApiOk };
}

// =========================================================================
// Rolling Checkpoint Backups
// =========================================================================
function characterSignature(c: CharacterSaveData): string {
  const attrSig = (Object.keys(c.attributes) as AttributeKey[])
    .map((k) => `${k}:${c.attributes[k].level}:${c.attributes[k].currentExp}`)
    .join('|');
  return `${c.playerName}#${c.coins}#${c.equippedWeapon}#${c.ownedWeapons.length}#${c.inventory.length}#${c.learnedBreathingStyle || ''}#${c.learnedBreathingStyles.join(',')}#${c.spawnVillageId}#${c.statistics.onisDefeated}#${c.appearance.clothingStyle}#${c.appearance.hairStyle}#${attrSig}`;
}

export function appendBackupSnapshot(
  vault: SaveVaultV3,
  character: CharacterSaveData,
  reason: BackupReason,
  customLabel?: string
): SaveVaultV3 {
  if (!character.hasCreatedCharacter) return vault;
  const existing = vault.backups[character.id] || [];

  // Avoid duplicate auto snapshots when nothing meaningful changed since last checkpoint
  if (reason === 'auto' && existing.length > 0) {
    if (characterSignature(existing[0].data) === characterSignature(character)) {
      return vault;
    }
  }

  const defaultLabels: Record<BackupReason, string> = {
    auto: 'Backup Automático',
    manual: 'Ponto Manual de Segurança',
    pre_switch: 'Antes de Trocar Personagem',
    pre_edit: 'Antes de Alterar Aparência',
    pre_restore: 'Antes de Restaurar Backup',
    world_exit: 'Retorno do Mundo 3D',
  };

  const now = Date.now();
  const snap: CharacterBackupSnapshot = {
    snapshotId: `snap_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    characterId: character.id,
    savedAt: now,
    reason,
    label: customLabel || defaultLabels[reason],
    data: cloneCharacterData(character),
  };

  const nextList = [snap, ...existing].slice(0, MAX_BACKUPS_PER_CHARACTER);
  return {
    ...vault,
    backups: {
      ...vault.backups,
      [character.id]: nextList,
    },
  };
}

// =========================================================================
// Portable Export / Recovery Code / Import
// =========================================================================
function utf8ToBase64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToUtf8(b64: string): string {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function exportCharacterAsJson(character: CharacterSaveData): string {
  const payload = {
    format: 'LDC_CHAR_V1',
    exportedAt: Date.now(),
    checksum: computeSaveChecksum(JSON.stringify(character)),
    character,
  };
  return JSON.stringify(payload, null, 2);
}

export function exportVaultAsJson(vault: SaveVaultV3): string {
  const payload = {
    format: 'LDC_VAULT_EXPORT_V3',
    exportedAt: Date.now(),
    checksum: computeSaveChecksum(JSON.stringify(vault)),
    vault,
  };
  return JSON.stringify(payload, null, 2);
}

export function encodeCharacterRecoveryCode(character: CharacterSaveData): string {
  const compact = JSON.stringify(character);
  const sum = computeSaveChecksum(compact);
  return `LDC1:${sum}:${utf8ToBase64(compact)}`;
}

export type ImportedSaveResult =
  | { kind: 'character'; character: CharacterSaveData }
  | { kind: 'vault'; vault: SaveVaultV3 }
  | { kind: 'error'; message: string };

export function parseImportedSaveText(rawInput: string): ImportedSaveResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { kind: 'error', message: 'Cole um código de recuperação ou selecione um arquivo .json.' };
  }

  // Format 1: Compact Recovery Code `LDC1:<checksum>:<base64>`
  if (trimmed.startsWith('LDC1:')) {
    const parts = trimmed.split(':');
    if (parts.length !== 3) {
      return { kind: 'error', message: 'Código de recuperação incompleto ou malformado.' };
    }
    const [, expectedSum, b64] = parts;
    try {
      const jsonStr = base64ToUtf8(b64.replace(/\s+/g, ''));
      if (computeSaveChecksum(jsonStr) !== expectedSum) {
        return { kind: 'error', message: 'Falha de integridade: o código de save foi alterado ou cortado.' };
      }
      const parsed = JSON.parse(jsonStr);
      const clean = sanitizeCharacterData(parsed);
      if (!clean.hasCreatedCharacter) {
        return { kind: 'error', message: 'O código não contém um personagem válido.' };
      }
      return { kind: 'character', character: clean };
    } catch {
      return { kind: 'error', message: 'Não foi possível decodificar o código de recuperação.' };
    }
  }

  // Format 2: JSON (Single character export, full vault export, raw vault envelope, or legacy v2 save)
  try {
    const parsed = JSON.parse(trimmed) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') {
      return { kind: 'error', message: 'Arquivo JSON inválido.' };
    }

    if (parsed.format === 'LDC_CHAR_V1' && parsed.character) {
      if (
        typeof parsed.checksum === 'string' &&
        computeSaveChecksum(JSON.stringify(parsed.character)) !== parsed.checksum
      ) {
        return { kind: 'error', message: 'Checksum inválido no arquivo do personagem.' };
      }
      const clean = sanitizeCharacterData(parsed.character);
      if (!clean.hasCreatedCharacter) {
        return { kind: 'error', message: 'Personagem inválido no arquivo.' };
      }
      return { kind: 'character', character: clean };
    }

    if (
      (parsed.format === 'LDC_VAULT_EXPORT_V3' || parsed.format === 'LDC_VAULT_V3') &&
      parsed.vault
    ) {
      if (
        typeof parsed.checksum === 'string' &&
        computeSaveChecksum(JSON.stringify(parsed.vault)) !== parsed.checksum
      ) {
        return { kind: 'error', message: 'Checksum inválido no arquivo de cofre.' };
      }
      const cleanVault = sanitizeVault(parsed.vault);
      if (!cleanVault || cleanVault.characters.length === 0) {
        return { kind: 'error', message: 'O cofre importado não possui personagens válidos.' };
      }
      return { kind: 'vault', vault: cleanVault };
    }

    if (parsed.version === 3 && Array.isArray(parsed.characters)) {
      const cleanVault = sanitizeVault(parsed);
      if (!cleanVault || cleanVault.characters.length === 0) {
        return { kind: 'error', message: 'O arquivo não possui personagens válidos.' };
      }
      return { kind: 'vault', vault: cleanVault };
    }

    // Legacy single-character JSON
    const legacyChar = sanitizeCharacterData(parsed);
    if (legacyChar.hasCreatedCharacter) {
      return { kind: 'character', character: legacyChar };
    }

    return { kind: 'error', message: 'Formato de save não reconhecido.' };
  } catch {
    return { kind: 'error', message: 'JSON inválido. Verifique se o arquivo ou código está completo.' };
  }
}

export function triggerJsonDownload(filename: string, content: string): void {
  if (typeof window === 'undefined') return;
  const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
