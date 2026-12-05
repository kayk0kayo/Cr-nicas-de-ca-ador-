import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, Globe, Lock, RefreshCw, Save, ShieldCheck, Users } from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { CharacterPreview3D } from './components/CharacterPreview3D';
import { CharacterVaultModal, VaultModalTab } from './components/CharacterVaultModal';
import { GameGuideView } from './components/GameGuideView';
import { GeralPowerCard } from './components/GeralPowerCard';
import { GraphicsSettingsPanel } from './components/GraphicsSettingsPanel';
import { HudEditorModal, MobileHudEditor } from './components/MobileHudEditor';
import { OpenWorld3D } from './components/OpenWorld3D';
import { GAME_VERSION, ONLINE_SERVER_NAME, WorldMode } from './shared/onlineProtocol';
import { fetchOnlineServerStatus } from './utils/onlineClient';
import { ProceduralKatanaSvg } from './components/ProceduralKatanaSvg';
import {
  TaishoItemIcon,
  TaishoProtagonistPortrait,
  TaishoWisteriaSprig,
} from './components/TaishoArt';
import {
  computeScaledBreathingAdmission,
  createOniHornInventoryItem,
  formatThunderFormRequirements,
  INITIAL_THUNDER_PROGRESS,
  isThunderFormUnlocked,
  ONI_HORN_ITEM_ID,
  sanitizeThunderProgress,
  THUNDER_ADMISSION_HORNS,
  THUNDER_ADMISSION_MON,
  THUNDER_BREATHING_FORMS,
  THUNDER_BREATHING_NAME,
  THUNDER_TRIAL_METAS,
  ThunderMasterProgress,
} from './utils/thunderBreathing';
import {
  FLAME_ADMISSION_HORNS,
  FLAME_ADMISSION_MON,
  FLAME_BREATHING_FORMS,
  FLAME_BREATHING_NAME,
  FLAME_TRIAL_METAS,
  FlameMasterProgress,
  formatFlameFormRequirements,
  INITIAL_FLAME_PROGRESS,
  isFlameFormUnlocked,
  sanitizeFlameProgress,
} from './utils/flameBreathing';
import {
  formatWaterFormRequirements,
  INITIAL_WATER_PROGRESS,
  isWaterFormUnlocked,
  sanitizeWaterProgress,
  WATER_ADMISSION_HORNS,
  WATER_ADMISSION_MON,
  WATER_BREATHING_FORMS,
  WATER_BREATHING_NAME,
  WaterMasterProgress,
} from './utils/waterBreathing';
import {
  buildNichirinCustomSpec,
  createFinalSelectionNichirinItem,
  createInitialSlayerCorpsState,
  createKisatsutaiUniformItem,
  getNextSlayerRankMeta,
  getSlayerRankMeta,
  getSlayerXpMultiplier,
  NICHIRIN_COLOR_PRESETS,
  rollRandomNichirinColor,
  sanitizeSlayerCorpsState,
  SlayerCorpsState,
  syncCrowMissionRotation,
} from './utils/slayerCorpsSystem';
import {
  createInitialRaikoRuinState,
  RaikoRuinState,
  RuinId,
  sanitizeRaikoRuinState,
} from './utils/raikoRuinSystem';
import {
  ActiveQuestState,
  ANIME_BROW_STYLES,
  ANIME_EYE_STYLES,
  ANIME_FACE_STYLES,
  ANIME_MOUTH_STYLES,
  ANIME_NOSE_STYLES,
  ANIME_SPECIAL_MARKS,
  AttributeKey,
  AttributeProgress,
  BreathingStyleId,
  CharacterAppearance,
  computeAttributeValue,
  computeAutoScreenCalibration,
  computeBreathingStats,
  computeOverallPowerSummary,
  createConsumableInventoryItem,
  createOutfitInventoryItem,
  createStoreGarmentInventoryItem,
  DEFAULT_MOBILE_HUD_LAYOUT,
  EquippedWeaponId,
  FloatingGainEvent,
  GameSettings,
  GameStatistics,
  getAttributeNextLevelExp,
  getKatanaProceduralSpec,
  getWeaponInfo,
  HAIR_STYLES,
  HubTab,
  INITIAL_ATTRIBUTES,
  INITIAL_INVENTORY,
  InventoryItem,
  MobileHudLayoutMap,
  ScreenPhase,
  VILLAGE_LANTERN,
  VILLAGER_CLOTHING_STYLES,
  VillagerClothingId,
  VillageWeaponInfo,
} from './types/game';
import {
  loadSavedMobileHudConfig,
  sanitizeMobileHudLayout,
  saveMobileHudConfig,
} from './utils/mobileHudStorage';
import {
  appendBackupSnapshot,
  BackupReason,
  CacheLayerHealth,
  CharacterBackupSnapshot,
  CharacterSaveData,
  cloneCharacterData,
  createFreshCharacterData,
  DEFAULT_APPEARANCE,
  DEFAULT_STATISTICS,
  generateCharacterId,
  hydrateVaultFromDeepCaches,
  loadVaultSync,
  MAX_CHARACTER_SLOTS,
  MAX_DELETED_CHARACTERS,
  persistVaultAllLayers,
  persistVaultSyncLayers,
  requestBrowserPersistentStorage,
  SavedWorldPosition,
  SaveVaultV3,
} from './utils/saveCacheManager';
import { StoreGarmentCatalogItem } from './utils/clothingStore3d';
import { soundEngine } from './utils/sound';
import { setLowTextureQualityMode } from './utils/textures';
import { useWindowManager } from './utils/windowManager';

const PRESET_NAMES = [
  'Kenshin Kamado',
  'Renji Tomioka',
  'Akira Rengoku',
  'Haru Tokito',
  'Sora Agatsuma',
];

const HAIR_COLORS: [string, string][] = [
  ['#1e1b24', 'Ébano'],
  ['#4a151b', 'Borgonha Escuro'],
  ['#7f1d1d', 'Carmesim'],
  ['#f59e0b', 'Dourado'],
  ['#e2e8f0', 'Prata'],
  ['#1e3a8a', 'Azul Noturno'],
  ['#065f46', 'Verde Floresta'],
  ['#581c87', 'Ameixa'],
  ['#78350f', 'Castanho Cedro'],
  ['#f43f5e', 'Rosa Sakura'],
];

const EYE_COLORS: [string, string][] = [
  ['#dc2626', 'Carmesim'],
  ['#0284c7', 'Safira'],
  ['#10b981', 'Esmeralda'],
  ['#a855f7', 'Glicínia'],
  ['#eab308', 'Âmbar Dourado'],
  ['#14b8a6', 'Turquesa Névoa'],
  ['#f97316', 'Chama Solar'],
  ['#64748b', 'Cinza Tempestade'],
  ['#ec4899', 'Quartzo Rosa'],
  ['#4f46e5', 'Índigo Profundo'],
];

const DEFAULT_SETTINGS: GameSettings = {
  cameraSensitivity: 5,
  soundVolume: 65,
  fov: 60,
  showFloatingNumbers: true,
  dayDurationSeconds: 300,
  nightDurationSeconds: 600,
  mobileHudEnabled:
    typeof window !== 'undefined' &&
    ('ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 820),
  hudScale: 0.85,
  menuScale: 0.84,
  autoRecalibrateScreen: true,
  lowTextureQuality: false,
  graphicsPreset: 'alto',
  resolutionScale: 1.0,
  dynamicResolutionEnabled: false,
  targetFps: 60,
  antialiasEnabled: true,
  simplifiedLighting: false,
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
  npcBaldMode: false,
  sunGlareEnabled: true,
  reduceUiAnimations: false,
  mobileHudLayout: DEFAULT_MOBILE_HUD_LAYOUT,
  hasCustomMobileHudLayout: false,
};

const HUB_TABS: { id: HubTab; label: string; tag: string }[] = [
  { id: 'status', label: 'Status', tag: 'L1' },
  { id: 'inventario', label: 'Bolsa', tag: '参' },
  { id: 'estatisticas', label: 'Crônicas', tag: '肆' },
  { id: 'configuracoes', label: 'HUD / Config', tag: '伍' },
  { id: 'respiracao', label: 'Respiração', tag: '呼' },
  { id: 'guia', label: 'Guia do Jogo', tag: '指南' },
];

const HUB_PANEL_VARIANTS = {
  enter: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? 22 : -22,
    y: 6,
  }),
  center: {
    opacity: 1,
    x: 0,
    y: 0,
    transition: {
      duration: 0.21,
      ease: [0.16, 1, 0.3, 1] as const,
    },
  },
  exit: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? -16 : 16,
    y: -4,
    transition: {
      duration: 0.13,
      ease: [0.4, 0, 1, 1] as const,
    },
  }),
};

const HUB_SECONDARY_PANEL_INITIAL = { opacity: 0, y: 8 };
const HUB_SECONDARY_PANEL_ANIMATE = {
  opacity: 1,
  y: 0,
  transition: {
    duration: 0.2,
    delay: 0.045,
    ease: [0.16, 1, 0.3, 1] as const,
  },
};

export default function App() {
  const bootRef = useRef<{
    vault: SaveVaultV3;
    recoveredFrom: string | null;
    activeChar: CharacterSaveData | null;
  } | null>(null);
  if (bootRef.current === null) {
    const { vault, recoveredFrom } = loadVaultSync();
    const activeChar =
      vault.characters.find((c) => c.id === vault.activeCharacterId) ||
      vault.characters[0] ||
      null;
    bootRef.current = { vault, recoveredFrom, activeChar };
  }
  const initialChar = bootRef.current.activeChar;

  const [vaultState, setVaultState] = useState<SaveVaultV3>(() => bootRef.current!.vault);
  const vaultRef = useRef<SaveVaultV3>(bootRef.current.vault);
  const [activeCharacterId, setActiveCharacterId] = useState<string | null>(
    () => initialChar?.id ?? null
  );
  const [isCreatingNewSlot, setIsCreatingNewSlot] = useState<boolean>(false);
  const [isVaultModalOpen, setIsVaultModalOpen] = useState<boolean>(false);
  const [vaultModalTab, setVaultModalTab] = useState<VaultModalTab>('characters');
  const [recoveryNotice, setRecoveryNotice] = useState<string | null>(() =>
    bootRef.current!.recoveredFrom
      ? `Save restaurado automaticamente via ${bootRef.current!.recoveredFrom}.`
      : null
  );
  const [quickSaveBadge, setQuickSaveBadge] = useState<boolean>(false);
  const [cacheHealth, setCacheHealth] = useState<CacheLayerHealth>(() => ({
    localStoragePrimary: true,
    localStorageMirror: true,
    indexedDb: false,
    cacheApi: false,
    persistentStorage: null,
    lastSavedAt: bootRef.current!.vault.updatedAt || null,
    revision: bootRef.current!.vault.revision || 0,
    recoveredFrom: bootRef.current!.recoveredFrom,
  }));

  const [hasCreatedCharacter, setHasCreatedCharacter] = useState<boolean>(() =>
    Boolean(initialChar?.hasCreatedCharacter)
  );
  const [screen, setScreen] = useState<ScreenPhase>(() =>
    initialChar?.hasCreatedCharacter ? 'hub' : 'title'
  );
  const [worldMode, setWorldMode] = useState<WorldMode>('offline');
  const [onlineEntryModal, setOnlineEntryModal] = useState<{
    status: 'checking' | 'version_mismatch' | 'server_full' | 'error';
    serverName: string;
    latestVersion: string;
    onlineCount: number;
    maxPlayers: number;
    message: string;
  } | null>(null);
  const [activeTab, setActiveTab] = useState<HubTab>('status');

  const onlineCheckTokenRef = useRef(0);

  const cancelOnlineEntryCheck = useCallback(() => {
    onlineCheckTokenRef.current += 1;
    setOnlineEntryModal(null);
  }, []);

  const handlePlayOffline = useCallback(() => {
    soundEngine.playKatanaSwing(3);
    onlineCheckTokenRef.current += 1;
    setOnlineEntryModal(null);
    setWorldMode('offline');
    setScreen('world');
  }, []);

  const handlePlayOnline = useCallback(async () => {
    soundEngine.playKatanaSwing(3);
    const reqToken = ++onlineCheckTokenRef.current;
    setOnlineEntryModal({
      status: 'checking',
      serverName: ONLINE_SERVER_NAME,
      latestVersion: GAME_VERSION,
      onlineCount: 0,
      maxPlayers: 24,
      message: 'Verificando versão mais recente e conectando ao servidor único...',
    });

    try {
      const status = await fetchOnlineServerStatus();
      if (onlineCheckTokenRef.current !== reqToken) return;
      if (status.compatible) {
        setOnlineEntryModal(null);
        setWorldMode('online');
        setScreen('world');
        return;
      }
      if (status.reason === 'version_mismatch') {
        setOnlineEntryModal({
          status: 'version_mismatch',
          serverName: status.serverName,
          latestVersion: status.latestVersion,
          onlineCount: status.onlineCount,
          maxPlayers: status.maxPlayers,
          message: `O Modo Online funciona apenas na versão mais recente (v${status.latestVersion}). Seu cliente está na v${GAME_VERSION}. Atualize o jogo para entrar no servidor online.`,
        });
        return;
      }
      setOnlineEntryModal({
        status: 'server_full',
        serverName: status.serverName,
        latestVersion: status.latestVersion,
        onlineCount: status.onlineCount,
        maxPlayers: status.maxPlayers,
        message: `O servidor único está lotado no momento (${status.onlineCount}/${status.maxPlayers} jogadores). Tente novamente em instantes ou jogue no modo offline.`,
      });
    } catch {
      if (onlineCheckTokenRef.current !== reqToken) return;
      setOnlineEntryModal({
        status: 'error',
        serverName: ONLINE_SERVER_NAME,
        latestVersion: GAME_VERSION,
        onlineCount: 0,
        maxPlayers: 24,
        message:
          'Não foi possível contatar o servidor online agora. Verifique sua conexão ou entre no Modo Offline.',
      });
    }
  }, []);
  const [hubTabDirection, setHubTabDirection] = useState<number>(1);
  const hubMainRef = useRef<HTMLElement | null>(null);

  const handleSelectHubTab = useCallback(
    (nextTab: HubTab) => {
      if (nextTab === activeTab) return;
      const currentIdx = HUB_TABS.findIndex((t) => t.id === activeTab);
      const nextIdx = HUB_TABS.findIndex((t) => t.id === nextTab);
      setHubTabDirection(nextIdx >= currentIdx ? 1 : -1);
      setActiveTab(nextTab);
      if (hubMainRef.current) {
        hubMainRef.current.scrollTo({ top: 0, behavior: 'auto' });
      }
    },
    [activeTab]
  );
  const [creatorSubTab, setCreatorSubTab] = useState<'rosto' | 'cabelo' | 'roupa'>('rosto');
  const [facePartTab, setFacePartTab] = useState<
    'olhos' | 'sobrancelha' | 'nariz' | 'boca' | 'marcas' | 'presets'
  >('olhos');
  const [previewAction, setPreviewAction] = useState<'idle' | 'swing' | 'exercise' | 'run'>('idle');
  const [isHudEditorModalOpen, setIsHudEditorModalOpen] = useState<boolean>(false);

  const [playerName, setPlayerName] = useState<string>(() => initialChar?.playerName ?? '');
  const [nameError, setNameError] = useState<string>('');

  const [appearance, setAppearance] = useState<CharacterAppearance>(() =>
    initialChar ? { ...initialChar.appearance } : { ...DEFAULT_APPEARANCE }
  );

  // Player starts unarmed ('none') with 120 Mon (coins) to buy their first Bamboo or Wood Katana in the village!
  const [coins, setCoins] = useState<number>(() => initialChar?.coins ?? 120);
  const [ownedWeapons, setOwnedWeapons] = useState<EquippedWeaponId[]>(
    () => (initialChar ? [...initialChar.ownedWeapons] : ['none'])
  );
  const [equippedWeapon, setEquippedWeapon] = useState<EquippedWeaponId>(
    () => initialChar?.equippedWeapon ?? 'none'
  );
  const [inspectedInventoryWeapon, setInspectedInventoryWeapon] = useState<EquippedWeaponId | null>(
    null
  );
  const [ownedLantern, setOwnedLantern] = useState<boolean>(() => Boolean(initialChar?.ownedLantern));
  const [equippedLantern, setEquippedLantern] = useState<boolean>(
    () => Boolean(initialChar?.equippedLantern)
  );
  const [equippedConsumableId, setEquippedConsumableId] = useState<string>(
    () => initialChar?.equippedConsumableId ?? 'rice_onigiri'
  );
  const [confirmDeleteItemId, setConfirmDeleteItemId] = useState<string | null>(null);
  const [learnedBreathingStyle, setLearnedBreathingStyle] = useState<BreathingStyleId | null>(
    () => initialChar?.learnedBreathingStyle ?? null
  );
  const [learnedBreathingStyles, setLearnedBreathingStyles] = useState<BreathingStyleId[]>(
    () => (initialChar?.learnedBreathingStyles ? [...initialChar.learnedBreathingStyles] : [])
  );
  const [thunderMasterProgress, setThunderMasterProgress] = useState<ThunderMasterProgress>(() =>
    initialChar ? sanitizeThunderProgress(initialChar.thunderMasterProgress) : INITIAL_THUNDER_PROGRESS
  );
  const thunderProgressLiveRef = useRef<ThunderMasterProgress>(thunderMasterProgress);
  thunderProgressLiveRef.current = thunderMasterProgress;

  const [flameMasterProgress, setFlameMasterProgress] = useState<FlameMasterProgress>(() =>
    initialChar ? sanitizeFlameProgress(initialChar.flameMasterProgress) : INITIAL_FLAME_PROGRESS
  );
  const flameProgressLiveRef = useRef<FlameMasterProgress>(flameMasterProgress);
  flameProgressLiveRef.current = flameMasterProgress;

  const [waterMasterProgress, setWaterMasterProgress] = useState<WaterMasterProgress>(() =>
    initialChar ? sanitizeWaterProgress(initialChar.waterMasterProgress) : INITIAL_WATER_PROGRESS
  );
  const waterProgressLiveRef = useRef<WaterMasterProgress>(waterMasterProgress);
  waterProgressLiveRef.current = waterMasterProgress;

  const [activeQuest, setActiveQuest] = useState<ActiveQuestState | null>(() =>
    initialChar?.activeQuest ? { ...initialChar.activeQuest } : null
  );
  const activeQuestLiveRef = useRef<ActiveQuestState | null>(activeQuest);
  activeQuestLiveRef.current = activeQuest;

  const handleUpdateThunderProgress = useCallback(
    (updater: React.SetStateAction<ThunderMasterProgress>) => {
      const base = thunderProgressLiveRef.current;
      const next =
        typeof updater === 'function'
          ? (updater as (p: ThunderMasterProgress) => ThunderMasterProgress)(base)
          : updater;
      const sanitized = sanitizeThunderProgress(next);
      thunderProgressLiveRef.current = sanitized;
      setThunderMasterProgress(sanitized);
    },
    []
  );

  const handleUpdateFlameProgress = useCallback(
    (updater: React.SetStateAction<FlameMasterProgress>) => {
      const base = flameProgressLiveRef.current;
      const next =
        typeof updater === 'function'
          ? (updater as (p: FlameMasterProgress) => FlameMasterProgress)(base)
          : updater;
      const sanitized = sanitizeFlameProgress(next);
      flameProgressLiveRef.current = sanitized;
      setFlameMasterProgress(sanitized);
    },
    []
  );

  const handleUpdateWaterProgress = useCallback(
    (updater: React.SetStateAction<WaterMasterProgress>) => {
      const base = waterProgressLiveRef.current;
      const next =
        typeof updater === 'function'
          ? (updater as (p: WaterMasterProgress) => WaterMasterProgress)(base)
          : updater;
      const sanitized = sanitizeWaterProgress(next);
      waterProgressLiveRef.current = sanitized;
      setWaterMasterProgress(sanitized);
    },
    []
  );

  const handleUpdateActiveQuest = useCallback((quest: ActiveQuestState | null) => {
    const cloned = quest ? { ...quest } : null;
    activeQuestLiveRef.current = cloned;
    setActiveQuest(cloned);
  }, []);

  const [hasSeenWakeUpCutscene, setHasSeenWakeUpCutscene] = useState<boolean>(
    () => Boolean(initialChar?.hasSeenWakeUpCutscene)
  );
  const [hasCompletedTutorial, setHasCompletedTutorial] = useState<boolean>(
    () => Boolean(initialChar?.hasCompletedTutorial)
  );
  const [isTitleGuideOpen, setIsTitleGuideOpen] = useState<boolean>(false);
  const [spawnVillageId, setSpawnVillageId] = useState<number>(
    () => initialChar?.spawnVillageId ?? 1
  );
  const [spawnExplicitlyBound, setSpawnExplicitlyBound] = useState<boolean>(
    () => Boolean(initialChar?.spawnExplicitlyBound)
  );
  const [raikoRuinState, setRaikoRuinState] = useState<RaikoRuinState>(() =>
    initialChar
      ? sanitizeRaikoRuinState(initialChar.raikoRuinState)
      : createInitialRaikoRuinState()
  );
  const raikoRuinLiveRef = useRef<RaikoRuinState>(raikoRuinState);
  raikoRuinLiveRef.current = raikoRuinState;

  const [emmeiRuinState, setEmmeiRuinState] = useState<RaikoRuinState>(() =>
    initialChar
      ? sanitizeRaikoRuinState(initialChar.emmeiRuinState)
      : createInitialRaikoRuinState()
  );
  const emmeiRuinLiveRef = useRef<RaikoRuinState>(emmeiRuinState);
  emmeiRuinLiveRef.current = emmeiRuinState;

  const [mizuchiRuinState, setMizuchiRuinState] = useState<RaikoRuinState>(() =>
    initialChar
      ? sanitizeRaikoRuinState(initialChar.mizuchiRuinState)
      : createInitialRaikoRuinState()
  );
  const mizuchiRuinLiveRef = useRef<RaikoRuinState>(mizuchiRuinState);
  mizuchiRuinLiveRef.current = mizuchiRuinState;

  const [slayerCorpsState, setSlayerCorpsState] = useState<SlayerCorpsState>(() =>
    initialChar
      ? sanitizeSlayerCorpsState(initialChar.slayerCorpsState)
      : createInitialSlayerCorpsState()
  );
  const slayerCorpsLiveRef = useRef<SlayerCorpsState>(slayerCorpsState);
  slayerCorpsLiveRef.current = slayerCorpsState;

  const [lastWorldPosition, setLastWorldPosition] = useState<SavedWorldPosition | null>(
    () => initialChar?.lastWorldPosition ?? null
  );
  const lastWorldPositionLiveRef = useRef<SavedWorldPosition | null>(lastWorldPosition);
  lastWorldPositionLiveRef.current = lastWorldPosition;
  const liveWorldPosGetterRef = useRef<(() => SavedWorldPosition | null) | null>(null);

  const handleUpdateRaikoRuinState = useCallback(
    (updater: React.SetStateAction<RaikoRuinState>) => {
      const base = raikoRuinLiveRef.current;
      const next =
        typeof updater === 'function'
          ? (updater as (p: RaikoRuinState) => RaikoRuinState)(base)
          : updater;
      const sanitized = sanitizeRaikoRuinState(next);
      raikoRuinLiveRef.current = sanitized;
      setRaikoRuinState(sanitized);
    },
    []
  );

  const handleUpdateEmmeiRuinState = useCallback(
    (updater: React.SetStateAction<RaikoRuinState>) => {
      const base = emmeiRuinLiveRef.current;
      const next =
        typeof updater === 'function'
          ? (updater as (p: RaikoRuinState) => RaikoRuinState)(base)
          : updater;
      const sanitized = sanitizeRaikoRuinState(next);
      emmeiRuinLiveRef.current = sanitized;
      setEmmeiRuinState(sanitized);
    },
    []
  );

  const handleUpdateMizuchiRuinState = useCallback(
    (updater: React.SetStateAction<RaikoRuinState>) => {
      const base = mizuchiRuinLiveRef.current;
      const next =
        typeof updater === 'function'
          ? (updater as (p: RaikoRuinState) => RaikoRuinState)(base)
          : updater;
      const sanitized = sanitizeRaikoRuinState(next);
      mizuchiRuinLiveRef.current = sanitized;
      setMizuchiRuinState(sanitized);
    },
    []
  );

  const handleUpdateSlayerCorpsState = useCallback(
    (updater: React.SetStateAction<SlayerCorpsState>) => {
      const base = slayerCorpsLiveRef.current;
      const next =
        typeof updater === 'function'
          ? (updater as (p: SlayerCorpsState) => SlayerCorpsState)(base)
          : updater;
      const sanitized = sanitizeSlayerCorpsState(next);
      slayerCorpsLiveRef.current = sanitized;
      setSlayerCorpsState(sanitized);
    },
    []
  );

  // Keep Kasugai Crow's 5 rotating missions synchronized every 10 minutes
  useEffect(() => {
    const interval = window.setInterval(() => {
      const cur = slayerCorpsLiveRef.current;
      if (!cur.hasKasugaiCrow) return;
      const synced = syncCrowMissionRotation(cur, Date.now());
      if (synced.rotated || synced.state.crowCycleIndex !== cur.crowCycleIndex) {
        slayerCorpsLiveRef.current = synced.state;
        setSlayerCorpsState(synced.state);
      }
    }, 5000);
    return () => window.clearInterval(interval);
  }, []);

  const [attributes, setAttributes] = useState<Record<AttributeKey, AttributeProgress>>(() =>
    initialChar ? { ...initialChar.attributes } : INITIAL_ATTRIBUTES
  );
  const [inventory, setInventory] = useState<InventoryItem[]>(() =>
    initialChar ? initialChar.inventory.map((i) => ({ ...i })) : INITIAL_INVENTORY
  );
  const [statistics, setStatistics] = useState<GameStatistics>(() =>
    initialChar ? { ...initialChar.statistics } : { ...DEFAULT_STATISTICS }
  );

  const [settings, setSettings] = useState<GameSettings>(() => {
    const dedicatedHud = loadSavedMobileHudConfig();
    const savedSettings = (bootRef.current!.vault.settings || {}) as Partial<GameSettings>;
    if (typeof savedSettings.lowTextureQuality === 'boolean') {
      setLowTextureQualityMode(savedSettings.lowTextureQuality);
    }
    const resolvedLayout = dedicatedHud
      ? dedicatedHud.layout
      : sanitizeMobileHudLayout(savedSettings.mobileHudLayout);
    const resolvedHasCustom = dedicatedHud
      ? dedicatedHud.isCustomLayout
      : Boolean(savedSettings.hasCustomMobileHudLayout || savedSettings.mobileHudLayout);
    return {
      ...DEFAULT_SETTINGS,
      ...savedSettings,
      hudScale: dedicatedHud?.hudScale ?? savedSettings.hudScale ?? DEFAULT_SETTINGS.hudScale,
      mobileHudEnabled:
        dedicatedHud?.mobileHudEnabled ??
        savedSettings.mobileHudEnabled ??
        DEFAULT_SETTINGS.mobileHudEnabled,
      mobileHudLayout: resolvedLayout,
      hasCustomMobileHudLayout: resolvedHasCustom,
    };
  });

  const { setMenuScale } = useWindowManager();
  useEffect(() => {
    setMenuScale(settings.menuScale ?? 0.84);
  }, [settings.menuScale, setMenuScale]);
  const [calibrationStatus, setCalibrationStatus] = useState<string>('');
  const [lastHudSavedAt, setLastHudSavedAt] = useState<number | null>(() => {
    const dedicatedHud = loadSavedMobileHudConfig();
    return dedicatedHud ? dedicatedHud.updatedAt : null;
  });
  const [floatingEvents, setFloatingEvents] = useState<FloatingGainEvent[]>([]);

  const hasHydratedStorageRef = useRef<boolean>(false);

  const applyCharacterToState = useCallback((char: CharacterSaveData | null) => {
    if (!char) {
      setActiveCharacterId(null);
      setHasCreatedCharacter(false);
      setPlayerName('');
      setAppearance({ ...DEFAULT_APPEARANCE });
      setCoins(120);
      setOwnedWeapons(['none']);
      setEquippedWeapon('none');
      setInspectedInventoryWeapon(null);
      setOwnedLantern(false);
      setEquippedLantern(false);
      setEquippedConsumableId('rice_onigiri');
      setConfirmDeleteItemId(null);
      setLearnedBreathingStyle(null);
      setLearnedBreathingStyles([]);
      thunderProgressLiveRef.current = { ...INITIAL_THUNDER_PROGRESS };
      setThunderMasterProgress({ ...INITIAL_THUNDER_PROGRESS });
      flameProgressLiveRef.current = { ...INITIAL_FLAME_PROGRESS };
      setFlameMasterProgress({ ...INITIAL_FLAME_PROGRESS });
      activeQuestLiveRef.current = null;
      setActiveQuest(null);
      setHasSeenWakeUpCutscene(false);
      setSpawnVillageId(1);
      setSpawnExplicitlyBound(false);
      const freshRuin = createInitialRaikoRuinState();
      raikoRuinLiveRef.current = freshRuin;
      setRaikoRuinState(freshRuin);
      const freshEmmeiRuin = createInitialRaikoRuinState();
      emmeiRuinLiveRef.current = freshEmmeiRuin;
      setEmmeiRuinState(freshEmmeiRuin);
      lastWorldPositionLiveRef.current = null;
      setLastWorldPosition(null);
      setAttributes(INITIAL_ATTRIBUTES);
      setInventory(INITIAL_INVENTORY.map((i) => ({ ...i })));
      setStatistics({ ...DEFAULT_STATISTICS });
      return;
    }
    setActiveCharacterId(char.id);
    setHasCreatedCharacter(char.hasCreatedCharacter);
    setPlayerName(char.playerName);
    setAppearance({ ...char.appearance });
    setCoins(char.coins);
    setOwnedWeapons([...char.ownedWeapons]);
    setEquippedWeapon(char.equippedWeapon);
    setInspectedInventoryWeapon(null);
    setOwnedLantern(char.ownedLantern);
    setEquippedLantern(char.equippedLantern);
    setEquippedConsumableId(char.equippedConsumableId || 'rice_onigiri');
    setConfirmDeleteItemId(null);
    setLearnedBreathingStyle(char.learnedBreathingStyle);
    setLearnedBreathingStyles([...(char.learnedBreathingStyles || [])]);
    const nextThunder = sanitizeThunderProgress(char.thunderMasterProgress);
    thunderProgressLiveRef.current = nextThunder;
    setThunderMasterProgress(nextThunder);
    const nextFlame = sanitizeFlameProgress(char.flameMasterProgress);
    flameProgressLiveRef.current = nextFlame;
    setFlameMasterProgress(nextFlame);
    const nextWater = sanitizeWaterProgress(char.waterMasterProgress);
    waterProgressLiveRef.current = nextWater;
    setWaterMasterProgress(nextWater);
    const nextQuest = char.activeQuest ? { ...char.activeQuest } : null;
    activeQuestLiveRef.current = nextQuest;
    setActiveQuest(nextQuest);
    setHasSeenWakeUpCutscene(char.hasSeenWakeUpCutscene);
    setHasCompletedTutorial(Boolean(char.hasCompletedTutorial));
    setSpawnVillageId(char.spawnVillageId);
    setSpawnExplicitlyBound(char.spawnExplicitlyBound);
    const nextRuin = sanitizeRaikoRuinState(char.raikoRuinState);
    raikoRuinLiveRef.current = nextRuin;
    setRaikoRuinState(nextRuin);
    const nextEmmeiRuin = sanitizeRaikoRuinState(char.emmeiRuinState);
    emmeiRuinLiveRef.current = nextEmmeiRuin;
    setEmmeiRuinState(nextEmmeiRuin);
    const nextMizuchiRuin = sanitizeRaikoRuinState(char.mizuchiRuinState);
    mizuchiRuinLiveRef.current = nextMizuchiRuin;
    setMizuchiRuinState(nextMizuchiRuin);
    const nextSlayerCorps = sanitizeSlayerCorpsState(char.slayerCorpsState);
    slayerCorpsLiveRef.current = nextSlayerCorps;
    setSlayerCorpsState(nextSlayerCorps);
    const nextWorldPos = char.lastWorldPosition ? { ...char.lastWorldPosition } : null;
    lastWorldPositionLiveRef.current = nextWorldPos;
    setLastWorldPosition(nextWorldPos);
    setAttributes({ ...char.attributes });
    setInventory(char.inventory.map((i) => ({ ...i })));
    setStatistics({ ...char.statistics });
  }, []);

  const commitVault = useCallback(
    (
      nextVault: SaveVaultV3,
      opts?: { allowEmptyOverwrite?: boolean; syncOnly?: boolean }
    ) => {
      vaultRef.current = nextVault;
      setVaultState(nextVault);
      if (opts?.syncOnly) {
        const res = persistVaultSyncLayers(nextVault, {
          allowEmptyOverwrite: opts.allowEmptyOverwrite,
        });
        setCacheHealth((prev) => ({
          ...prev,
          localStoragePrimary: res.primaryOk,
          localStorageMirror: res.mirrorOk,
          lastSavedAt: nextVault.updatedAt,
          revision: nextVault.revision,
        }));
        return;
      }
      persistVaultAllLayers(nextVault, {
        allowEmptyOverwrite: opts?.allowEmptyOverwrite,
      }).then((res) => {
        setCacheHealth((prev) => ({
          ...prev,
          localStoragePrimary: res.primaryOk,
          localStorageMirror: res.mirrorOk,
          indexedDb: res.indexedDbOk || prev.indexedDb,
          cacheApi: res.cacheApiOk || prev.cacheApi,
          lastSavedAt: nextVault.updatedAt,
          revision: nextVault.revision,
        }));
      });
    },
    []
  );

  // Build up-to-date CharacterSaveData from current React state
  const buildLiveCharacterData = useCallback((): CharacterSaveData | null => {
    if (!activeCharacterId || !hasCreatedCharacter || isCreatingNewSlot) return null;
    const existing = vaultRef.current.characters.find((c) => c.id === activeCharacterId);
    const now = Date.now();
    return {
      id: activeCharacterId,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      hasCreatedCharacter: true,
      playerName,
      appearance,
      coins,
      ownedWeapons,
      equippedWeapon,
      ownedLantern,
      equippedLantern,
      equippedConsumableId,
      learnedBreathingStyle,
      learnedBreathingStyles,
      thunderMasterProgress: thunderProgressLiveRef.current,
      flameMasterProgress: flameProgressLiveRef.current,
      waterMasterProgress: waterProgressLiveRef.current,
      activeQuest: activeQuestLiveRef.current,
      hasSeenWakeUpCutscene,
      hasCompletedTutorial,
      attributes,
      inventory,
      statistics,
      spawnVillageId,
      spawnExplicitlyBound,
      raikoRuinState: raikoRuinLiveRef.current,
      emmeiRuinState: emmeiRuinLiveRef.current,
      mizuchiRuinState: mizuchiRuinLiveRef.current,
      slayerCorpsState: slayerCorpsLiveRef.current,
      lastWorldPosition: liveWorldPosGetterRef.current?.() ?? lastWorldPositionLiveRef.current,
    };
  }, [
    activeCharacterId,
    hasCreatedCharacter,
    isCreatingNewSlot,
    playerName,
    appearance,
    coins,
    ownedWeapons,
    equippedWeapon,
    ownedLantern,
    equippedLantern,
    equippedConsumableId,
    learnedBreathingStyle,
    learnedBreathingStyles,
    thunderMasterProgress,
    flameMasterProgress,
    waterMasterProgress,
    activeQuest,
    hasSeenWakeUpCutscene,
    hasCompletedTutorial,
    attributes,
    inventory,
    statistics,
    spawnVillageId,
    spawnExplicitlyBound,
    raikoRuinState,
    emmeiRuinState,
    mizuchiRuinState,
    slayerCorpsState,
  ]);

  const buildUpdatedVaultWithLiveState = useCallback(
    (backupReason?: BackupReason, backupLabel?: string): SaveVaultV3 => {
      const curVault = vaultRef.current;
      const liveChar = buildLiveCharacterData();
      const now = Date.now();
      let nextChars = curVault.characters;
      let nextActiveId = curVault.activeCharacterId;

      if (liveChar) {
        const idx = curVault.characters.findIndex((c) => c.id === liveChar.id);
        if (idx >= 0) {
          nextChars = curVault.characters.map((c, i) => (i === idx ? liveChar : c));
        } else if (curVault.characters.length < MAX_CHARACTER_SLOTS) {
          nextChars = [...curVault.characters, liveChar];
        }
        nextActiveId = liveChar.id;
      }

      let nextVault: SaveVaultV3 = {
        ...curVault,
        revision: (curVault.revision || 0) + 1,
        updatedAt: now,
        activeCharacterId: nextActiveId,
        characters: nextChars,
        settings,
      };

      if (backupReason && liveChar) {
        nextVault = appendBackupSnapshot(nextVault, liveChar, backupReason, backupLabel);
      }

      return nextVault;
    },
    [buildLiveCharacterData, settings]
  );

  // Async Deep-Cache Recovery (IndexedDB + Cache Storage API) & Persistent Storage Request on startup
  useEffect(() => {
    hasHydratedStorageRef.current = true;
    let cancelled = false;

    const runDeepHydration = async () => {
      const [deepRes, persisted] = await Promise.all([
        hydrateVaultFromDeepCaches(vaultRef.current),
        requestBrowserPersistentStorage(),
      ]);
      if (cancelled) return;

      if (deepRes.recoveredFrom) {
        const recovered = deepRes.vault;
        const recoveredActive =
          recovered.characters.find((c) => c.id === recovered.activeCharacterId) ||
          recovered.characters[0] ||
          null;
        vaultRef.current = recovered;
        setVaultState(recovered);
        if (recoveredActive) {
          applyCharacterToState(recoveredActive);
          setIsCreatingNewSlot(false);
          setScreen('hub');
        }
        if (recovered.settings) {
          const dedicatedHud = loadSavedMobileHudConfig();
          const rs = recovered.settings;
          setSettings((prev) => ({
            ...prev,
            ...rs,
            hudScale: dedicatedHud?.hudScale ?? rs.hudScale ?? prev.hudScale,
            mobileHudEnabled:
              dedicatedHud?.mobileHudEnabled ?? rs.mobileHudEnabled ?? prev.mobileHudEnabled,
            mobileHudLayout: dedicatedHud?.layout ?? sanitizeMobileHudLayout(rs.mobileHudLayout),
          }));
        }
        setRecoveryNotice(
          `Save recuperado automaticamente do ${deepRes.recoveredFrom}! Nenhum progresso foi perdido.`
        );
        // Re-mirror recovered vault back across all layers immediately
        const repairRes = await persistVaultAllLayers(recovered);
        if (!cancelled) {
          setCacheHealth({
            localStoragePrimary: repairRes.primaryOk,
            localStorageMirror: repairRes.mirrorOk,
            indexedDb: repairRes.indexedDbOk || deepRes.indexedDbAvailable,
            cacheApi: repairRes.cacheApiOk || deepRes.cacheApiAvailable,
            persistentStorage: persisted,
            lastSavedAt: recovered.updatedAt,
            revision: recovered.revision,
            recoveredFrom: deepRes.recoveredFrom,
          });
        }
      } else {
        // Warm IndexedDB & Cache API if we already have characters loaded from localStorage
        if (vaultRef.current.characters.length > 0) {
          const warmRes = await persistVaultAllLayers(vaultRef.current);
          if (!cancelled) {
            setCacheHealth((prev) => ({
              ...prev,
              localStoragePrimary: warmRes.primaryOk,
              localStorageMirror: warmRes.mirrorOk,
              indexedDb: warmRes.indexedDbOk || deepRes.indexedDbAvailable,
              cacheApi: warmRes.cacheApiOk || deepRes.cacheApiAvailable,
              persistentStorage: persisted,
              lastSavedAt: vaultRef.current.updatedAt,
              revision: vaultRef.current.revision,
            }));
          }
        } else {
          setCacheHealth((prev) => ({
            ...prev,
            indexedDb: deepRes.indexedDbAvailable,
            cacheApi: deepRes.cacheApiAvailable,
            persistentStorage: persisted,
          }));
        }
      }
    };

    runDeepHydration();
    return () => {
      cancelled = true;
    };
  }, [applyCharacterToState]);

  const flushMainSaveNow = useCallback(() => {
    if (!hasHydratedStorageRef.current) return;
    if (isCreatingNewSlot) {
      persistVaultSyncLayers(vaultRef.current);
      return;
    }
    const nextVault = buildUpdatedVaultWithLiveState();
    vaultRef.current = nextVault;
    persistVaultSyncLayers(nextVault);
  }, [isCreatingNewSlot, buildUpdatedVaultWithLiveState]);

  const handleSaveAllCachesNow = useCallback(() => {
    const nextVault = buildUpdatedVaultWithLiveState();
    commitVault(nextVault);
    setQuickSaveBadge(true);
    window.setTimeout(() => setQuickSaveBadge(false), 2000);
  }, [buildUpdatedVaultWithLiveState, commitVault]);

  const handleCreateManualBackup = useCallback(() => {
    const nextVault = buildUpdatedVaultWithLiveState('manual', 'Ponto Manual de Segurança');
    commitVault(nextVault);
  }, [buildUpdatedVaultWithLiveState, commitVault]);

  const handleSelectCharacter = useCallback(
    (targetCharacterId: string) => {
      const baseVault = isCreatingNewSlot
        ? vaultRef.current
        : buildUpdatedVaultWithLiveState('pre_switch');
      const target = baseVault.characters.find((c) => c.id === targetCharacterId);
      if (!target) return;
      const nextVault: SaveVaultV3 = {
        ...baseVault,
        activeCharacterId: target.id,
        revision: (baseVault.revision || 0) + 1,
        updatedAt: Date.now(),
      };
      setIsCreatingNewSlot(false);
      applyCharacterToState(target);
      commitVault(nextVault);
      setIsVaultModalOpen(false);
      setScreen('hub');
      soundEngine.playKatanaSwing(2);
    },
    [isCreatingNewSlot, buildUpdatedVaultWithLiveState, applyCharacterToState, commitVault]
  );

  const handleStartCreateNewCharacter = useCallback(() => {
    if (vaultRef.current.characters.length >= MAX_CHARACTER_SLOTS) return;
    // Save current character + create safety backup before entering creation for a brand-new slot
    if (!isCreatingNewSlot && hasCreatedCharacter && activeCharacterId) {
      const savedVault = buildUpdatedVaultWithLiveState('pre_switch', 'Antes de Novo Personagem');
      commitVault(savedVault);
    }
    setIsCreatingNewSlot(true);
    setHasCreatedCharacter(false);
    setPlayerName('');
    setNameError('');
    setAppearance({ ...DEFAULT_APPEARANCE });
    setCoins(120);
    setOwnedWeapons(['none']);
    setEquippedWeapon('none');
    setOwnedLantern(false);
    setEquippedLantern(false);
    setEquippedConsumableId('rice_onigiri');
    setConfirmDeleteItemId(null);
    setLearnedBreathingStyle(null);
    setLearnedBreathingStyles([]);
    setThunderMasterProgress({ ...INITIAL_THUNDER_PROGRESS });
    setFlameMasterProgress({ ...INITIAL_FLAME_PROGRESS });
    setWaterMasterProgress({ ...INITIAL_WATER_PROGRESS });
    const freshMizuchi = createInitialRaikoRuinState();
    mizuchiRuinLiveRef.current = freshMizuchi;
    setMizuchiRuinState(freshMizuchi);
    const freshCorps = createInitialSlayerCorpsState();
    slayerCorpsLiveRef.current = freshCorps;
    setSlayerCorpsState(freshCorps);
    setHasSeenWakeUpCutscene(false);
    setSpawnVillageId(1);
    setSpawnExplicitlyBound(false);
    setAttributes(INITIAL_ATTRIBUTES);
    setInventory(INITIAL_INVENTORY.map((i) => ({ ...i })));
    setStatistics({ ...DEFAULT_STATISTICS });
    setIsVaultModalOpen(false);
    setScreen('title');
  }, [
    isCreatingNewSlot,
    hasCreatedCharacter,
    activeCharacterId,
    buildUpdatedVaultWithLiveState,
    commitVault,
  ]);

  const handleCancelCreateNewCharacter = useCallback(() => {
    const existing =
      vaultRef.current.characters.find((c) => c.id === vaultRef.current.activeCharacterId) ||
      vaultRef.current.characters[0] ||
      null;
    setIsCreatingNewSlot(false);
    if (existing) {
      applyCharacterToState(existing);
      setScreen('hub');
    }
  }, [applyCharacterToState]);

  const handleDuplicateCharacter = useCallback(
    (sourceCharacterId: string) => {
      const baseVault = isCreatingNewSlot ? vaultRef.current : buildUpdatedVaultWithLiveState();
      if (baseVault.characters.length >= MAX_CHARACTER_SLOTS) return;
      const source = baseVault.characters.find((c) => c.id === sourceCharacterId);
      if (!source) return;
      const now = Date.now();
      const baseName = source.playerName.replace(/\s*\(Cópia\)$/, '').slice(0, 20);
      const copy: CharacterSaveData = {
        ...cloneCharacterData(source),
        id: generateCharacterId(),
        createdAt: now,
        updatedAt: now,
        playerName: `${baseName} (Cópia)`,
      };
      let nextVault: SaveVaultV3 = {
        ...baseVault,
        revision: (baseVault.revision || 0) + 1,
        updatedAt: now,
        characters: [...baseVault.characters, copy],
      };
      nextVault = appendBackupSnapshot(nextVault, copy, 'manual', 'Cópia Inicial de Segurança');
      commitVault(nextVault);
    },
    [isCreatingNewSlot, buildUpdatedVaultWithLiveState, commitVault]
  );

  const handleDeleteCharacter = useCallback(
    (targetCharacterId: string) => {
      const baseVault = isCreatingNewSlot ? vaultRef.current : buildUpdatedVaultWithLiveState();
      const target = baseVault.characters.find((c) => c.id === targetCharacterId);
      if (!target) return;
      const now = Date.now();
      const remaining = baseVault.characters.filter((c) => c.id !== targetCharacterId);
      const nextDeleted = [
        { deletedAt: now, data: cloneCharacterData(target) },
        ...baseVault.deletedCharacters,
      ].slice(0, MAX_DELETED_CHARACTERS);
      const nextActive =
        baseVault.activeCharacterId === targetCharacterId
          ? remaining[0] ?? null
          : remaining.find((c) => c.id === baseVault.activeCharacterId) ?? remaining[0] ?? null;

      const nextVault: SaveVaultV3 = {
        ...baseVault,
        revision: (baseVault.revision || 0) + 1,
        updatedAt: now,
        activeCharacterId: nextActive?.id ?? null,
        characters: remaining,
        deletedCharacters: nextDeleted,
      };
      commitVault(nextVault, { allowEmptyOverwrite: true });
      if (baseVault.activeCharacterId === targetCharacterId) {
        setIsCreatingNewSlot(false);
        applyCharacterToState(nextActive);
        if (!nextActive) {
          setIsVaultModalOpen(false);
          setScreen('title');
        }
      }
    },
    [isCreatingNewSlot, buildUpdatedVaultWithLiveState, commitVault, applyCharacterToState]
  );

  const handleRestoreDeletedCharacter = useCallback(
    (deletedAt: number, characterId: string) => {
      const baseVault = isCreatingNewSlot ? vaultRef.current : buildUpdatedVaultWithLiveState();
      if (baseVault.characters.length >= MAX_CHARACTER_SLOTS) return;
      const idx = baseVault.deletedCharacters.findIndex(
        (rec) => rec.deletedAt === deletedAt && rec.data.id === characterId
      );
      if (idx < 0) return;
      const record = baseVault.deletedCharacters[idx];
      const restored = cloneCharacterData(record.data);
      if (baseVault.characters.some((c) => c.id === restored.id)) {
        restored.id = generateCharacterId();
      }
      restored.updatedAt = Date.now();
      const nextDeleted = baseVault.deletedCharacters.filter((_, i) => i !== idx);
      const nextVault: SaveVaultV3 = {
        ...baseVault,
        revision: (baseVault.revision || 0) + 1,
        updatedAt: Date.now(),
        activeCharacterId: baseVault.activeCharacterId || restored.id,
        characters: [...baseVault.characters, restored],
        deletedCharacters: nextDeleted,
      };
      commitVault(nextVault);
      if (!baseVault.activeCharacterId) {
        applyCharacterToState(restored);
        setScreen('hub');
      }
    },
    [isCreatingNewSlot, buildUpdatedVaultWithLiveState, commitVault, applyCharacterToState]
  );

  const handlePurgeDeletedCharacter = useCallback(
    (deletedAt: number, characterId: string) => {
      const baseVault = vaultRef.current;
      const nextVault: SaveVaultV3 = {
        ...baseVault,
        revision: (baseVault.revision || 0) + 1,
        updatedAt: Date.now(),
        deletedCharacters: baseVault.deletedCharacters.filter(
          (rec) => !(rec.deletedAt === deletedAt && rec.data.id === characterId)
        ),
      };
      commitVault(nextVault, { allowEmptyOverwrite: nextVault.characters.length === 0 });
    },
    [commitVault]
  );

  const handleRestoreBackupSnapshot = useCallback(
    (snapshot: CharacterBackupSnapshot) => {
      const baseVault = buildUpdatedVaultWithLiveState('pre_restore', 'Estado Antes da Restauração');
      const restored = cloneCharacterData(snapshot.data);
      restored.updatedAt = Date.now();
      const exists = baseVault.characters.some((c) => c.id === restored.id);
      const nextChars = exists
        ? baseVault.characters.map((c) => (c.id === restored.id ? restored : c))
        : [...baseVault.characters, restored].slice(0, MAX_CHARACTER_SLOTS);
      const nextVault: SaveVaultV3 = {
        ...baseVault,
        revision: (baseVault.revision || 0) + 1,
        updatedAt: Date.now(),
        activeCharacterId: restored.id,
        characters: nextChars,
      };
      setIsCreatingNewSlot(false);
      applyCharacterToState(restored);
      commitVault(nextVault);
      setScreen('hub');
    },
    [buildUpdatedVaultWithLiveState, applyCharacterToState, commitVault]
  );

  const handleImportCharacter = useCallback(
    (importedChar: CharacterSaveData): { ok: boolean; message: string } => {
      const baseVault = isCreatingNewSlot ? vaultRef.current : buildUpdatedVaultWithLiveState();
      if (baseVault.characters.length >= MAX_CHARACTER_SLOTS) {
        return {
          ok: false,
          message: `Todos os ${MAX_CHARACTER_SLOTS} slots estão ocupados. Exclua um slot antes de importar.`,
        };
      }
      const clean = cloneCharacterData(importedChar);
      if (baseVault.characters.some((c) => c.id === clean.id)) {
        clean.id = generateCharacterId();
      }
      clean.updatedAt = Date.now();
      let nextVault: SaveVaultV3 = {
        ...baseVault,
        revision: (baseVault.revision || 0) + 1,
        updatedAt: Date.now(),
        activeCharacterId: baseVault.activeCharacterId || clean.id,
        characters: [...baseVault.characters, clean],
      };
      nextVault = appendBackupSnapshot(nextVault, clean, 'manual', 'Personagem Importado');
      commitVault(nextVault);
      if (!baseVault.activeCharacterId) {
        setIsCreatingNewSlot(false);
        applyCharacterToState(clean);
        setScreen('hub');
      }
      return {
        ok: true,
        message: `Personagem "${clean.playerName}" importado e salvo em todos os caches!`,
      };
    },
    [isCreatingNewSlot, buildUpdatedVaultWithLiveState, commitVault, applyCharacterToState]
  );

  const handleImportVault = useCallback(
    (importedVault: SaveVaultV3): { ok: boolean; message: string } => {
      const baseVault = isCreatingNewSlot ? vaultRef.current : buildUpdatedVaultWithLiveState();
      const existingIds = new Set(baseVault.characters.map((c) => c.id));
      const mergedChars = [...baseVault.characters];
      let addedCount = 0;

      for (const rawChar of importedVault.characters) {
        if (mergedChars.length >= MAX_CHARACTER_SLOTS) break;
        const copy = cloneCharacterData(rawChar);
        if (existingIds.has(copy.id)) {
          copy.id = generateCharacterId();
        }
        existingIds.add(copy.id);
        copy.updatedAt = Date.now();
        mergedChars.push(copy);
        addedCount++;
      }

      if (addedCount === 0) {
        return {
          ok: false,
          message: `Não há slots livres (máximo ${MAX_CHARACTER_SLOTS} personagens).`,
        };
      }

      const nextActiveId = baseVault.activeCharacterId || mergedChars[0]?.id || null;
      const nextVault: SaveVaultV3 = {
        ...baseVault,
        revision: (baseVault.revision || 0) + 1,
        updatedAt: Date.now(),
        activeCharacterId: nextActiveId,
        characters: mergedChars,
      };
      commitVault(nextVault);
      if (!baseVault.activeCharacterId && mergedChars[0]) {
        setIsCreatingNewSlot(false);
        applyCharacterToState(mergedChars[0]);
        setScreen('hub');
      }
      return {
        ok: true,
        message: `${addedCount} personagem(ns) importado(s) do cofre sem apagar seus saves existentes!`,
      };
    },
    [isCreatingNewSlot, buildUpdatedVaultWithLiveState, commitVault, applyCharacterToState]
  );

  const handleSaveMobileHudNow = useCallback(
    (layoutOverride?: MobileHudLayoutMap, hudScaleOverride?: number) => {
      setSettings((prev) => {
        const cleanLayout = sanitizeMobileHudLayout(
          layoutOverride ?? prev.mobileHudLayout ?? DEFAULT_MOBILE_HUD_LAYOUT
        );
        const nextScale =
          typeof hudScaleOverride === 'number' && Number.isFinite(hudScaleOverride)
            ? hudScaleOverride
            : prev.hudScale;
        const saved = saveMobileHudConfig(cleanLayout, {
          hudScale: nextScale,
          mobileHudEnabled: prev.mobileHudEnabled,
          isCustomLayout: true,
        });
        if (saved) {
          setLastHudSavedAt(saved.updatedAt);
        }
        return {
          ...prev,
          hudScale: nextScale,
          mobileHudLayout: cleanLayout,
          hasCustomMobileHudLayout: true,
        };
      });
      window.setTimeout(() => {
        flushMainSaveNow();
      }, 0);
    },
    [flushMainSaveNow]
  );

  const runScreenCalibration = useCallback((isAutomaticResize: boolean) => {
    setSettings((prev) => {
      const preserveCustom = Boolean(prev.hasCustomMobileHudLayout);
      const cal = computeAutoScreenCalibration(
        prev.mobileHudLayout || DEFAULT_MOBILE_HUD_LAYOUT,
        isAutomaticResize ? preserveCustom : preserveCustom
      );
      const nextHudScale =
        isAutomaticResize && preserveCustom ? prev.hudScale : cal.recommendedHudScale;
      const nextMenuScale =
        isAutomaticResize && (preserveCustom || prev.menuScale !== DEFAULT_SETTINGS.menuScale)
          ? prev.menuScale
          : cal.recommendedMenuScale;

      setCalibrationStatus(
        `Calibrado: ${cal.deviceProfile} · HUD ${Math.round(
          nextHudScale * 100
        )}% · Menu ${Math.round(nextMenuScale * 100)}%`
      );

      if (!isAutomaticResize) {
        const saved = saveMobileHudConfig(cal.clampedLayout, {
          hudScale: nextHudScale,
          mobileHudEnabled: prev.mobileHudEnabled,
          isCustomLayout: preserveCustom,
        });
        if (saved) {
          setLastHudSavedAt(saved.updatedAt);
        }
      }

      return {
        ...prev,
        hudScale: nextHudScale,
        menuScale: nextMenuScale,
        fov: cal.recommendedFov,
        mobileHudLayout: cal.clampedLayout,
      };
    });
  }, []);

  const handleAutoCalibrateScreen = useCallback(() => {
    runScreenCalibration(false);
  }, [runScreenCalibration]);

  useEffect(() => {
    if (!settings.autoRecalibrateScreen) return;
    runScreenCalibration(true);

    let resizeTimer = 0;
    const onViewportResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        runScreenCalibration(true);
      }, 150);
    };

    window.addEventListener('resize', onViewportResize);
    window.addEventListener('orientationchange', onViewportResize);
    window.visualViewport?.addEventListener('resize', onViewportResize);

    return () => {
      window.clearTimeout(resizeTimer);
      window.removeEventListener('resize', onViewportResize);
      window.removeEventListener('orientationchange', onViewportResize);
      window.visualViewport?.removeEventListener('resize', onViewportResize);
    };
  }, [settings.autoRecalibrateScreen, runScreenCalibration]);

  // Instant dedicated persistence whenever mobile HUD settings change (never lost on refresh/mobile tab switch)
  useEffect(() => {
    if (!hasHydratedStorageRef.current) return;
    const saved = saveMobileHudConfig(settings.mobileHudLayout || DEFAULT_MOBILE_HUD_LAYOUT, {
      hudScale: settings.hudScale,
      mobileHudEnabled: settings.mobileHudEnabled,
      isCustomLayout: Boolean(settings.hasCustomMobileHudLayout),
    });
    if (saved) {
      setLastHudSavedAt(saved.updatedAt);
    }
  }, [
    settings.mobileHudLayout,
    settings.hudScale,
    settings.mobileHudEnabled,
    settings.hasCustomMobileHudLayout,
  ]);

  // Multi-layer debounced auto-save across Primary localStorage, Mirror, Legacy, IndexedDB, and Cache API
  useEffect(() => {
    if (!hasHydratedStorageRef.current || isCreatingNewSlot) return;
    if (!hasCreatedCharacter || !activeCharacterId) {
      // Still persist global settings safely if user changed settings before creating first character
      const settingsOnlyVault: SaveVaultV3 = {
        ...vaultRef.current,
        settings,
      };
      vaultRef.current = settingsOnlyVault;
      return;
    }
    const timer = window.setTimeout(() => {
      const nextVault = buildUpdatedVaultWithLiveState();
      commitVault(nextVault);
    }, 650);
    return () => window.clearTimeout(timer);
  }, [
    isCreatingNewSlot,
    hasCreatedCharacter,
    activeCharacterId,
    playerName,
    appearance,
    coins,
    ownedWeapons,
    equippedWeapon,
    ownedLantern,
    equippedLantern,
    learnedBreathingStyle,
    learnedBreathingStyles,
    thunderMasterProgress,
    flameMasterProgress,
    waterMasterProgress,
    activeQuest,
    hasSeenWakeUpCutscene,
    hasCompletedTutorial,
    spawnVillageId,
    spawnExplicitlyBound,
    raikoRuinState,
    emmeiRuinState,
    mizuchiRuinState,
    slayerCorpsState,
    attributes,
    inventory,
    statistics,
    settings,
    buildUpdatedVaultWithLiveState,
    commitVault,
  ]);

  // Silent periodic rolling backup checkpoint every 3 minutes (deduplicated if unchanged)
  useEffect(() => {
    if (!hasCreatedCharacter || !activeCharacterId || isCreatingNewSlot) return;
    const interval = window.setInterval(() => {
      const nextVault = buildUpdatedVaultWithLiveState('auto');
      commitVault(nextVault);
    }, 180000);
    return () => window.clearInterval(interval);
  }, [hasCreatedCharacter, activeCharacterId, isCreatingNewSlot, buildUpdatedVaultWithLiveState, commitVault]);

  // Guaranteed synchronous flush when closing tab, reloading, or switching apps on mobile
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushMainSaveNow();
      }
    };
    window.addEventListener('pagehide', flushMainSaveNow);
    window.addEventListener('beforeunload', flushMainSaveNow);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('pagehide', flushMainSaveNow);
      window.removeEventListener('beforeunload', flushMainSaveNow);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [flushMainSaveNow]);

  useEffect(() => {
    soundEngine.setVolume(settings.soundVolume / 100);
  }, [settings.soundVolume]);

  const pushFloatingEvent = (label: string, sublabel?: string, isLevelUp = false) => {
    if (!settings.showFloatingNumbers && !isLevelUp) return;
    const id = `${Date.now()}_${Math.random()}`;
    const newEv: FloatingGainEvent = {
      id,
      label,
      sublabel,
      color: isLevelUp ? '#fbbf24' : '#f43f5e',
      timestamp: Date.now(),
      isLevelUp,
    };
    setFloatingEvents((prev) => [newEv, ...prev.slice(0, 2)]);
    window.setTimeout(() => {
      setFloatingEvents((prev) => prev.filter((ev) => ev.id !== id));
    }, isLevelUp ? 3400 : 2100);
  };

  const handleGainExp = (key: AttributeKey, amount: number, _sourceLabel?: string) => {
    const corps = slayerCorpsLiveRef.current;
    const xpMult = getSlayerXpMultiplier(corps.isSlayerMember, corps.contributionPoints);
    const finalAmount = Math.max(1, Math.round(amount * xpMult));
    setAttributes((prev) => {
      const target = prev[key];
      let newExp = target.currentExp + finalAmount;
      let newLevel = target.level;
      let newNextExp = target.nextLevelExp;
      let leveledUp = false;

      while (newExp >= newNextExp) {
        newExp -= newNextExp;
        newLevel += 1;
        newNextExp = getAttributeNextLevelExp(key, newLevel);
        leveledUp = true;
      }

      const shortName = target.name.split(' ')[0];
      if (leveledUp) {
        soundEngine.playLevelUp();
        pushFloatingEvent(`★ ${shortName} Nv.${newLevel}`, undefined, true);
      } else {
        pushFloatingEvent(`+${finalAmount} ${shortName}`, undefined, false);
      }

      return {
        ...prev,
        [key]: {
          ...target,
          level: newLevel,
          currentExp: newExp,
          nextLevelExp: newNextExp,
        },
      };
    });
  };

  const handleGainExpAllAttributes = (amount: number, sourceLabel?: string) => {
    if (amount <= 0) return;
    const corps = slayerCorpsLiveRef.current;
    const xpMult = getSlayerXpMultiplier(corps.isSlayerMember, corps.contributionPoints);
    const finalAmount = Math.max(1, Math.round(amount * xpMult));
    setAttributes((prev) => {
      const next = { ...prev };
      const leveledUpNames: string[] = [];

      (Object.keys(prev) as AttributeKey[]).forEach((key) => {
        const target = prev[key];
        let newExp = target.currentExp + finalAmount;
        let newLevel = target.level;
        let newNextExp = target.nextLevelExp;
        let leveledUp = false;

        while (newExp >= newNextExp) {
          newExp -= newNextExp;
          newLevel += 1;
          newNextExp = getAttributeNextLevelExp(key, newLevel);
          leveledUp = true;
        }

        if (leveledUp) {
          const shortName = target.name.split(' ')[0];
          leveledUpNames.push(`${shortName} Nv.${newLevel}`);
        }

        next[key] = {
          ...target,
          level: newLevel,
          currentExp: newExp,
          nextLevelExp: newNextExp,
        };
      });

      if (leveledUpNames.length > 0) {
        soundEngine.playLevelUp();
        const levelLabel =
          leveledUpNames.length <= 2
            ? `★ ${leveledUpNames.join(' · ')}`
            : `★ ${leveledUpNames.length} Atributos subiram de nível!`;
        pushFloatingEvent(levelLabel, `+${finalAmount} EXP em Todos os Atributos`, true);
      } else {
        pushFloatingEvent(`+${finalAmount} EXP (Todos)`, sourceLabel, false);
      }

      return next;
    });
  };

  const handleBuyWeapon = (weapon: VillageWeaponInfo) => {
    if (ownedWeapons.includes(weapon.id)) {
      setEquippedWeapon(weapon.id);
      return;
    }
    if (coins < weapon.priceCoins) return;

    soundEngine.playLevelUp();
    setCoins((prev) => prev - weapon.priceCoins);
    setOwnedWeapons((prev) => [...prev, weapon.id]);
    setEquippedWeapon(weapon.id);

    // Add to inventory list as well
    setInventory((prev) => {
      const filtered = prev.map((item) =>
        item.category === 'arma' ? { ...item, equipped: false } : item
      );
      return [
        {
          id: `weapon_${weapon.id}`,
          name: weapon.name,
          category: 'arma',
          rarity: weapon.id === 'katana_steel' ? 'Refinado' : 'Padrao',
          quantity: 1,
          equipped: true,
          weaponId: weapon.id,
          description: weapon.description,
          statEffect: weapon.badgeText,
        },
        ...filtered,
      ];
    });

    pushFloatingEvent(`Adquirida: ${weapon.name}!`, weapon.badgeText, true);
  };

  const handleEquipWeapon = (weaponId: EquippedWeaponId, inventoryItemId?: string) => {
    soundEngine.playKatanaSwing(1);
    setEquippedWeapon(weaponId);
    setInventory((prev) => {
      let matchedFirst = false;
      return prev.map((item) => {
        if (item.category !== 'arma') return item;
        if (weaponId === 'none') return { ...item, equipped: false };
        if (inventoryItemId) {
          return { ...item, equipped: item.id === inventoryItemId };
        }
        if (item.weaponId === weaponId && !matchedFirst) {
          matchedFirst = true;
          return { ...item, equipped: true };
        }
        return { ...item, equipped: false };
      });
    });
  };

  const handleLootRuinEquipment = (
    lootItems: InventoryItem[],
    bonusCoins: number,
    bonusHorns: number
  ) => {
    if (bonusCoins > 0) {
      setCoins((prev) => prev + bonusCoins);
    }
    const newWeaponIds = lootItems
      .map((it) => it.weaponId)
      .filter((wid): wid is EquippedWeaponId => Boolean(wid));
    if (newWeaponIds.length > 0) {
      setOwnedWeapons((prev) => Array.from(new Set([...prev, ...newWeaponIds])));
    }
    setInventory((prev) => {
      const next = [...prev];
      if (bonusHorns > 0) {
        const hornIdx = next.findIndex((i) => i.id === ONI_HORN_ITEM_ID);
        if (hornIdx >= 0) {
          next[hornIdx] = { ...next[hornIdx], quantity: next[hornIdx].quantity + bonusHorns };
        } else {
          next.push(createOniHornInventoryItem(bonusHorns));
        }
      }
      lootItems.forEach((drop) => {
        next.unshift(drop);
      });
      return next;
    });
    lootItems.forEach((drop) => {
      pushFloatingEvent(
        `Tesouro: ${drop.name}!`,
        drop.statEffect,
        true
      );
    });
  };

  const handleBuyLantern = () => {
    if (ownedLantern) {
      setEquippedLantern((prev) => !prev);
      soundEngine.playKatanaDraw(equippedLantern);
      return;
    }
    if (coins < VILLAGE_LANTERN.priceCoins) return;
    soundEngine.playLevelUp();
    setCoins((prev) => prev - VILLAGE_LANTERN.priceCoins);
    setOwnedLantern(true);
    setEquippedLantern(true);
    pushFloatingEvent(`Adquirida: ${VILLAGE_LANTERN.name}!`, VILLAGE_LANTERN.badgeText, true);
  };

  const handleToggleLantern = () => {
    if (!ownedLantern) return;
    setEquippedLantern((prev) => {
      const next = !prev;
      soundEngine.playKatanaDraw(!next);
      return next;
    });
  };

  const handleEarnCoins = (amount: number) => {
    setCoins((prev) => prev + amount);
  };

  const handleUseInventoryItem = (itemId: string): number => {
    const item = inventory.find((i) => i.id === itemId);
    if (!item || item.quantity <= 0 || item.category !== 'consumivel') return 0;

    setInventory((prev) =>
      prev
        .map((i) => (i.id === itemId ? { ...i, quantity: Math.max(0, i.quantity - 1) } : i))
        .filter((i) => i.quantity > 0)
    );

    if (itemId === 'wisteria_tonic') {
      handleGainExp('regeneration', 24, 'Chá Medicinal');
      handleGainExp('breathing', 18, 'Chá Medicinal');
      return 60;
    }
    if (itemId === 'rice_onigiri') {
      handleGainExp('strength', 18, 'Onigiri Caseiro');
      return 35;
    }
    return 25;
  };

  const handleEquipConsumable = (itemId: string) => {
    const item = inventory.find((i) => i.id === itemId);
    if (!item || item.category !== 'consumivel' || item.quantity <= 0) return;
    soundEngine.playKatanaDraw(true);
    setEquippedConsumableId(itemId);
    pushFloatingEvent(`Atalho Rápido: ${item.name}`, 'Equipado no botão de consumível', false);
  };

  const handleDeleteInventoryItem = (itemId: string) => {
    const target = inventory.find((i) => i.id === itemId);
    if (!target) return;

    const isTargetHaori = target.garmentSlot === 'haori' || Boolean(target.storeHaoriId);
    if (target.category === 'traje' && !isTargetHaori) {
      const otherBaseOutfits = inventory.filter(
        (i) =>
          i.id !== itemId &&
          i.quantity > 0 &&
          i.category === 'traje' &&
          i.garmentSlot !== 'haori' &&
          !i.storeHaoriId
      );
      if (otherBaseOutfits.length === 0) {
        pushFloatingEvent('Ação bloqueada', 'Mantenha pelo menos 1 traje principal.', false);
        return;
      }
      const nextFallbackOutfit = otherBaseOutfits[0];
      const wasEquippedOutfit =
        Boolean(target.equipped) ||
        (target.storeOutfitId
          ? appearance.storeOutfitId === target.storeOutfitId
          : !appearance.storeOutfitId &&
            Boolean(target.clothingStyle && appearance.clothingStyle === target.clothingStyle));
      if (wasEquippedOutfit) {
        setAppearance((prev) => ({
          ...prev,
          clothingStyle: nextFallbackOutfit.clothingStyle || prev.clothingStyle,
          storeOutfitId: nextFallbackOutfit.storeOutfitId || null,
        }));
      }
      setInventory((prev) =>
        prev
          .filter((i) => i.id !== itemId)
          .map((i) =>
            wasEquippedOutfit && i.id === nextFallbackOutfit.id ? { ...i, equipped: true } : i
          )
      );
      setConfirmDeleteItemId(null);
      soundEngine.playKatanaDraw(true);
      pushFloatingEvent('Item removido', `${target.name} descartado do inventário`, false);
      return;
    }

    if (target.category === 'traje' && isTargetHaori && target.storeHaoriId) {
      if (appearance.storeHaoriId === target.storeHaoriId) {
        setAppearance((prev) => ({ ...prev, storeHaoriId: null }));
      }
    }

    const remainingInventory = inventory.filter((i) => i.id !== itemId);

    if (target.weaponId) {
      const deletedWeaponId = target.weaponId;
      const stillOwnsSameWeaponId = remainingInventory.some(
        (i) => i.quantity > 0 && i.weaponId === deletedWeaponId
      );
      if (!stillOwnsSameWeaponId) {
        setOwnedWeapons((prev) => {
          const next = prev.filter((w) => w === 'none' || w !== deletedWeaponId);
          return next.includes('none') ? next : ['none', ...next];
        });
      }
      if (
        equippedWeapon === deletedWeaponId &&
        (Boolean(target.equipped) || !stillOwnsSameWeaponId)
      ) {
        setEquippedWeapon('none');
      }
      if (inspectedInventoryWeapon === deletedWeaponId && !stillOwnsSameWeaponId) {
        setInspectedInventoryWeapon(null);
      }
    }

    if (target.category === 'consumivel' && equippedConsumableId === itemId) {
      const nextConsumable = remainingInventory.find(
        (i) => i.category === 'consumivel' && i.quantity > 0
      );
      setEquippedConsumableId(nextConsumable?.id || 'rice_onigiri');
    }

    setInventory(remainingInventory);
    setConfirmDeleteItemId(null);
    soundEngine.playKatanaDraw(true);
    pushFloatingEvent('Item removido', `${target.name} descartado do inventário`, false);
  };

  const handleDeleteOwnedWeapon = (weaponId: EquippedWeaponId) => {
    if (weaponId === 'none') return;
    const removedItem = inventory.find((i) => i.weaponId === weaponId);
    const label = removedItem?.name || getWeaponInfo(weaponId)?.name || 'Arma';
    setInventory((prev) => prev.filter((i) => i.weaponId !== weaponId));
    setOwnedWeapons((prev) => {
      const next = prev.filter((w) => w === 'none' || w !== weaponId);
      return next.includes('none') ? next : ['none', ...next];
    });
    if (equippedWeapon === weaponId) {
      setEquippedWeapon('none');
    }
    if (inspectedInventoryWeapon === weaponId) {
      setInspectedInventoryWeapon(null);
    }
    setConfirmDeleteItemId(null);
    soundEngine.playKatanaDraw(true);
    pushFloatingEvent('Arma removida', `${label} descartada do inventário`, false);
  };

  const handleLootItem = (itemId: string, qty: number) => {
    if (qty <= 0) return;
    setInventory((prev) => {
      const existing = prev.find((i) => i.id === itemId);
      if (existing) {
        return prev.map((i) => (i.id === itemId ? { ...i, quantity: i.quantity + qty } : i));
      }
      if (itemId === ONI_HORN_ITEM_ID) {
        return [...prev, createOniHornInventoryItem(qty)];
      }
      const created = createConsumableInventoryItem(itemId, qty);
      return created ? [...prev, created] : prev;
    });
  };

  const handlePayThunderAdmission = (): boolean => {
    const otherCount = learnedBreathingStyles.filter((s) => s !== THUNDER_BREATHING_NAME).length;
    const cost = computeScaledBreathingAdmission(
      THUNDER_ADMISSION_MON,
      THUNDER_ADMISSION_HORNS,
      otherCount
    );
    const hornItem = inventory.find((i) => i.id === ONI_HORN_ITEM_ID);
    const hornQty = hornItem ? hornItem.quantity : 0;
    if (coins < cost.mon || hornQty < cost.horns) {
      return false;
    }
    soundEngine.playLevelUp();
    setCoins((prev) => Math.max(0, prev - cost.mon));
    setInventory((prev) =>
      prev
        .map((i) =>
          i.id === ONI_HORN_ITEM_ID
            ? { ...i, quantity: Math.max(0, i.quantity - cost.horns) }
            : i
        )
        .filter((i) => i.quantity > 0)
    );
    setThunderMasterProgress((prev) => ({
      ...prev,
      paidAdmission: true,
      currentStage: prev.currentStage === 0 ? 1 : prev.currentStage,
    }));
    pushFloatingEvent(
      'Treino da Respiração do Trovão Iniciado!',
      '1ª Provação: Percorrer 2 km',
      true
    );
    return true;
  };

  const handlePayFlameAdmission = (): boolean => {
    const otherCount = learnedBreathingStyles.filter((s) => s !== FLAME_BREATHING_NAME).length;
    const cost = computeScaledBreathingAdmission(
      FLAME_ADMISSION_MON,
      FLAME_ADMISSION_HORNS,
      otherCount
    );
    const hornItem = inventory.find((i) => i.id === ONI_HORN_ITEM_ID);
    const hornQty = hornItem ? hornItem.quantity : 0;
    if (coins < cost.mon || hornQty < cost.horns) {
      return false;
    }
    soundEngine.playLevelUp();
    setCoins((prev) => Math.max(0, prev - cost.mon));
    setInventory((prev) =>
      prev
        .map((i) =>
          i.id === ONI_HORN_ITEM_ID
            ? { ...i, quantity: Math.max(0, i.quantity - cost.horns) }
            : i
        )
        .filter((i) => i.quantity > 0)
    );
    handleUpdateFlameProgress((prev) => ({
      ...prev,
      paidAdmission: true,
      currentStage: prev.currentStage === 0 ? 1 : prev.currentStage,
    }));
    pushFloatingEvent(
      'Treino da Respiração das Chamas Iniciado!',
      '1ª Provação: Percorrer 2,5 km',
      true
    );
    return true;
  };

  const handlePayWaterAdmission = (): boolean => {
    const otherCount = learnedBreathingStyles.filter((s) => s !== WATER_BREATHING_NAME).length;
    const cost = computeScaledBreathingAdmission(
      WATER_ADMISSION_MON,
      WATER_ADMISSION_HORNS,
      otherCount
    );
    const hornItem = inventory.find((i) => i.id === ONI_HORN_ITEM_ID);
    const hornQty = hornItem ? hornItem.quantity : 0;
    if (coins < cost.mon || hornQty < cost.horns) {
      return false;
    }
    soundEngine.playLevelUp();
    setCoins((prev) => Math.max(0, prev - cost.mon));
    setInventory((prev) =>
      prev
        .map((i) =>
          i.id === ONI_HORN_ITEM_ID
            ? { ...i, quantity: Math.max(0, i.quantity - cost.horns) }
            : i
        )
        .filter((i) => i.quantity > 0)
    );
    handleUpdateWaterProgress((prev) => ({
      ...prev,
      paidAdmission: true,
      currentStage: prev.currentStage === 0 ? 1 : prev.currentStage,
    }));
    pushFloatingEvent(
      'Treino da Respiração da Água Iniciado!',
      '1ª Provação: Percorrer 2 km',
      true
    );
    return true;
  };

  const handleCompleteFinalSelectionGraduation = useCallback((): {
    colorName: string;
    colorHex: string;
  } => {
    const existing = slayerCorpsLiveRef.current;
    const existingPreset = existing.nichirinBladeColorHex
      ? NICHIRIN_COLOR_PRESETS.find((p) => p.bladeHex === existing.nichirinBladeColorHex)
      : undefined;
    const rolledPreset = existingPreset || rollRandomNichirinColor();

    const uniformItem = createKisatsutaiUniformItem();
    const nichirinItem = createFinalSelectionNichirinItem(rolledPreset);

    setOwnedWeapons((prev) =>
      prev.includes('katana_nichirin_slayer') ? prev : [...prev, 'katana_nichirin_slayer']
    );
    setInventory((prev) => {
      const next = [...prev];
      if (!next.some((i) => i.id === uniformItem.id)) {
        next.push(uniformItem);
      }
      const existingSwordIdx = next.findIndex((i) => i.id === nichirinItem.id);
      if (existingSwordIdx >= 0) {
        next[existingSwordIdx] = nichirinItem;
      } else {
        next.push(nichirinItem);
      }
      return next;
    });

    handleUpdateSlayerCorpsState(
      (prev) =>
        syncCrowMissionRotation(
          {
            ...prev,
            finalSelectionStage: 'completed',
            isSlayerMember: true,
            hasKasugaiCrow: true,
            nichirinBladeColorHex: rolledPreset.bladeHex,
            nichirinBladeColorName: rolledPreset.name,
          },
          Date.now()
        ).state
    );

    soundEngine.playFinalSelectionFanfare();
    pushFloatingEvent(
      '★ BEM-VINDO AO CORPO DE CAÇADORES (MIZUNOTO)!',
      `Uniforme (+10 Dano/+8% Vel/+9% Crít), Nichirin ${rolledPreset.name} (40 Dano) e Corvo Kasugai (+30% EXP)!`,
      true
    );
    return { colorName: rolledPreset.name, colorHex: rolledPreset.bladeHex };
  }, [handleUpdateSlayerCorpsState]);

  const handleNotifyRuinCompleted = useCallback(
    (ruinId: RuinId) => {
      const cur = syncCrowMissionRotation(slayerCorpsLiveRef.current, Date.now()).state;
      if (!cur.hasKasugaiCrow) return;
      const matching = cur.crowMissions.filter((m) => m.ruinId === ruinId && !m.completed);
      if (matching.length === 0) return;

      const oldRank = getSlayerRankMeta(cur.isSlayerMember, cur.contributionPoints);
      let gainedContrib = 0;
      let gainedMon = 0;
      const updatedMissions = cur.crowMissions.map((m) => {
        if (m.ruinId === ruinId && !m.completed) {
          gainedContrib += m.contributionReward;
          gainedMon += m.monReward;
          return { ...m, completed: true };
        }
        return m;
      });
      const newPoints = cur.contributionPoints + gainedContrib;
      const newRank = getSlayerRankMeta(cur.isSlayerMember, newPoints);

      handleUpdateSlayerCorpsState({
        ...cur,
        contributionPoints: newPoints,
        crowMissionsCompletedTotal: cur.crowMissionsCompletedTotal + matching.length,
        crowMissions: updatedMissions,
      });

      if (gainedMon > 0) {
        setCoins((prev) => prev + gainedMon);
      }

      soundEngine.playCrowCaw();
      pushFloatingEvent(
        `🐦 Missão do Corvo Concluída (+${gainedContrib} pts)!`,
        `+${gainedMon} Mon · Contribuição Total: ${newPoints} pts`,
        true
      );

      if (newRank.id !== oldRank.id) {
        soundEngine.playFinalSelectionFanfare();
        pushFloatingEvent(
          `★ PROMOÇÃO DE RANK: ${newRank.name.toUpperCase()} (${newRank.kanji})!`,
          `Novo bônus global de experiência: +${newRank.xpBonusPct}% EXP!`,
          true
        );
      }
    },
    [handleUpdateSlayerCorpsState]
  );

  const handleSwitchBreathingStyle = (style: BreathingStyleId) => {
    if (!learnedBreathingStyles.includes(style)) return;
    soundEngine.playKatanaDraw(false);
    setLearnedBreathingStyle(style);
    pushFloatingEvent('Respiração Equipada!', style, true);
  };

  const handleSellOniHorns = (qty: number): number => {
    const hornItem = inventory.find((i) => i.id === ONI_HORN_ITEM_ID);
    const available = hornItem ? hornItem.quantity : 0;
    const sellCount = Math.min(available, Math.max(0, Math.floor(qty)));
    if (sellCount <= 0) return 0;
    const earnedMon = sellCount * 80;
    soundEngine.playLevelUp();
    setInventory((prev) =>
      prev
        .map((i) =>
          i.id === ONI_HORN_ITEM_ID
            ? { ...i, quantity: Math.max(0, i.quantity - sellCount) }
            : i
        )
        .filter((i) => i.quantity > 0)
    );
    setCoins((prev) => prev + earnedMon);
    pushFloatingEvent(
      `+${earnedMon} Mon`,
      `Vendeu ${sellCount} ${sellCount === 1 ? 'Chifre de Oni' : 'Chifres de Oni'}`,
      false
    );
    return sellCount;
  };

  const handleBuyStoreGarment = (garment: StoreGarmentCatalogItem): boolean => {
    const targetId =
      garment.kind === 'haori' ? `store_haori_${garment.id}` : `store_outfit_${garment.id}`;
    if (inventory.some((i) => i.id === targetId && i.quantity > 0)) {
      return false;
    }
    if (coins < garment.priceCoins) {
      return false;
    }
    soundEngine.playLevelUp();
    setCoins((prev) => Math.max(0, prev - garment.priceCoins));
    const newItem = createStoreGarmentInventoryItem({
      id: garment.id,
      kind: garment.kind,
      name: garment.name,
      subtitle: garment.subtitle,
      description: garment.description,
      primaryHex: garment.primaryHex,
      secondaryHex: garment.secondaryHex,
      equipped: false,
    });
    setInventory((prev) => [
      ...prev.filter((i) => i.id !== targetId && i.quantity > 0),
      newItem,
    ]);
    pushFloatingEvent(
      `Comprado: ${garment.name}`,
      'Adicionado ao seu Inventário!',
      true
    );
    return true;
  };

  const handleEquipOutfit = (
    itemId: string,
    clothingStyle?: VillagerClothingId,
    storeOutfitId?: string
  ) => {
    const ownedItem = inventory.find((i) => i.id === itemId && i.quantity > 0);
    if (!ownedItem) return;
    soundEngine.playKatanaSwing(1);
    setAppearance((prev) => ({
      ...prev,
      clothingStyle: clothingStyle || prev.clothingStyle,
      storeOutfitId: storeOutfitId || null,
    }));
    setInventory((prev) =>
      prev.map((item) => {
        if (item.category !== 'traje') return item;
        const isHaori = item.garmentSlot === 'haori' || Boolean(item.storeHaoriId);
        if (isHaori) return item;
        return { ...item, equipped: item.id === itemId };
      })
    );
  };

  const handleToggleStoreHaori = (itemId: string, storeHaoriId: string) => {
    const ownedItem = inventory.find((i) => i.id === itemId && i.quantity > 0);
    if (!ownedItem) return;
    soundEngine.playKatanaSwing(1);
    const isCurrentlyEquipped = appearance.storeHaoriId === storeHaoriId;
    const nextHaoriId = isCurrentlyEquipped ? null : storeHaoriId;
    setAppearance((prev) => ({
      ...prev,
      storeHaoriId: nextHaoriId,
    }));
    setInventory((prev) =>
      prev.map((item) => {
        if (item.category !== 'traje') return item;
        const isHaori = item.garmentSlot === 'haori' || Boolean(item.storeHaoriId);
        if (!isHaori) return item;
        return { ...item, equipped: !isCurrentlyEquipped && item.id === itemId };
      })
    );
  };

  const handleConfirmCharacter = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = playerName.trim();
    if (trimmed.length < 2) {
      setNameError('Insira um nome com pelo menos 2 caracteres.');
      return;
    }
    setNameError('');
    setPlayerName(trimmed);

    if (isCreatingNewSlot || !hasCreatedCharacter || !activeCharacterId) {
      // Creating a brand-new character slot: never overwrites existing characters!
      const chosenOutfitItem = createOutfitInventoryItem(appearance.clothingStyle);
      const nextInventory = [
        chosenOutfitItem,
        ...INITIAL_INVENTORY.filter(
          (it) => it.quantity > 0 && it.id !== 'villager_clothes_item' && it.id !== chosenOutfitItem.id
        ).map((it) => ({ ...it })),
      ];
      const newChar = createFreshCharacterData({
        hasCreatedCharacter: true,
        playerName: trimmed,
        appearance: { ...appearance },
        inventory: nextInventory,
      });

      const curVault = vaultRef.current;
      let nextVault: SaveVaultV3 = {
        ...curVault,
        revision: (curVault.revision || 0) + 1,
        updatedAt: Date.now(),
        activeCharacterId: newChar.id,
        characters: [...curVault.characters, newChar].slice(0, MAX_CHARACTER_SLOTS),
        settings,
      };
      nextVault = appendBackupSnapshot(nextVault, newChar, 'manual', 'Personagem Criado');

      setIsCreatingNewSlot(false);
      applyCharacterToState(newChar);
      commitVault(nextVault);
      pushFloatingEvent(
        `Personagem salvo: ${trimmed}`,
        `Traje enviado ao Inventário: ${chosenOutfitItem.name}`,
        true
      );
    } else {
      // Editing appearance of an existing character: create pre-edit backup snapshot & save immediately
      const curVault = buildUpdatedVaultWithLiveState('pre_edit', 'Antes de Editar Aparência');
      const updatedChars = curVault.characters.map((c) =>
        c.id === activeCharacterId
          ? {
              ...c,
              playerName: trimmed,
              appearance: { ...appearance },
              updatedAt: Date.now(),
            }
          : c
      );
      commitVault({
        ...curVault,
        revision: (curVault.revision || 0) + 1,
        updatedAt: Date.now(),
        characters: updatedChars,
      });
    }

    soundEngine.playKatanaSwing(2);
    setScreen('hub');
  };

  const geralSummary = computeOverallPowerSummary(attributes, learnedBreathingStyle);
  const menuScale = settings.menuScale || 0.9;
  const currentWeaponInfo = getWeaponInfo(equippedWeapon);

  // 1. OPEN WORLD 3D SCREEN
  if (screen === 'world') {
    return (
      <OpenWorld3D
        key={`${activeCharacterId || 'world_default'}_${worldMode}`}
        worldMode={worldMode}
        playerName={playerName || 'Jovem da Vila'}
        appearance={appearance}
        attributes={attributes}
        inventory={inventory}
        coins={coins}
        ownedWeapons={ownedWeapons}
        equippedWeapon={equippedWeapon}
        ownedLantern={ownedLantern}
        equippedLantern={equippedLantern}
        equippedConsumableId={equippedConsumableId}
        onEquipConsumable={handleEquipConsumable}
        onDeleteInventoryItem={handleDeleteInventoryItem}
        onDeleteOwnedWeapon={handleDeleteOwnedWeapon}
        learnedBreathingStyle={learnedBreathingStyle}
        learnedBreathingStyles={learnedBreathingStyles}
        onSwitchBreathingStyle={handleSwitchBreathingStyle}
        onLearnBreathingStyle={(style) => {
          setLearnedBreathingStyle(style);
          setLearnedBreathingStyles((prev) =>
            prev.includes(style) ? prev : [...prev, style]
          );
          if (style === THUNDER_BREATHING_NAME) {
            handleUpdateThunderProgress((prev) => ({
              ...prev,
              paidAdmission: true,
              currentStage: 6,
            }));
            pushFloatingEvent(
              'Respiração do Trovão Despertada!',
              '1ª Forma desbloqueada · Teclas 1-0 (PC) / Segurar Ataque (Mobile)',
              true
            );
          } else if (style === FLAME_BREATHING_NAME) {
            handleUpdateFlameProgress((prev) => ({
              ...prev,
              paidAdmission: true,
              currentStage: 6,
            }));
            pushFloatingEvent(
              'Respiração das Chamas Despertada!',
              '1ª Forma desbloqueada · Teclas 1-9 (PC) / Segurar Ataque (Mobile)',
              true
            );
          } else if (style === WATER_BREATHING_NAME) {
            handleUpdateWaterProgress((prev) => ({
              ...prev,
              paidAdmission: true,
              currentStage: 6,
            }));
            pushFloatingEvent(
              'Respiração da Água Despertada!',
              '1ª Forma desbloqueada · Teclas 1-0 (PC) / Segurar Ataque (Mobile)',
              true
            );
          }
        }}
        thunderMasterProgress={thunderMasterProgress}
        onUpdateThunderProgress={handleUpdateThunderProgress}
        flameMasterProgress={flameMasterProgress}
        onUpdateFlameProgress={handleUpdateFlameProgress}
        waterMasterProgress={waterMasterProgress}
        onUpdateWaterProgress={handleUpdateWaterProgress}
        initialActiveQuest={activeQuest}
        onUpdateActiveQuest={handleUpdateActiveQuest}
        onPayThunderAdmission={handlePayThunderAdmission}
        onPayFlameAdmission={handlePayFlameAdmission}
        onPayWaterAdmission={handlePayWaterAdmission}
        onSellOniHorns={handleSellOniHorns}
        hasSeenWakeUpCutscene={hasSeenWakeUpCutscene}
        onCompleteWakeUpCutscene={() => setHasSeenWakeUpCutscene(true)}
        hasCompletedTutorial={hasCompletedTutorial}
        onSetHasCompletedTutorial={setHasCompletedTutorial}
        onBuyWeapon={handleBuyWeapon}
        onEquipWeapon={handleEquipWeapon}
        onBuyLantern={handleBuyLantern}
        onToggleLantern={handleToggleLantern}
        onEarnCoins={handleEarnCoins}
        settings={settings}
        onUpdateSettings={setSettings}
        onSaveMobileHudNow={handleSaveMobileHudNow}
        onAutoCalibrateScreen={handleAutoCalibrateScreen}
        onGainExp={handleGainExp}
        onGainExpAll={handleGainExpAllAttributes}
        onUpdateStats={setStatistics}
        onUseConsumable={handleUseInventoryItem}
        onLootItem={handleLootItem}
        onBuyStoreGarment={handleBuyStoreGarment}
        onEquipOutfit={handleEquipOutfit}
        onToggleStoreHaori={handleToggleStoreHaori}
        initialSpawnVillageId={spawnVillageId}
        initialSpawnBound={spawnExplicitlyBound}
        onUpdateSpawnVillage={(vId, isBound) => {
          setSpawnVillageId(vId);
          setSpawnExplicitlyBound(isBound);
        }}
        raikoRuinState={raikoRuinState}
        onUpdateRaikoRuinState={handleUpdateRaikoRuinState}
        emmeiRuinState={emmeiRuinState}
        onUpdateEmmeiRuinState={handleUpdateEmmeiRuinState}
        mizuchiRuinState={mizuchiRuinState}
        onUpdateMizuchiRuinState={handleUpdateMizuchiRuinState}
        slayerCorpsState={slayerCorpsState}
        onUpdateSlayerCorpsState={handleUpdateSlayerCorpsState}
        onCompleteFinalSelectionGraduation={handleCompleteFinalSelectionGraduation}
        onNotifyRuinCompleted={handleNotifyRuinCompleted}
        onLootRuinEquipment={handleLootRuinEquipment}
        initialWorldPosition={lastWorldPosition}
        liveWorldPosGetterRef={liveWorldPosGetterRef}
        onSaveWorldPosition={(pos) => {
          lastWorldPositionLiveRef.current = pos;
          setLastWorldPosition(pos);
        }}
        onReturnToHub={() => {
          const livePos = liveWorldPosGetterRef.current?.() ?? lastWorldPositionLiveRef.current;
          if (livePos) {
            lastWorldPositionLiveRef.current = livePos;
            setLastWorldPosition(livePos);
          }
          const nextVault = buildUpdatedVaultWithLiveState('world_exit');
          commitVault(nextVault);
          setScreen('hub');
        }}
        floatingEvents={floatingEvents}
        onDismissFloatingEvent={(id) =>
          setFloatingEvents((prev) => prev.filter((ev) => ev.id !== id))
        }
      />
    );
  }

  // 2. TAISHŌ UKIYŌ-E CHARACTER CREATION SCREEN (Scrollable Tabs for 22 Faces, 40 Hairs, 12 Outfits)
  if (screen === 'title') {
    return (
      <div
        style={{ zoom: menuScale }}
        className="relative h-screen w-full asanoha-pattern text-[#E6DCC8] flex flex-col overflow-hidden"
      >
        <TaishoWisteriaSprig className="pointer-events-none fixed top-0 left-0 w-24 h-24 z-0 opacity-80" />
        <TaishoWisteriaSprig
          flipX
          className="pointer-events-none fixed top-0 right-0 w-24 h-24 z-0 opacity-80"
        />

        {/* Compact Woodblock Top Bar */}
        <header className="relative z-10 flex items-center justify-between gap-2 px-3 lg:px-6 py-1.5 bg-[#121316] border-b-2 border-[#C5A059] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="hanko-seal px-1.5 py-0.5 text-[10px] font-black tracking-widest shrink-0">
              大正
            </span>
            <span className="font-display text-sm font-extrabold tracking-wide text-[#E6DCC8] truncate">
              Lâmina do Crepúsculo
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setVaultModalTab(vaultState.characters.length > 0 ? 'characters' : 'transfer');
                setIsVaultModalOpen(true);
              }}
              className="woodblock-btn px-2.5 py-1 text-[11px] font-extrabold bg-[#C5A059] hover:bg-[#d8b46b] text-[#121316] flex items-center gap-1 cursor-pointer"
            >
              <Users className="w-3 h-3" />
              <span>
                {vaultState.characters.length > 0
                  ? `Personagens (${vaultState.characters.length}/${MAX_CHARACTER_SLOTS})`
                  : 'Importar Save'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setIsTitleGuideOpen(true)}
              className="woodblock-btn px-2.5 py-1 text-[11px] font-extrabold bg-[#1B263B] hover:bg-[#2a3b59] text-[#C5A059] flex items-center gap-1 cursor-pointer"
            >
              <BookOpen className="w-3 h-3" />
              <span>Guia do Jogo</span>
            </button>
            <button
              type="button"
              onClick={() => setIsHudEditorModalOpen(true)}
              className="woodblock-btn px-2.5 py-1 text-[11px] font-bold bg-[#2D6A4F] hover:bg-[#23553e] text-[#E6DCC8] cursor-pointer"
            >
              Editor HUD
            </button>
            <button
              type="button"
              onClick={handleAutoCalibrateScreen}
              className="woodblock-btn px-2 py-1 text-[11px] font-bold bg-[#1B263B] hover:bg-[#24324D] text-[#E6DCC8] cursor-pointer hidden sm:inline-block"
            >
              Ajustar Tela
            </button>
            {isCreatingNewSlot && vaultState.characters.length > 0 ? (
              <button
                type="button"
                onClick={handleCancelCreateNewCharacter}
                className="woodblock-btn px-2.5 py-1 text-[11px] font-extrabold bg-[#1B263B] hover:bg-[#8B1E24] text-[#E6DCC8] cursor-pointer"
              >
                Cancelar
              </button>
            ) : (
              hasCreatedCharacter &&
              playerName.trim().length >= 2 && (
                <button
                  onClick={() => setScreen('hub')}
                  className="woodblock-btn px-2.5 py-1 text-[11px] font-extrabold bg-[#8B1E24] hover:bg-[#a6262d] text-[#E6DCC8] cursor-pointer"
                >
                  Menu
                </button>
              )
            )}
          </div>
        </header>

        {/* Compact Main Woodblock Container */}
        <main className="relative z-10 flex-1 overflow-y-auto px-3 lg:px-6 py-2.5">
          <div className="max-w-[960px] w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
            {/* Left Column: Washi Paper Character Creator */}
            <div className="lg:col-span-7 washi-surface woodblock-panel-gold p-3 flex flex-col text-[#121316]">
              <div className="mb-2 border-b-2 border-[#121316] pb-2 flex items-center justify-between gap-2">
                <div>
                  <div className="text-[10px] text-[#8B1E24] font-extrabold uppercase tracking-wider">
                    {isCreatingNewSlot
                      ? `Novo Slot (${vaultState.characters.length + 1}/${MAX_CHARACTER_SLOTS}) · Seus outros saves ficam intactos`
                      : 'Morador da Vila · Era Taishō'}
                  </div>
                  <h1 className="font-display text-lg font-black text-[#121316] leading-tight">
                    {isCreatingNewSlot
                      ? 'Criar Novo Personagem'
                      : hasCreatedCharacter
                      ? 'Editar Aparência'
                      : 'Crie seu Personagem'}
                  </h1>
                </div>
              </div>

              <form onSubmit={handleConfirmCharacter} className="space-y-3">
                {/* Name Input */}
                <div className="bg-[#DDD1B8] border-2 border-[#121316] p-3">
                  <label
                    htmlFor="hunter-name"
                    className="block text-xs font-extrabold text-[#121316] mb-1.5"
                  >
                    01. Nome do Personagem
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      id="hunter-name"
                      type="text"
                      maxLength={28}
                      value={playerName}
                      onChange={(e) => {
                        setPlayerName(e.target.value);
                        if (nameError) setNameError('');
                      }}
                      placeholder="Ex: Kenshin Kamado..."
                      className="flex-1 bg-[#F5EFE2] border-2 border-[#121316] focus:border-[#8B1E24] px-3 py-1.5 text-xs font-bold text-[#121316] placeholder-[#1B263B]/50 outline-none"
                    />
                    <button
                      type="submit"
                      className="woodblock-btn px-4 py-1.5 bg-[#8B1E24] hover:bg-[#a6262d] text-[#E6DCC8] font-extrabold text-xs cursor-pointer shrink-0"
                    >
                      {isCreatingNewSlot
                        ? 'Criar & Salvar Novo Slot'
                        : hasCreatedCharacter
                        ? 'Salvar Aparência & Ir ao Menu'
                        : 'Confirmar & Ir ao Menu'}
                    </button>
                  </div>
                  {nameError && (
                    <p className="mt-1 text-[11px] font-bold text-[#8B1E24]">{nameError}</p>
                  )}

                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#1B263B]">
                    <span className="font-bold">Sugestões:</span>
                    {PRESET_NAMES.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setPlayerName(preset);
                          setNameError('');
                        }}
                        className="text-[#8B1E24] hover:text-[#121316] font-bold underline cursor-pointer"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Color Pickers Row */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-[#DDD1B8] border-2 border-[#121316] p-2.5">
                  <div>
                    <span className="block text-[11px] font-extrabold text-[#121316] mb-1">
                      Cor do Cabelo ({HAIR_COLORS.length} tons)
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {HAIR_COLORS.map(([hex, label]) => (
                        <button
                          key={hex}
                          type="button"
                          title={label}
                          onClick={() => setAppearance((p) => ({ ...p, hairColor: hex }))}
                          className={`w-5 h-5 border-2 cursor-pointer ${
                            appearance.hairColor === hex
                              ? 'border-[#8B1E24] scale-110 ring-2 ring-[#C5A059]'
                              : 'border-[#121316] opacity-80'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="block text-[11px] font-extrabold text-[#121316] mb-1">
                      Cor dos Olhos Anime ({EYE_COLORS.length} tons)
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {EYE_COLORS.map(([hex, label]) => (
                        <button
                          key={hex}
                          type="button"
                          title={label}
                          onClick={() => setAppearance((p) => ({ ...p, eyeColor: hex }))}
                          className={`w-5 h-5 border-2 cursor-pointer ${
                            appearance.eyeColor === hex
                              ? 'border-[#8B1E24] scale-110 ring-2 ring-[#C5A059]'
                              : 'border-[#121316] opacity-80'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                {/* Customization Sub-Tabs */}
                <div className="border-2 border-[#121316] bg-[#EFE6D4] overflow-hidden">
                  <div className="flex items-center border-b-2 border-[#121316] bg-[#1B263B] overflow-x-auto">
                    <button
                      type="button"
                      onClick={() => setCreatorSubTab('rosto')}
                      className={`flex-1 py-2 px-3 text-xs font-extrabold whitespace-nowrap cursor-pointer border-r border-[#121316] ${
                        creatorSubTab === 'rosto'
                          ? 'bg-[#8B1E24] text-[#E6DCC8]'
                          : 'text-[#E6DCC8]/75 hover:text-[#C5A059]'
                      }`}
                    >
                      02. Rosto Modular
                    </button>
                    <button
                      type="button"
                      onClick={() => setCreatorSubTab('cabelo')}
                      className={`flex-1 py-2 px-3 text-xs font-extrabold whitespace-nowrap cursor-pointer border-r border-[#121316] ${
                        creatorSubTab === 'cabelo'
                          ? 'bg-[#8B1E24] text-[#E6DCC8]'
                          : 'text-[#E6DCC8]/75 hover:text-[#C5A059]'
                      }`}
                    >
                      03. Cabelos ({HAIR_STYLES.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setCreatorSubTab('roupa')}
                      className={`flex-1 py-2 px-3 text-xs font-extrabold whitespace-nowrap cursor-pointer flex items-center justify-center gap-1 ${
                        creatorSubTab === 'roupa'
                          ? 'bg-[#8B1E24] text-[#E6DCC8]'
                          : 'text-[#E6DCC8]/75 hover:text-[#C5A059]'
                      }`}
                    >
                      {hasCreatedCharacter && <Lock className="w-3 h-3 shrink-0 text-[#C5A059]" />}
                      <span>
                        04. Roupas ({VILLAGER_CLOTHING_STYLES.length})
                      </span>
                    </button>
                  </div>

                  {creatorSubTab === 'rosto' && (
                    <div className="px-2.5 pt-2 pb-1.5 bg-[#DDD1B8] border-b-2 border-[#121316] flex flex-wrap items-center gap-1.5">
                      {[
                        { id: 'olhos', label: `Olhos (${ANIME_EYE_STYLES.length})` },
                        { id: 'sobrancelha', label: `Sobrancelha (${ANIME_BROW_STYLES.length})` },
                        { id: 'nariz', label: `Nariz (${ANIME_NOSE_STYLES.length})` },
                        { id: 'boca', label: `Boca (${ANIME_MOUTH_STYLES.length})` },
                        { id: 'marcas', label: `Marcas (${ANIME_SPECIAL_MARKS.length})` },
                        { id: 'presets', label: `Rostos (${ANIME_FACE_STYLES.length})` },
                      ].map((part) => (
                        <button
                          key={part.id}
                          type="button"
                          onClick={() =>
                            setFacePartTab(
                              part.id as
                                | 'olhos'
                                | 'sobrancelha'
                                | 'nariz'
                                | 'boca'
                                | 'marcas'
                                | 'presets'
                            )
                          }
                          className={`px-2.5 py-1 border border-[#121316] text-[11px] font-extrabold cursor-pointer ${
                            facePartTab === part.id
                              ? 'bg-[#8B1E24] text-[#E6DCC8]'
                              : 'bg-[#E6DCC8] text-[#121316] hover:bg-[#C5A059]'
                          }`}
                        >
                          {part.label}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="max-h-[225px] overflow-y-auto p-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {creatorSubTab === 'rosto' &&
                      facePartTab === 'olhos' &&
                      ANIME_EYE_STYLES.map((eye) => {
                        const currentPreset =
                          ANIME_FACE_STYLES.find((f) => f.id === appearance.faceStyle) ||
                          ANIME_FACE_STYLES[0];
                        const activeEye = appearance.eyeStyle || currentPreset.eyeShape;
                        const active = activeEye === eye.id;
                        return (
                          <button
                            key={eye.id}
                            type="button"
                            onClick={() =>
                              setAppearance((prev) => ({ ...prev, eyeStyle: eye.id }))
                            }
                            className={`text-left p-2 border-2 cursor-pointer ${
                              active
                                ? 'bg-[#1B263B] border-[#8B1E24] text-[#E6DCC8]'
                                : 'bg-[#F5EFE2] border-[#121316] text-[#121316] hover:bg-[#DDD1B8]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-xs font-extrabold truncate">{eye.name}</span>
                              <span className="text-[9px] px-1.5 py-0.5 bg-[#8B1E24] text-[#E6DCC8] font-bold shrink-0">
                                {eye.characterRef}
                              </span>
                            </div>
                            <div className="text-[10px] opacity-80 line-clamp-1 mt-0.5">
                              {eye.desc}
                            </div>
                          </button>
                        );
                      })}

                    {creatorSubTab === 'rosto' &&
                      facePartTab === 'sobrancelha' &&
                      ANIME_BROW_STYLES.map((brow) => {
                        const currentPreset =
                          ANIME_FACE_STYLES.find((f) => f.id === appearance.faceStyle) ||
                          ANIME_FACE_STYLES[0];
                        const activeBrow = appearance.browStyle || currentPreset.browStyle;
                        const active = activeBrow === brow.id;
                        return (
                          <button
                            key={brow.id}
                            type="button"
                            onClick={() =>
                              setAppearance((prev) => ({ ...prev, browStyle: brow.id }))
                            }
                            className={`text-left p-2 border-2 cursor-pointer ${
                              active
                                ? 'bg-[#1B263B] border-[#8B1E24] text-[#E6DCC8]'
                                : 'bg-[#F5EFE2] border-[#121316] text-[#121316] hover:bg-[#DDD1B8]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-xs font-extrabold truncate">{brow.name}</span>
                              <span className="text-[9px] px-1.5 py-0.5 bg-[#C5A059] text-[#121316] font-bold shrink-0">
                                {brow.characterRef}
                              </span>
                            </div>
                            <div className="text-[10px] opacity-80 line-clamp-1 mt-0.5">
                              {brow.desc}
                            </div>
                          </button>
                        );
                      })}

                    {creatorSubTab === 'rosto' &&
                      facePartTab === 'nariz' &&
                      ANIME_NOSE_STYLES.map((nose) => {
                        const currentPreset =
                          ANIME_FACE_STYLES.find((f) => f.id === appearance.faceStyle) ||
                          ANIME_FACE_STYLES[0];
                        const activeNose =
                          appearance.noseStyle || currentPreset.noseStyle || 'classic_ufotable';
                        const active = activeNose === nose.id;
                        return (
                          <button
                            key={nose.id}
                            type="button"
                            onClick={() =>
                              setAppearance((prev) => ({ ...prev, noseStyle: nose.id }))
                            }
                            className={`text-left p-2 border-2 cursor-pointer ${
                              active
                                ? 'bg-[#1B263B] border-[#8B1E24] text-[#E6DCC8]'
                                : 'bg-[#F5EFE2] border-[#121316] text-[#121316] hover:bg-[#DDD1B8]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-xs font-extrabold truncate">{nose.name}</span>
                              <span className="text-[9px] px-1.5 py-0.5 bg-[#8E6BBF] text-[#121316] font-bold shrink-0">
                                {nose.characterRef}
                              </span>
                            </div>
                            <div className="text-[10px] opacity-80 line-clamp-1 mt-0.5">
                              {nose.desc}
                            </div>
                          </button>
                        );
                      })}

                    {creatorSubTab === 'rosto' &&
                      facePartTab === 'boca' &&
                      ANIME_MOUTH_STYLES.map((mouth) => {
                        const currentPreset =
                          ANIME_FACE_STYLES.find((f) => f.id === appearance.faceStyle) ||
                          ANIME_FACE_STYLES[0];
                        const activeMouth = appearance.mouthStyle || currentPreset.mouthStyle;
                        const active = activeMouth === mouth.id;
                        return (
                          <button
                            key={mouth.id}
                            type="button"
                            onClick={() =>
                              setAppearance((prev) => ({ ...prev, mouthStyle: mouth.id }))
                            }
                            className={`text-left p-2 border-2 cursor-pointer ${
                              active
                                ? 'bg-[#1B263B] border-[#8B1E24] text-[#E6DCC8]'
                                : 'bg-[#F5EFE2] border-[#121316] text-[#121316] hover:bg-[#DDD1B8]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-xs font-extrabold truncate">{mouth.name}</span>
                              <span className="text-[9px] px-1.5 py-0.5 bg-[#8B1E24] text-[#E6DCC8] font-bold shrink-0">
                                {mouth.characterRef}
                              </span>
                            </div>
                            <div className="text-[10px] opacity-80 line-clamp-1 mt-0.5">
                              {mouth.desc}
                            </div>
                          </button>
                        );
                      })}

                    {creatorSubTab === 'rosto' &&
                      facePartTab === 'marcas' &&
                      ANIME_SPECIAL_MARKS.map((mark) => {
                        const currentPreset =
                          ANIME_FACE_STYLES.find((f) => f.id === appearance.faceStyle) ||
                          ANIME_FACE_STYLES[0];
                        const activeMark = appearance.specialMark || currentPreset.specialMark;
                        const active = activeMark === mark.id;
                        return (
                          <button
                            key={mark.id}
                            type="button"
                            onClick={() =>
                              setAppearance((prev) => ({ ...prev, specialMark: mark.id }))
                            }
                            className={`text-left p-2 border-2 cursor-pointer ${
                              active
                                ? 'bg-[#1B263B] border-[#8B1E24] text-[#E6DCC8]'
                                : 'bg-[#F5EFE2] border-[#121316] text-[#121316] hover:bg-[#DDD1B8]'
                            }`}
                          >
                            <div className="text-xs font-extrabold truncate">{mark.name}</div>
                            <div className="text-[10px] opacity-80 line-clamp-1 mt-0.5">
                              {mark.desc}
                            </div>
                          </button>
                        );
                      })}

                    {creatorSubTab === 'rosto' &&
                      facePartTab === 'presets' &&
                      ANIME_FACE_STYLES.map((face) => {
                        const active = appearance.faceStyle === face.id;
                        return (
                          <button
                            key={face.id}
                            type="button"
                            onClick={() =>
                              setAppearance((prev) => ({
                                ...prev,
                                faceStyle: face.id,
                                eyeStyle: face.eyeShape,
                                browStyle: face.browStyle,
                                noseStyle: face.noseStyle || 'classic_ufotable',
                                mouthStyle: face.mouthStyle,
                                specialMark: face.specialMark,
                              }))
                            }
                            className={`text-left p-2 border-2 cursor-pointer ${
                              active
                                ? 'bg-[#1B263B] border-[#8B1E24] text-[#E6DCC8]'
                                : 'bg-[#F5EFE2] border-[#121316] text-[#121316] hover:bg-[#DDD1B8]'
                            }`}
                          >
                            <div className="text-xs font-extrabold truncate">{face.name}</div>
                            <div className="text-[10px] opacity-80 line-clamp-1 mt-0.5">
                              {face.desc}
                            </div>
                          </button>
                        );
                      })}

                    {creatorSubTab === 'cabelo' &&
                      HAIR_STYLES.map((hair) => {
                        const active = appearance.hairStyle === hair.id;
                        return (
                          <button
                            key={hair.id}
                            type="button"
                            onClick={() =>
                              setAppearance((prev) => ({ ...prev, hairStyle: hair.id }))
                            }
                            className={`text-left p-2 border-2 cursor-pointer ${
                              active
                                ? 'bg-[#1B263B] border-[#8B1E24] text-[#E6DCC8]'
                                : 'bg-[#F5EFE2] border-[#121316] text-[#121316] hover:bg-[#DDD1B8]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-xs font-extrabold truncate">{hair.name}</span>
                              <div className="flex items-center gap-1 shrink-0">
                                <span className="text-[9px] px-1.5 py-0.5 font-extrabold bg-[#121316] text-[#C5A059]">
                                  {hair.lengthTag}
                                </span>
                                <span
                                  className={`text-[9px] px-1.5 py-0.5 font-bold ${
                                    hair.hasBangs
                                      ? 'bg-[#C5A059] text-[#121316]'
                                      : 'bg-[#8E6BBF] text-[#121316]'
                                  }`}
                                >
                                  {hair.hasBangs ? 'Com Franja' : 'Testa Livre'}
                                </span>
                              </div>
                            </div>
                            <div className="text-[10px] opacity-85 line-clamp-1 mt-0.5">
                              <span className="font-bold">{hair.characterRef}:</span> {hair.desc}
                            </div>
                          </button>
                        );
                      })}

                    {creatorSubTab === 'roupa' && hasCreatedCharacter && (
                      <div className="sm:col-span-2 bg-[#1B263B] border-2 border-[#121316] p-2.5 flex items-start gap-2 text-[#E6DCC8]">
                        <Lock className="w-4 h-4 text-[#C5A059] shrink-0 mt-0.5" />
                        <div>
                          <div className="text-xs font-extrabold text-[#C5A059]">
                            Traje Inicial Definido (Bloqueado na Criação)
                          </div>
                          <p className="text-[10px] opacity-90 leading-snug">
                            Após criar o personagem, não é mais possível trocar a roupa no menu de
                            criação. O traje escolhido já foi enviado para o seu{' '}
                            <strong>Inventário</strong>.
                          </p>
                        </div>
                      </div>
                    )}

                    {creatorSubTab === 'roupa' &&
                      VILLAGER_CLOTHING_STYLES.map((cloth) => {
                        const active = appearance.clothingStyle === cloth.id;
                        return (
                          <button
                            key={cloth.id}
                            type="button"
                            disabled={hasCreatedCharacter}
                            onClick={() => {
                              if (hasCreatedCharacter) return;
                              setAppearance((prev) => ({ ...prev, clothingStyle: cloth.id }));
                            }}
                            className={`text-left p-2 border-2 ${
                              hasCreatedCharacter
                                ? active
                                  ? 'bg-[#1B263B] border-[#C5A059] text-[#E6DCC8] cursor-not-allowed'
                                  : 'bg-[#E5DEC9] border-[#121316]/50 text-[#121316]/55 opacity-60 cursor-not-allowed'
                                : active
                                ? 'bg-[#1B263B] border-[#8B1E24] text-[#E6DCC8] cursor-pointer'
                                : 'bg-[#F5EFE2] border-[#121316] text-[#121316] hover:bg-[#DDD1B8] cursor-pointer'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-extrabold truncate">{cloth.name}</span>
                              <div className="flex items-center gap-1 shrink-0">
                                {hasCreatedCharacter && active && (
                                  <span className="text-[9px] px-1.5 py-0.5 font-extrabold bg-[#8B1E24] text-[#E6DCC8]">
                                    No Inventário
                                  </span>
                                )}
                                <span className="text-[9px] px-1.5 py-0.5 font-bold bg-[#C5A059] text-[#121316]">
                                  {cloth.motifBadge}
                                </span>
                                <span
                                  className="w-3.5 h-3.5 border border-[#121316]"
                                  style={{
                                    background: `linear-gradient(135deg, ${cloth.primaryHex} 50%, ${cloth.secondaryHex} 50%)`,
                                  }}
                                />
                              </div>
                            </div>
                            <div className="text-[10px] opacity-80 line-clamp-1 mt-0.5">
                              {cloth.desc}
                            </div>
                          </button>
                        );
                      })}
                  </div>
                </div>
              </form>
            </div>

            {/* Right Column: Compact 3D Preview */}
            <div className="lg:col-span-5 flex flex-col bg-[#121316] woodblock-panel-gold overflow-hidden h-[290px] sm:h-[350px]">
              <div className="px-3 py-2 bg-[#1B263B] border-b-2 border-[#C5A059] flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-xs font-extrabold text-[#E6DCC8]">
                    Retrato 3D
                  </h2>
                </div>
                <div className="flex items-center gap-1 bg-[#121316] p-0.5 border border-[#C5A059]">
                  <button
                    type="button"
                    onClick={() => setPreviewAction('idle')}
                    className={`px-2 py-1 text-[10px] font-bold cursor-pointer ${
                      previewAction === 'idle'
                        ? 'bg-[#8B1E24] text-[#E6DCC8]'
                        : 'text-[#E6DCC8]/75 hover:text-[#C5A059]'
                    }`}
                  >
                    Pose
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewAction('run')}
                    className={`px-2 py-1 text-[10px] font-bold cursor-pointer ${
                      previewAction === 'run'
                        ? 'bg-[#8B1E24] text-[#E6DCC8]'
                        : 'text-[#E6DCC8]/75 hover:text-[#C5A059]'
                    }`}
                  >
                    Correr
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewAction('swing');
                      soundEngine.playKatanaSwing(1);
                    }}
                    className={`px-2 py-1 text-[10px] font-bold cursor-pointer ${
                      previewAction === 'swing'
                        ? 'bg-[#8B1E24] text-[#E6DCC8]'
                        : 'text-[#E6DCC8]/75 hover:text-[#C5A059]'
                    }`}
                  >
                    Socar
                  </button>
                </div>
              </div>

              <div className="flex-1 relative">
                <CharacterPreview3D
                  appearance={appearance}
                  equippedWeapon="none"
                  previewAction={previewAction}
                  lightweightMode={Boolean(
                    settings.simplifiedLighting ||
                      settings.lowTextureQuality ||
                      settings.antialiasEnabled === false
                  )}
                />
              </div>
            </div>
          </div>
        </main>

        <CharacterVaultModal
          isOpen={isVaultModalOpen}
          initialTab={vaultModalTab}
          vault={vaultState}
          activeCharacterId={activeCharacterId}
          cacheHealth={cacheHealth}
          onClose={() => setIsVaultModalOpen(false)}
          onSelectCharacter={handleSelectCharacter}
          onStartCreateNewCharacter={handleStartCreateNewCharacter}
          onDuplicateCharacter={handleDuplicateCharacter}
          onDeleteCharacter={handleDeleteCharacter}
          onRestoreDeletedCharacter={handleRestoreDeletedCharacter}
          onPurgeDeletedCharacter={handlePurgeDeletedCharacter}
          onSaveAllCachesNow={handleSaveAllCachesNow}
          onCreateManualBackup={handleCreateManualBackup}
          onRestoreBackupSnapshot={handleRestoreBackupSnapshot}
          onImportCharacter={handleImportCharacter}
          onImportVault={handleImportVault}
        />
        <HudEditorModal
          isOpen={isHudEditorModalOpen}
          onClose={() => setIsHudEditorModalOpen(false)}
          layout={settings.mobileHudLayout || DEFAULT_MOBILE_HUD_LAYOUT}
          globalHudScale={settings.hudScale || 0.92}
          lastSavedAt={lastHudSavedAt}
          onChangeLayout={(nextLayout, markCustom = true) =>
            setSettings((prev) => ({
              ...prev,
              mobileHudLayout: nextLayout,
              hasCustomMobileHudLayout: markCustom,
            }))
          }
          onChangeHudScale={(nextScale) =>
            setSettings((prev) => ({
              ...prev,
              hudScale: nextScale,
              hasCustomMobileHudLayout: true,
            }))
          }
          onSaveNow={handleSaveMobileHudNow}
          onAutoCalibrate={handleAutoCalibrateScreen}
        />
        {isTitleGuideOpen && (
          <GameGuideView
            isModal
            isMobileMode={settings.mobileHudEnabled}
            hasCompletedTutorial={hasCompletedTutorial}
            onClose={() => setIsTitleGuideOpen(false)}
          />
        )}
      </div>
    );
  }

  // 3. TAISHŌ UKIYŌ-E HUB MENU SCREEN
  return (
    <div
      style={{ zoom: menuScale }}
      className="relative h-screen w-full asanoha-pattern text-[#E6DCC8] flex flex-col overflow-hidden"
    >
      <TaishoWisteriaSprig className="pointer-events-none fixed top-0 left-0 w-24 h-24 z-0 opacity-75" />
      <TaishoWisteriaSprig
        flipX
        className="pointer-events-none fixed top-0 right-0 w-24 h-24 z-0 opacity-75"
      />

      {/* Compact Woodblock Top Navigation Bar */}
      <header className="relative z-10 flex items-center justify-between gap-2 px-3 lg:px-6 py-1.5 bg-[#121316] border-b-2 border-[#C5A059] shrink-0">
        <button
          onClick={() => handleSelectHubTab('status')}
          className="flex items-center gap-1.5 font-display text-sm font-extrabold tracking-wide text-[#E6DCC8] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span className="hanko-seal px-1.5 py-0.5 text-[10px] font-black">鬼狩</span>
          <span className="hidden sm:inline">Lâmina do Crepúsculo</span>
        </button>

        {/* Scrollable Woodblock Tabs Bar */}
        <nav className="flex items-center gap-1 text-[11px] font-bold overflow-x-auto py-0.5">
          {HUB_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => handleSelectHubTab(tab.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-1 px-2.5 border-2 border-[#121316] whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1 transition-[background-color,color,transform] duration-150 ease-out active:translate-y-[1px] ${
                  isActive
                    ? 'bg-[#8B1E24] text-[#E6DCC8] outline outline-1 outline-[#C5A059] -outline-offset-2'
                    : 'bg-[#1B263B] text-[#E6DCC8]/85 hover:bg-[#E6DCC8] hover:text-[#121316]'
                }`}
              >
                <span className="text-[9px] px-1 bg-[#121316] text-[#C5A059] font-mono-tabular hidden md:inline">
                  {tab.tag}
                </span>
                <span>{tab.label}</span>
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-x-1 bottom-[1px] h-[2px] bg-[#C5A059] origin-center transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                    isActive ? 'scale-x-100 opacity-100' : 'scale-x-0 opacity-0'
                  }`}
                />
              </button>
            );
          })}
        </nav>

        <div className="shrink-0 flex items-center gap-1.5">
          <button
            type="button"
            onClick={handlePlayOffline}
            className="woodblock-btn px-3 py-1.5 bg-[#8B1E24] hover:bg-[#a6262d] text-[#E6DCC8] outline outline-1 outline-[#C5A059] -outline-offset-2 text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer"
          >
            Jogue Offline
          </button>
          <button
            type="button"
            onClick={handlePlayOnline}
            className="woodblock-btn px-3 py-1.5 bg-[#1B3A4B] hover:bg-[#234d63] text-[#E6DCC8] outline outline-1 outline-[#C5A059] -outline-offset-2 text-xs font-extrabold whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
            title={`Conectar ao ${ONLINE_SERVER_NAME} (v${GAME_VERSION})`}
          >
            <Globe className="w-3.5 h-3.5 text-[#C5A059]" />
            <span>Jogue Online</span>
          </button>
        </div>
      </header>

      {/* Compact Sub-Header: Protagonist Portrait Strip */}
      <div className="relative z-10 px-3 lg:px-6 py-1.5 bg-[#1B263B] border-b-2 border-[#121316] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <TaishoProtagonistPortrait appearance={appearance} sizeClass="w-8 h-8" />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-display text-xs sm:text-sm font-extrabold text-[#E6DCC8] truncate">
                {playerName || 'Jovem da Vila'}
              </span>
              <span className="px-1.5 py-0.5 bg-[#121316] border border-[#C5A059] text-[9px] font-bold text-[#C5A059] shrink-0">
                {geralSummary.rankKanji} Geral {geralSummary.geralPower.toLocaleString('pt-BR')} · Nv.{geralSummary.totalLevel}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[10px]">
              <span className="font-bold text-[#C5A059]">{coins} Mon</span>
              <span className="text-[#E6DCC8] truncate">
                · {currentWeaponInfo ? currentWeaponInfo.name : 'Punhos'}
              </span>
              {calibrationStatus && (
                <span className="hidden xl:inline text-[9px] text-[#E6DCC8]/70">
                  · {calibrationStatus}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setVaultModalTab('characters');
              setIsVaultModalOpen(true);
            }}
            className="woodblock-btn px-2 py-1 bg-[#C5A059] hover:bg-[#d8b46b] text-[#121316] text-[10px] font-black flex items-center gap-1 cursor-pointer"
          >
            <Users className="w-3 h-3" />
            <span>
              Personagens ({vaultState.characters.length}/{MAX_CHARACTER_SLOTS})
            </span>
          </button>
          <button
            type="button"
            onClick={handleSaveAllCachesNow}
            className={`woodblock-btn px-2 py-1 text-[10px] font-extrabold flex items-center gap-1 cursor-pointer ${
              quickSaveBadge
                ? 'bg-[#2D6A4F] text-[#F5EFE2]'
                : 'bg-[#121316] hover:bg-[#2D6A4F] text-[#E6DCC8]'
            }`}
          >
            <Save className="w-3 h-3" />
            <span>{quickSaveBadge ? 'Salvo ✓' : 'Salvar'}</span>
          </button>
          <button
            onClick={() => setScreen('title')}
            className="woodblock-btn px-2 py-1 bg-[#E6DCC8] hover:bg-[#C5A059] text-[#121316] text-[10px] font-extrabold cursor-pointer"
          >
            Aparência
          </button>
          <button
            type="button"
            onClick={() => setIsHudEditorModalOpen(true)}
            className="woodblock-btn px-2 py-1 bg-[#2D6A4F] hover:bg-[#23553e] text-[#E6DCC8] text-[10px] font-extrabold cursor-pointer"
          >
            Editor HUD
          </button>
          <button
            type="button"
            onClick={() =>
              setSettings((prev) => ({
                ...prev,
                mobileHudEnabled: !prev.mobileHudEnabled,
              }))
            }
            className={`woodblock-btn px-2 py-1 text-[10px] font-extrabold cursor-pointer ${
              settings.mobileHudEnabled
                ? 'bg-[#8B1E24] text-[#E6DCC8]'
                : 'bg-[#121316] text-[#E6DCC8]'
            }`}
          >
            {settings.mobileHudEnabled ? 'Mobile: ON' : 'Mobile: OFF'}
          </button>
          <button
            type="button"
            onClick={handleAutoCalibrateScreen}
            className="woodblock-btn px-2 py-1 bg-[#121316] hover:bg-[#8B1E24] text-[#C5A059] text-[10px] font-bold cursor-pointer hidden sm:inline-block"
          >
            Ajustar Tela
          </button>
        </div>
      </div>

      {recoveryNotice && (
        <div className="relative z-10 px-3 lg:px-6 py-1.5 bg-[#2D6A4F] border-b-2 border-[#121316] text-[#F5EFE2] text-[11px] font-extrabold flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{recoveryNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setRecoveryNotice(null)}
            className="text-[10px] underline cursor-pointer shrink-0"
          >
            Ok
          </button>
        </div>
      )}

      {/* Scrollable Woodblock & Washi Tab Content */}
      <main ref={hubMainRef} className="relative z-10 flex-1 overflow-y-auto overflow-x-hidden px-3 lg:px-6 py-3">
        <MotionConfig reducedMotion={settings.reduceUiAnimations ? 'always' : 'user'}>
          <div className="max-w-[960px] w-full mx-auto">
            <AnimatePresence mode="wait" initial={false} custom={hubTabDirection}>
              <motion.div
                key={activeTab}
                custom={hubTabDirection}
                variants={HUB_PANEL_VARIANTS}
                initial="enter"
                animate="center"
                exit="exit"
                className="will-change-[transform,opacity]"
              >
          {/* TAB 1: STATUS & ATRIBUTOS */}
          {activeTab === 'status' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
              <div className="lg:col-span-4 bg-[#121316] woodblock-panel-gold overflow-hidden flex flex-col h-[280px] sm:h-[330px]">
                <div className="px-3 py-2 bg-[#1B263B] border-b-2 border-[#C5A059] flex items-center justify-between">
                  <div>
                    <h2 className="font-display text-xs font-extrabold text-[#E6DCC8]">
                      Modelo 3D Atual
                    </h2>
                    <p className="text-[10px] text-[#C5A059] font-mono-tabular">
                      PV: {computeAttributeValue(attributes.vitality)} · Estamina:{' '}
                      {computeAttributeValue(attributes.stamina)} · Força:{' '}
                      {computeAttributeValue(attributes.strength)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 bg-[#121316] p-0.5 border border-[#C5A059]">
                    <button
                      onClick={() => setPreviewAction('idle')}
                      className={`px-2 py-0.5 text-[10px] font-bold cursor-pointer ${
                        previewAction === 'idle'
                          ? 'bg-[#8B1E24] text-[#E6DCC8]'
                          : 'text-[#E6DCC8]/75'
                      }`}
                    >
                      Pose
                    </button>
                    <button
                      onClick={() => setPreviewAction('run')}
                      className={`px-2 py-0.5 text-[10px] font-bold cursor-pointer ${
                        previewAction === 'run'
                          ? 'bg-[#8B1E24] text-[#E6DCC8]'
                          : 'text-[#E6DCC8]/75'
                      }`}
                    >
                      Correr
                    </button>
                    <button
                      onClick={() => {
                        setPreviewAction('swing');
                        soundEngine.playKatanaSwing(1);
                      }}
                      className={`px-2 py-0.5 text-[10px] font-bold cursor-pointer ${
                        previewAction === 'swing'
                          ? 'bg-[#8B1E24] text-[#E6DCC8]'
                          : 'text-[#E6DCC8]/75'
                      }`}
                    >
                      {equippedWeapon === 'none' ? 'Soco' : 'Corte'}
                    </button>
                  </div>
                </div>
                <div className="flex-1">
                  <CharacterPreview3D
                    appearance={appearance}
                    equippedWeapon={equippedWeapon}
                    customKatanaSpec={
                      equippedWeapon === 'katana_nichirin_slayer'
                        ? buildNichirinCustomSpec(slayerCorpsState.nichirinBladeColorHex)
                        : undefined
                    }
                    equippedLantern={equippedLantern}
                    previewAction={previewAction}
                    lightweightMode={Boolean(
                      settings.simplifiedLighting ||
                        settings.lowTextureQuality ||
                        settings.antialiasEnabled === false
                    )}
                  />
                </div>
              </div>

              <motion.div
                initial={HUB_SECONDARY_PANEL_INITIAL}
                animate={HUB_SECONDARY_PANEL_ANIMATE}
                className="lg:col-span-8 washi-surface woodblock-panel-gold p-4 space-y-3 text-[#121316] will-change-[transform,opacity]"
              >
                <div className="border-b-2 border-[#121316] pb-2 flex items-center justify-between">
                  <div>
                    <h2 className="font-display text-sm font-black text-[#121316]">
                      Atributos de Progressão por Prática
                    </h2>
                    <p className="text-[11px] text-[#1B263B] font-medium">
                      Treine no Boneco da Vila (&ldquo;Treinar Esgrima&rdquo;), faça exercícios ou
                      enfrente Onis à noite.
                    </p>
                  </div>
                  <span className="hanko-seal px-2 py-0.5 text-[10px] font-black">修業</span>
                </div>

                <GeralPowerCard summary={geralSummary} />

                {slayerCorpsState.isSlayerMember && (() => {
                  const sRank = getSlayerRankMeta(
                    slayerCorpsState.isSlayerMember,
                    slayerCorpsState.contributionPoints
                  );
                  const nextSRank = getNextSlayerRankMeta(sRank);
                  return (
                    <div className="bg-[#161522] border-2 border-[#a855f7] p-3 text-[#F5EFE2] flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-[10px] font-black uppercase tracking-wider text-purple-300">
                          Corpo de Caçadores de Onis · Rank Oficial
                        </div>
                        <div className="text-sm font-black text-white">
                          {sRank.name} ({sRank.kanji}) ·{' '}
                          <span className="text-emerald-300">+{sRank.xpBonusPct}% EXP Global</span>
                        </div>
                      </div>
                      <div className="text-right font-mono-tabular text-[11px]">
                        <div className="text-amber-300 font-black">
                          {slayerCorpsState.contributionPoints} pts de Contribuição
                        </div>
                        <div className="text-purple-200/80 text-[10px]">
                          {nextSRank
                            ? `Próximo: ${nextSRank.name} (${nextSRank.minPoints} pts)`
                            : 'Patente Máxima · Pilar (Hashira)'}
                        </div>
                      </div>
                    </div>
                  );
                })()}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {(Object.values(attributes) as AttributeProgress[]).map((attr) => {
                    const pct = Math.min(
                      100,
                      Math.round((attr.currentExp / attr.nextLevelExp) * 100)
                    );
                    const val = computeAttributeValue(attr);
                    return (
                      <div
                        key={attr.key}
                        className="bg-[#F5EFE2] border-2 border-[#121316] p-3 flex flex-col justify-between shadow-[2px_2px_0_#121316]"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h3 className="text-xs font-extrabold text-[#121316]">{attr.name}</h3>
                              <p className="text-[10px] text-[#1B263B]">{attr.subtitle}</p>
                            </div>
                            <div className="text-right font-mono-tabular">
                              <span className="text-xs font-black text-[#8B1E24]">
                                Nv. {attr.level}
                              </span>
                              <div className="text-[10px] font-bold text-[#1B263B]">
                                {val} {attr.unitLabel}
                              </div>
                            </div>
                          </div>
                          <p className="mt-1.5 text-[11px] text-[#121316]/85 leading-snug">
                            {attr.description}
                          </p>
                        </div>

                        <div className="mt-2.5 pt-2 border-t border-[#121316]/30">
                          <div className="flex items-center justify-between text-[10px] font-mono-tabular font-bold mb-1">
                            <span className="text-[#1B263B]">EXP de Prática</span>
                            <span className="text-[#121316]">
                              {attr.currentExp} / {attr.nextLevelExp} ({pct}%)
                            </span>
                          </div>
                          <div className="w-full h-2 bg-[#121316] border border-[#121316] overflow-hidden">
                            <div
                              className="h-full bg-[#8B1E24] origin-left"
                              style={{ transform: `scaleX(${pct / 100})` }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </motion.div>
            </div>
          )}

          {/* TAB 2: INVENTÁRIO */}
          {activeTab === 'inventario' && (() => {
            const firstOwnedKatana = inventory.find(
              (it) => it.quantity > 0 && it.weaponId?.startsWith('katana') && ownedWeapons.includes(it.weaponId)
            )?.weaponId;
            const validInspectedWeapon =
              inspectedInventoryWeapon && ownedWeapons.includes(inspectedInventoryWeapon)
                ? inspectedInventoryWeapon
                : null;
            const previewWeapon: EquippedWeaponId =
              validInspectedWeapon ??
              (equippedWeapon.startsWith('katana') ? equippedWeapon : firstOwnedKatana ?? equippedWeapon);
            const previewSpec = previewWeapon.startsWith('katana')
              ? getKatanaProceduralSpec(previewWeapon)
              : null;
            const previewWeaponInfo = getWeaponInfo(previewWeapon);

            return (
              <div className="washi-surface woodblock-panel-gold p-4 space-y-4 text-[#121316]">
                <div className="border-b-2 border-[#121316] pb-2 flex items-center justify-between">
                  <div>
                    <h2 className="font-display text-sm font-black text-[#121316]">
                      Inventário & Forja Procedural
                    </h2>
                    <p className="text-[11px] text-[#1B263B]">
                      Cada katana é renderizada com lâmina, hamon, tsuba e trançado próprios em 2D e 3D.
                    </p>
                  </div>
                  <span className="hanko-seal px-2 py-0.5 text-[10px] font-black">所持</span>
                </div>

                {/* Live Procedural 3D Weapon Inspector */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 bg-[#E6DCC8] border-2 border-[#121316] p-3 shadow-[3px_3px_0_#121316]">
                  <div className="lg:col-span-5 h-[260px] border-2 border-[#121316] overflow-hidden bg-[#0c0f17]">
                    <CharacterPreview3D
                      appearance={appearance}
                      equippedWeapon={previewWeapon}
                      customKatanaSpec={
                        previewWeapon === 'katana_nichirin_slayer'
                          ? buildNichirinCustomSpec(slayerCorpsState.nichirinBladeColorHex)
                          : undefined
                      }
                      equippedLantern={equippedLantern}
                      defaultCameraMode={previewWeapon.startsWith('katana') ? 'weapon' : 'full'}
                      lightweightMode={Boolean(
                        settings.simplifiedLighting ||
                          settings.lowTextureQuality ||
                          settings.antialiasEnabled === false
                      )}
                    />
                  </div>
                  <div className="lg:col-span-7 flex flex-col justify-between gap-2">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-black uppercase tracking-wider text-[#8B1E24]">
                          {previewSpec ? 'Inspeção Procedural da Lâmina' : 'Postura do Caçador'}
                        </span>
                        {previewWeapon !== 'none' && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 border border-[#121316] bg-[#F5EFE2]">
                            {equippedWeapon === previewWeapon ? 'Equipada' : 'Pré-visualização'}
                          </span>
                        )}
                      </div>
                      <h3 className="font-display text-sm font-black text-[#121316] mt-0.5">
                        {previewWeaponInfo?.name || 'Sem Katana Equipada (Punhos)'}
                      </h3>
                      {previewSpec ? (
                        <>
                          <div className="mt-2 bg-[#121316] border-2 border-[#121316] p-2">
                            <ProceduralKatanaSvg
                              spec={previewSpec}
                              variant="showcase"
                              className="w-full h-[84px]"
                            />
                          </div>
                          <div className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[10px]">
                            <div className="bg-[#F5EFE2] border border-[#121316] px-2 py-1">
                              <div className="text-[#1B263B]/75 font-bold uppercase text-[9px]">
                                Comprimento
                              </div>
                              <div className="font-mono-tabular font-black text-[#121316]">
                                {previewSpec.bladeLengthCm} cm
                              </div>
                            </div>
                            <div className="bg-[#F5EFE2] border border-[#121316] px-2 py-1">
                              <div className="text-[#1B263B]/75 font-bold uppercase text-[9px]">
                                Padrão Hamon
                              </div>
                              <div className="font-black text-[#8B1E24] truncate">
                                {previewSpec.hamonLabel}
                              </div>
                            </div>
                            <div className="bg-[#F5EFE2] border border-[#121316] px-2 py-1">
                              <div className="text-[#1B263B]/75 font-bold uppercase text-[9px]">
                                Guarda Tsuba
                              </div>
                              <div className="font-black text-[#121316] truncate">
                                {previewSpec.tsubaLabel}
                              </div>
                            </div>
                            <div className="bg-[#F5EFE2] border border-[#121316] px-2 py-1">
                              <div className="text-[#1B263B]/75 font-bold uppercase text-[9px]">
                                Trançado Cabo
                              </div>
                              <div className="flex items-center gap-1.5 font-black text-[#121316]">
                                <span
                                  className="inline-block w-3 h-3 border border-[#121316] shrink-0"
                                  style={{ backgroundColor: previewSpec.hiltWrapColorHex }}
                                />
                                <span className="truncate">{previewSpec.hiltWrapLabel}</span>
                              </div>
                            </div>
                          </div>
                        </>
                      ) : (
                        <p className="mt-2 text-xs text-[#1B263B] leading-relaxed">
                          Compre uma katana na ferraria de qualquer vila (Okutama, Asakusa, Kiri ou
                          Hinokami) para visualizar seu comprimento, curva de lâmina, padrão hamon e
                          cor de trançado do cabo em tempo real.
                        </p>
                      )}
                    </div>

                    {previewWeapon.startsWith('katana') && ownedWeapons.includes(previewWeapon) && (
                      <div className="flex items-center justify-end gap-2 pt-1">
                        <button
                          onClick={() =>
                            handleEquipWeapon(
                              equippedWeapon === previewWeapon ? 'none' : previewWeapon
                            )
                          }
                          className="woodblock-btn px-3 py-1 bg-[#1B263B] hover:bg-[#8B1E24] text-[11px] font-bold text-[#E6DCC8] cursor-pointer"
                        >
                          {equippedWeapon === previewWeapon ? 'Guardar na Bainha' : 'Equipar Katana'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {ownedLantern && (
                    <div className="bg-[#F5EFE2] border-2 border-[#121316] p-3.5 flex flex-col justify-between shadow-[3px_3px_0_#121316]">
                      <div className="flex items-start gap-2.5">
                        <div className="w-11 h-11 bg-[#E6DCC8] border-2 border-[#121316] flex items-center justify-center shrink-0">
                          <TaishoItemIcon type="hunter_lantern" className="w-8 h-8" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2 text-[10px] font-bold text-[#8B1E24] mb-0.5">
                            <span className="uppercase">acessório</span>
                            <span className="font-mono-tabular text-[#121316]">x1</span>
                          </div>
                          <h3 className="text-xs font-black text-[#121316] truncate">
                            {VILLAGE_LANTERN.name}
                          </h3>
                          <p className="mt-1 text-[11px] text-[#1B263B] leading-snug">
                            {VILLAGE_LANTERN.description}
                          </p>
                        </div>
                      </div>
                      <div className="mt-3 pt-2 border-t border-[#121316]/30 flex items-center justify-between gap-2">
                        <span className="text-[10px] font-extrabold text-[#8B1E24]">
                          {VILLAGE_LANTERN.badgeText}
                        </span>
                        <button
                          onClick={handleToggleLantern}
                          className="woodblock-btn px-2.5 py-1 bg-[#1B263B] hover:bg-[#8B1E24] text-[11px] font-bold text-[#E6DCC8] cursor-pointer"
                        >
                          {equippedLantern ? 'Guardar' : 'Equipar'}
                        </button>
                      </div>
                    </div>
                  )}

                  {inventory
                    .filter(
                      (item) =>
                        item.quantity > 0 &&
                        (!item.weaponId || ownedWeapons.includes(item.weaponId))
                    )
                    .map((item) => {
                      const clothMeta = item.clothingStyle
                        ? VILLAGER_CLOTHING_STYLES.find((c) => c.id === item.clothingStyle)
                        : undefined;
                      const isHaoriItem =
                        item.garmentSlot === 'haori' || Boolean(item.storeHaoriId);
                      const baseOutfitCount = inventory.filter(
                        (it) =>
                          it.quantity > 0 &&
                          it.category === 'traje' &&
                          it.garmentSlot !== 'haori' &&
                          !it.storeHaoriId
                      ).length;
                      const canDeleteItem =
                        item.category !== 'traje' || isHaoriItem || baseOutfitCount > 1;
                      const isConfirmingDelete = confirmDeleteItemId === item.id;
                      const isEquippedConsumable =
                        item.category === 'consumivel' && equippedConsumableId === item.id;
                      const isEquippedGarment = isHaoriItem
                        ? Boolean(item.storeHaoriId && appearance.storeHaoriId === item.storeHaoriId)
                        : item.storeOutfitId
                        ? appearance.storeOutfitId === item.storeOutfitId
                        : !appearance.storeOutfitId &&
                          Boolean(item.clothingStyle && appearance.clothingStyle === item.clothingStyle);
                      const iconType = item.weaponId
                        ? item.weaponId
                        : item.category === 'traje'
                        ? 'villager_outfit'
                        : item.id === ONI_HORN_ITEM_ID
                        ? 'oni_horn'
                        : item.id === 'rice_onigiri'
                        ? 'rice_onigiri'
                        : item.id === 'wisteria_tonic'
                        ? 'wisteria_tonic'
                        : 'wisteria_talisman';
                      const katanaSpec = item.weaponId?.startsWith('katana')
                        ? getKatanaProceduralSpec(item.weaponId)
                        : null;
                      const isSelectedPreview = item.weaponId && previewWeapon === item.weaponId;
                      return (
                        <div
                          key={item.id}
                          onClick={() => {
                            if (item.weaponId?.startsWith('katana')) {
                              setInspectedInventoryWeapon(item.weaponId);
                            }
                          }}
                          className={`bg-[#F5EFE2] border-2 p-3.5 flex flex-col justify-between shadow-[3px_3px_0_#121316] transition-colors ${
                            isSelectedPreview
                              ? 'border-[#8B1E24] ring-1 ring-[#8B1E24]'
                              : 'border-[#121316]'
                          } ${katanaSpec ? 'cursor-pointer hover:bg-[#FAF5E8]' : ''}`}
                        >
                          <div>
                            <div className="flex items-start gap-2.5">
                              <div className="w-11 h-11 bg-[#E6DCC8] border-2 border-[#121316] flex items-center justify-center shrink-0">
                                <TaishoItemIcon
                                  type={iconType}
                                  className="w-8 h-8"
                                  primaryColor={item.clothingPrimaryHex || clothMeta?.primaryHex}
                                  secondaryColor={item.clothingSecondaryHex || clothMeta?.obiHex}
                                />
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between gap-2 text-[10px] font-bold text-[#8B1E24] mb-0.5">
                                  <span className="uppercase">
                                    {isHaoriItem ? 'haori' : item.category}
                                    {item.itemRank ? ` · Rank ${item.itemRank}` : ''}
                                  </span>
                                  <span className="font-mono-tabular text-[#121316]">
                                    x{item.quantity}
                                  </span>
                                </div>
                                <h3 className="text-xs font-black text-[#121316] truncate">
                                  {item.name}
                                </h3>
                                <p className="mt-1 text-[11px] text-[#1B263B] leading-snug">
                                  {item.description}
                                </p>
                              </div>
                            </div>

                            {katanaSpec && (
                              <div className="mt-2.5 space-y-1.5">
                                <div className="bg-[#121316] border border-[#121316] px-1.5 py-1">
                                  <ProceduralKatanaSvg
                                    spec={katanaSpec}
                                    variant="showcase"
                                    className="w-full h-[52px]"
                                  />
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold text-[#1B263B]">
                                  <span className="px-1.5 py-0.5 bg-[#E6DCC8] border border-[#121316]/40 font-mono-tabular">
                                    {katanaSpec.bladeLengthCm} cm
                                  </span>
                                  <span className="px-1.5 py-0.5 bg-[#E6DCC8] border border-[#121316]/40">
                                    {katanaSpec.hamonLabel}
                                  </span>
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#E6DCC8] border border-[#121316]/40">
                                    <span
                                      className="inline-block w-2.5 h-2.5 border border-[#121316]"
                                      style={{ backgroundColor: katanaSpec.hiltWrapColorHex }}
                                    />
                                    {katanaSpec.hiltWrapLabel}
                                  </span>
                                </div>
                              </div>
                            )}
                          </div>

                          <div className="mt-3 pt-2 border-t border-[#121316]/30 flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[10px] font-extrabold text-[#8B1E24]">
                              {item.statEffect}
                            </span>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {item.weaponId ? (
                                (() => {
                                  const isThisItemEquipped = item.itemRank
                                    ? equippedWeapon === item.weaponId && Boolean(item.equipped)
                                    : equippedWeapon === item.weaponId;
                                  return (
                                    <>
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setInspectedInventoryWeapon(item.weaponId!);
                                        }}
                                        className="woodblock-btn px-2 py-1 bg-[#E6DCC8] hover:bg-[#D5C7AC] text-[10px] font-black text-[#121316] cursor-pointer"
                                      >
                                        3D
                                      </button>
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setInspectedInventoryWeapon(item.weaponId!);
                                          handleEquipWeapon(
                                            isThisItemEquipped ? 'none' : item.weaponId!,
                                            item.id
                                          );
                                        }}
                                        className="woodblock-btn px-2.5 py-1 bg-[#1B263B] hover:bg-[#8B1E24] text-[11px] font-bold text-[#E6DCC8] cursor-pointer"
                                      >
                                        {isThisItemEquipped ? 'Guardar' : 'Equipar'}
                                      </button>
                                    </>
                                  );
                                })()
                              ) : item.category === 'traje' ? (
                                isHaoriItem && item.storeHaoriId ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleToggleStoreHaori(item.id, item.storeHaoriId!)
                                    }
                                    className={`woodblock-btn px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                                      isEquippedGarment
                                        ? 'bg-[#8B1E24] text-[#E6DCC8]'
                                        : 'bg-[#1B263B] hover:bg-[#8B1E24] text-[#E6DCC8]'
                                    }`}
                                  >
                                    {isEquippedGarment ? 'Retirar Haori' : 'Vestir Haori'}
                                  </button>
                                ) : isEquippedGarment ? (
                                  <span className="px-2 py-0.5 bg-[#1B263B] text-[10px] font-extrabold text-[#C5A059] border border-[#121316]">
                                    Vestido
                                  </span>
                                ) : item.clothingStyle || item.storeOutfitId ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleEquipOutfit(
                                        item.id,
                                        item.clothingStyle,
                                        item.storeOutfitId
                                      )
                                    }
                                    className="woodblock-btn px-2.5 py-1 bg-[#1B263B] hover:bg-[#8B1E24] text-[11px] font-bold text-[#E6DCC8] cursor-pointer"
                                  >
                                    Vestir
                                  </button>
                                ) : null
                              ) : item.category === 'material' ? (
                                <span className="px-2 py-0.5 bg-[#1B263B] text-[10px] font-extrabold uppercase text-[#C5A059] border border-[#121316]">
                                  Material
                                </span>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleEquipConsumable(item.id);
                                    }}
                                    className={`woodblock-btn px-2 py-1 text-[10px] font-extrabold cursor-pointer ${
                                      isEquippedConsumable
                                        ? 'bg-[#2D6A4F] text-[#E6DCC8]'
                                        : 'bg-[#1B263B] hover:bg-[#2D6A4F] text-[#E6DCC8]'
                                    }`}
                                  >
                                    {isEquippedConsumable ? 'No Atalho' : 'Equipar Atalho'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleUseInventoryItem(item.id);
                                    }}
                                    className="woodblock-btn px-2.5 py-1 bg-[#8B1E24] text-[11px] font-bold text-[#E6DCC8] cursor-pointer"
                                  >
                                    Usar
                                  </button>
                                </>
                              )}

                              {canDeleteItem && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (isConfirmingDelete) {
                                      handleDeleteInventoryItem(item.id);
                                    } else {
                                      setConfirmDeleteItemId(item.id);
                                    }
                                  }}
                                  onMouseLeave={() => {
                                    if (isConfirmingDelete) setConfirmDeleteItemId(null);
                                  }}
                                  className={`woodblock-btn px-2 py-1 text-[10px] font-extrabold cursor-pointer ${
                                    isConfirmingDelete
                                      ? 'bg-[#8B1E24] text-[#FDE047]'
                                      : 'bg-[#E6DCC8] hover:bg-[#8B1E24] text-[#8B1E24] hover:text-[#E6DCC8]'
                                  }`}
                                >
                                  {isConfirmingDelete ? 'Confirmar?' : 'Descartar'}
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            );
          })()}

          {/* TAB 4: ESTATÍSTICAS */}
          {activeTab === 'estatisticas' && (
            <div className="washi-surface woodblock-panel-gold p-4 space-y-3 text-[#121316]">
              <div className="border-b-2 border-[#121316] pb-2 flex items-center justify-between">
                <div>
                  <h2 className="font-display text-sm font-black text-[#121316]">
                    Pergaminho de Estatísticas e Combate
                  </h2>
                  <p className="text-[11px] text-[#1B263B]">
                    Registro oficial de golpes, treinos no dojo, distância e Onis abatidos.
                  </p>
                </div>
                <span className="hanko-seal px-2 py-0.5 text-[10px] font-black">記録</span>
              </div>

              <GeralPowerCard summary={geralSummary} compact />

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {[
                  { label: 'Socos Desarmados', value: statistics.unarmedPunches || 0, unit: 'socos' },
                  { label: 'Cortes de Katana', value: statistics.katanaSwings, unit: 'cortes' },
                  { label: 'Treinos no Boneco', value: statistics.dummyHits, unit: 'golpes' },
                  { label: 'Onis Derrotados', value: statistics.onisDefeated, unit: 'Onis' },
                  { label: 'Dano Total Causado', value: statistics.damageDealt, unit: 'PV' },
                  { label: 'Dano Suportado', value: statistics.damageTaken, unit: 'PV' },
                  {
                    label: 'Distância Percorrida',
                    value: statistics.distanceRunMeters,
                    unit: 'metros',
                  },
                  { label: 'Saltos Realizados', value: statistics.jumpsPerformed, unit: 'pulos' },
                  {
                    label: 'Exercícios Físicos',
                    value: statistics.exercisesCompleted,
                    unit: 'repetições',
                  },
                  { label: 'Vida Regenerada', value: statistics.hpRegenerated, unit: 'PV' },
                  { label: 'Noites Sobrevividas', value: statistics.nightsSurvived, unit: 'noites' },
                  {
                    label: 'Tempo na Vila/Mundo',
                    value: `${Math.floor(statistics.playTimeSeconds / 60)}m ${
                      statistics.playTimeSeconds % 60
                    }s`,
                    unit: 'tempo real',
                  },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="bg-[#F5EFE2] border-2 border-[#121316] p-3 shadow-[2px_2px_0_#121316]"
                  >
                    <div className="text-[11px] font-bold text-[#1B263B]">{stat.label}</div>
                    <div className="mt-1 text-lg font-black text-[#8B1E24] font-mono-tabular">
                      {stat.value}
                    </div>
                    <div className="text-[10px] font-bold text-[#121316]/70">{stat.unit}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 5: CONFIGURAÇÕES & HUD MOBILE */}
          {activeTab === 'configuracoes' && (
            <div className="space-y-4">
              {/* Save Vault & Multi-Character Quick Panel */}
              <div className="washi-surface woodblock-panel-gold p-4 text-[#121316] flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[10px] font-black uppercase tracking-wider text-[#2D6A4F] flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Cofre Multi-Cache Anti-Perda ({vaultState.characters.length}/{MAX_CHARACTER_SLOTS}{' '}
                    Personagens)
                  </div>
                  <h2 className="font-display text-sm font-black text-[#121316]">
                    Saves, Backups & Múltiplos Personagens
                  </h2>
                  <p className="text-[11px] text-[#1B263B]">
                    Crie até {MAX_CHARACTER_SLOTS} personagens separados, restaure pontos de backup
                    ou exporte/importe arquivos e códigos de recuperação.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setVaultModalTab('characters');
                      setIsVaultModalOpen(true);
                    }}
                    className="woodblock-btn px-3 py-1.5 bg-[#8B1E24] hover:bg-[#a6262d] text-[#E6DCC8] text-xs font-extrabold cursor-pointer"
                  >
                    Gerenciar Personagens
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setVaultModalTab('backups');
                      setIsVaultModalOpen(true);
                    }}
                    className="woodblock-btn px-3 py-1.5 bg-[#1B263B] hover:bg-[#24324D] text-[#E6DCC8] text-xs font-extrabold cursor-pointer"
                  >
                    Cache & Backups
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setVaultModalTab('transfer');
                      setIsVaultModalOpen(true);
                    }}
                    className="woodblock-btn px-3 py-1.5 bg-[#C5A059] hover:bg-[#d8b46b] text-[#121316] text-xs font-black cursor-pointer"
                  >
                    Exportar / Importar
                  </button>
                </div>
              </div>

              <GraphicsSettingsPanel settings={settings} onUpdateSettings={setSettings} />

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="washi-surface woodblock-panel-gold p-4 space-y-3 text-[#121316]">
                  <div className="flex items-center justify-between gap-3 pb-3 border-b-2 border-[#121316]/30">
                    <div>
                      <div className="text-xs font-extrabold text-[#121316]">
                        Ativar HUD Mobile no Jogo
                      </div>
                      <div className="text-[11px] text-[#1B263B]">
                        Habilita Analógico Virtual e botões de toque customizáveis.
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setSettings((s) => ({ ...s, mobileHudEnabled: !s.mobileHudEnabled }))
                      }
                      className={`woodblock-btn px-3 py-1.5 text-xs font-extrabold cursor-pointer ${
                        settings.mobileHudEnabled
                          ? 'bg-[#8B1E24] text-[#E6DCC8]'
                          : 'bg-[#1B263B] text-[#E6DCC8]'
                      }`}
                    >
                      {settings.mobileHudEnabled ? 'Ativo' : 'Desativado'}
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-extrabold text-[#121316]">
                        Recalibração Automática de Tela
                      </div>
                      <div className="text-[11px] text-[#1B263B]">
                        Ajusta proporções da interface Taishō automaticamente.
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleAutoCalibrateScreen}
                      className="woodblock-btn px-3 py-1.5 bg-[#8B1E24] text-[#E6DCC8] text-xs font-extrabold cursor-pointer shrink-0"
                    >
                      Recalibrar Agora
                    </button>
                  </div>
                </div>

                <div className="washi-surface woodblock-panel-gold p-4 space-y-3 text-[#121316]">
                  <div>
                    <div className="flex justify-between text-xs font-extrabold text-[#121316] mb-1">
                      <span>Tamanho do HUD em Jogo</span>
                      <span className="text-[#8B1E24]">{Math.round(settings.hudScale * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.35}
                      max={1.35}
                      step={0.05}
                      value={settings.hudScale}
                      onChange={(e) =>
                        setSettings((s) => ({ ...s, hudScale: Number(e.target.value) }))
                      }
                      className="w-full accent-[#8B1E24] cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-extrabold text-[#121316] mb-1">
                      <span>Tamanho Compacto dos Menus / Tabelas</span>
                      <span className="text-[#8B1E24]">
                        {Math.round(settings.menuScale * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.4}
                      max={1.2}
                      step={0.05}
                      value={settings.menuScale}
                      onChange={(e) =>
                        setSettings((s) => ({ ...s, menuScale: Number(e.target.value) }))
                      }
                      className="w-full accent-[#8B1E24] cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              <motion.div
                initial={HUB_SECONDARY_PANEL_INITIAL}
                animate={HUB_SECONDARY_PANEL_ANIMATE}
                className="will-change-[transform,opacity]"
              >
                <MobileHudEditor
                  layout={settings.mobileHudLayout || DEFAULT_MOBILE_HUD_LAYOUT}
                  globalHudScale={settings.hudScale || 0.92}
                  lastSavedAt={lastHudSavedAt}
                  onChangeLayout={(nextLayout, markCustom = true) =>
                    setSettings((prev) => ({
                      ...prev,
                      mobileHudLayout: nextLayout,
                      hasCustomMobileHudLayout: markCustom,
                    }))
                  }
                  onChangeHudScale={(nextScale) =>
                    setSettings((prev) => ({
                      ...prev,
                      hudScale: nextScale,
                      hasCustomMobileHudLayout: true,
                    }))
                  }
                  onSaveNow={handleSaveMobileHudNow}
                  onAutoCalibrate={handleAutoCalibrateScreen}
                  onOpenWindowModal={() => setIsHudEditorModalOpen(true)}
                />
              </motion.div>
            </div>
          )}

          {/* TAB 5: RESPIRAÇÃO (SEMPRE ACESSÍVEL PARA TREINO PRÉ-ESTILO E ESTILO DESPERTO) */}
          {activeTab === 'respiracao' && (() => {
            const bAttr = attributes.breathing;
            const bMetrics = computeBreathingStats(bAttr.level, attributes.regeneration.level);
            const bExpPct = Math.min(
              100,
              Math.round((bAttr.currentExp / Math.max(1, bAttr.nextLevelExp)) * 100)
            );
            return (
              <div className="washi-surface woodblock-panel-gold p-4 space-y-3 text-[#121316]">
                <div className="border-b-2 border-[#121316] pb-2 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#8B1E24]">
                      {learnedBreathingStyle !== null
                        ? 'Estilo de Respiração Desperto'
                        : 'Treino de Respiração Base (Pré-Estilo)'}
                    </div>
                    <h2 className="font-display text-base font-black text-[#121316]">
                      {learnedBreathingStyle !== null
                        ? `Respiração: ${learnedBreathingStyle} · Nv. ${bAttr.level}`
                        : `Concentração Pulmonar · Nv. ${bAttr.level}`}
                    </h2>
                  </div>
                  <span className="hanko-seal px-2 py-0.5 text-[10px] font-black">呼吸</span>
                </div>

                {/* Breathing Level Progress & Metrics */}
                <div className="bg-[#F5EFE2] border-2 border-[#121316] p-3.5 shadow-[3px_3px_0_#121316] space-y-3">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-extrabold">
                      <span className="text-[#121316]">
                        Nível de Respiração: <strong className="text-[#8B1E24]">Nv. {bAttr.level}</strong>
                      </span>
                      <span className="font-mono-tabular text-[#1B263B]">
                        {bAttr.currentExp} / {bAttr.nextLevelExp} EXP ({bExpPct}%)
                      </span>
                    </div>
                    <div className="w-full h-3 bg-[#121316] border border-[#121316]">
                      <div
                        className="h-full bg-[#C5A059] origin-left"
                        style={{ transform: `scaleX(${bExpPct / 100})` }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <div className="bg-[#E6DCC8] border-2 border-[#121316] p-2">
                      <div className="text-[9px] font-extrabold uppercase text-[#1B263B]">
                        Cap. Pulmonar
                      </div>
                      <div className="font-mono-tabular text-sm font-black text-[#121316]">
                        {bMetrics.lungCapacity}
                      </div>
                    </div>
                    <div className="bg-[#E6DCC8] border-2 border-[#121316] p-2">
                      <div className="text-[9px] font-extrabold uppercase text-[#1B263B]">
                        Inspiração
                      </div>
                      <div className="font-mono-tabular text-sm font-black text-[#2D6A4F]">
                        +{bMetrics.fillPerSec}%/s
                      </div>
                    </div>
                    <div className="bg-[#E6DCC8] border-2 border-[#121316] p-2">
                      <div className="text-[9px] font-extrabold uppercase text-[#1B263B]">
                        Retenção Máx.
                      </div>
                      <div className="font-mono-tabular text-sm font-black text-[#121316]">
                        {bMetrics.holdDurationSec}s
                      </div>
                    </div>
                    <div className="bg-[#E6DCC8] border-2 border-[#121316] p-2">
                      <div className="text-[9px] font-extrabold uppercase text-[#1B263B]">
                        Bônus de Combate
                      </div>
                      <div className="font-mono-tabular text-sm font-black text-[#8B1E24]">
                        +{bMetrics.combatBonusPct}% Dano · +{bMetrics.speedBonusPct}% Vel.
                      </div>
                    </div>
                  </div>

                  {learnedBreathingStyles.length > 0 && (
                    <div className="bg-[#E6DCC8] border-2 border-[#121316] p-2.5 space-y-1.5">
                      <div className="text-[10px] font-black uppercase tracking-wider text-[#1B263B]">
                        Respirações Dominadas ({learnedBreathingStyles.length}) — Alterne Livremente
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {learnedBreathingStyles.map((styleName) => {
                          const isEquipped = learnedBreathingStyle === styleName;
                          const isFlame = styleName === FLAME_BREATHING_NAME;
                          const isWater = styleName === WATER_BREATHING_NAME;
                          return (
                            <button
                              key={styleName}
                              type="button"
                              onClick={() => handleSwitchBreathingStyle(styleName)}
                              className={`woodblock-btn px-3 py-1.5 text-xs font-black cursor-pointer ${
                                isEquipped
                                  ? isFlame
                                    ? 'bg-[#ea580c] text-[#FEF9C3]'
                                    : isWater
                                    ? 'bg-[#0369a1] text-[#E0F2FE]'
                                    : 'bg-[#0284c7] text-[#FEF9C3]'
                                  : 'bg-[#F5EFE2] text-[#121316]'
                              }`}
                            >
                              {isFlame ? '🔥' : isWater ? '🌊' : '⚡'} {styleName}{' '}
                              {isEquipped ? '(Ativa)' : '· Equipar'}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <p className="text-xs text-[#1B263B] leading-relaxed">
                    {learnedBreathingStyle === FLAME_BREATHING_NAME ? (
                      <>
                        Você está empunhando a <strong>Respiração das Chamas</strong>! No PC use as
                        teclas <strong>1 a 9</strong> (a 9ª Forma <strong>Rengoku</strong> é sua
                        Ultimate cinematográfica invulnerável); no celular,{' '}
                        <strong>segure o botão de Ataque</strong> e deslize na roleta central.
                      </>
                    ) : learnedBreathingStyle === WATER_BREATHING_NAME ? (
                      <>
                        Você está empunhando a <strong>Respiração da Água</strong>! No PC use as
                        teclas <strong>1 a 9 e 0</strong> (a 10ª Forma <strong>Seisei Ruten</strong>{' '}
                        é sua Ultimate cinematográfica invulnerável); no celular,{' '}
                        <strong>segure o botão de Ataque</strong> e deslize na roleta central.
                      </>
                    ) : learnedBreathingStyle === THUNDER_BREATHING_NAME ? (
                      <>
                        Você dominou a <strong>Respiração do Trovão</strong>! No PC use as teclas{' '}
                        <strong>1 a 9 e 0</strong> (a 10ª Forma <strong>Raikō Tenrai</strong> é sua
                        Ultimate cinematográfica invulnerável); no celular,{' '}
                        <strong>segure o botão de Ataque</strong> e deslize na roleta central.
                      </>
                    ) : (
                      <>
                        Siga a trilha a <strong>noroeste da Vila 1 (~800m)</strong> até o{' '}
                        <strong>Monte Raikō</strong> (Trovão), a <strong>oeste (1,5 km)</strong>{' '}
                        até a <strong>Mansão das Chamas</strong>, ou ao{' '}
                        <strong>sul da Vila 1 (1,5 km)</strong> até a{' '}
                        <strong>Casa do Mestre da Água</strong>! Quanto mais respirações você já
                        dominar, maior será o custo para iniciar a próxima.
                      </>
                    )}
                  </p>

                  {learnedBreathingStyle === THUNDER_BREATHING_NAME && (
                    <div className="pt-2 border-t border-[#121316]/25 space-y-1.5">
                      <div className="text-[10px] font-black uppercase tracking-wider text-[#1B263B]">
                        Grimório das 10 Formas da Respiração do Trovão
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {THUNDER_BREATHING_FORMS.map((form) => {
                          const unlocked = isThunderFormUnlocked(form, attributes);
                          return (
                            <div
                              key={form.index}
                              className={`p-2 border-2 text-[11px] flex items-center justify-between gap-2 ${
                                unlocked
                                  ? 'bg-[#FEF9C3] border-[#121316] text-[#121316]'
                                  : 'bg-[#E6DCC8]/70 border-[#121316]/40 text-[#1B263B]/75'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="font-black truncate">
                                  [{form.pcKey}] {form.index}ª Forma · {form.shortName}
                                </div>
                                <div className="text-[10px] font-bold truncate">
                                  {unlocked
                                    ? `Fôlego ${form.breathCost} · Recarga ${form.cooldownSec}s`
                                    : formatThunderFormRequirements(form, attributes)}
                                </div>
                              </div>
                              <span
                                className={`px-1.5 py-0.5 text-[9px] font-black uppercase border ${
                                  unlocked
                                    ? 'bg-[#0EA5E9] text-white border-[#121316]'
                                    : 'bg-[#121316]/15 text-[#121316] border-[#121316]/30'
                                }`}
                              >
                                {unlocked ? (form.isUltimate ? 'Ultimate' : 'Ativa') : 'Trancada'}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {learnedBreathingStyle === FLAME_BREATHING_NAME && (
                    <div className="pt-2 border-t border-[#121316]/25 space-y-1.5">
                      <div className="text-[10px] font-black uppercase tracking-wider text-[#8B1E24]">
                        Grimório das 9 Formas da Respiração das Chamas
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {FLAME_BREATHING_FORMS.map((form) => {
                          const unlocked = isFlameFormUnlocked(form, attributes);
                          return (
                            <div
                              key={form.index}
                              className={`p-2 border-2 text-[11px] flex items-center justify-between gap-2 ${
                                unlocked
                                  ? form.isUltimate
                                    ? 'bg-[#FEE2E2] border-[#b91c1c] text-[#121316]'
                                    : 'bg-[#FFEDD5] border-[#121316] text-[#121316]'
                                  : 'bg-[#E6DCC8]/70 border-[#121316]/40 text-[#1B263B]/75'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="font-black truncate">
                                  [{form.pcKey}] {form.index}ª Forma · {form.shortName}
                                </div>
                                <div className="text-[10px] font-bold truncate">
                                  {unlocked
                                    ? `Fôlego ${form.breathCost} · Recarga ${form.cooldownSec}s`
                                    : formatFlameFormRequirements(form, attributes)}
                                </div>
                              </div>
                              <span
                                className={`px-1.5 py-0.5 text-[9px] font-black uppercase border ${
                                  unlocked
                                    ? 'bg-[#ea580c] text-white border-[#121316]'
                                    : 'bg-[#121316]/15 text-[#121316] border-[#121316]/30'
                                }`}
                              >
                                {unlocked ? (form.isUltimate ? 'Ultimate' : 'Ativa') : 'Trancada'}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {learnedBreathingStyle === WATER_BREATHING_NAME && (
                    <div className="pt-2 border-t border-[#121316]/25 space-y-1.5">
                      <div className="text-[10px] font-black uppercase tracking-wider text-[#0369a1]">
                        Grimório das 10 Formas da Respiração da Água
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {WATER_BREATHING_FORMS.map((form) => {
                          const unlocked = isWaterFormUnlocked(form, attributes);
                          return (
                            <div
                              key={form.index}
                              className={`p-2 border-2 text-[11px] flex items-center justify-between gap-2 ${
                                unlocked
                                  ? form.isUltimate
                                    ? 'bg-[#BAE6FD] border-[#0284c7] text-[#121316]'
                                    : 'bg-[#E0F2FE] border-[#121316] text-[#121316]'
                                  : 'bg-[#E6DCC8]/70 border-[#121316]/40 text-[#1B263B]/75'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="font-black truncate">
                                  [{form.pcKey}] {form.index}ª Forma · {form.shortName}
                                </div>
                                <div className="text-[10px] font-bold truncate">
                                  {unlocked
                                    ? `Fôlego ${form.breathCost} · Recarga ${form.cooldownSec}s`
                                    : formatWaterFormRequirements(form, attributes)}
                                </div>
                              </div>
                              <span
                                className={`px-1.5 py-0.5 text-[9px] font-black uppercase border ${
                                  unlocked
                                    ? 'bg-[#0284c7] text-white border-[#121316]'
                                    : 'bg-[#121316]/15 text-[#121316] border-[#121316]/30'
                                }`}
                              >
                                {unlocked ? (form.isUltimate ? 'Ultimate' : 'Ativa') : 'Trancada'}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#121316]/25 text-[11px] font-bold">
                    <span className="text-[#8B1E24]">
                      Respiração Nv. {bAttr.level} · Regeneração Nv. {attributes.regeneration.level} ·
                      Estamina Nv. {attributes.stamina.level}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handlePlayOffline}
                        className="woodblock-btn px-3 py-1 bg-[#8B1E24] hover:bg-[#a6262d] text-[#E6DCC8] text-xs font-extrabold cursor-pointer"
                      >
                        Jogue Offline
                      </button>
                      <button
                        type="button"
                        onClick={handlePlayOnline}
                        className="woodblock-btn px-3 py-1 bg-[#1B3A4B] hover:bg-[#234d63] text-[#E6DCC8] outline outline-1 outline-[#C5A059]/70 -outline-offset-2 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Globe className="w-3.5 h-3.5 text-[#C5A059]" />
                        <span>Jogue Online</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* TAB 6: GUIA INFORMATIVO DO CAÇADOR */}
          {activeTab === 'guia' && (
            <GameGuideView
              isMobileMode={settings.mobileHudEnabled}
              hasCompletedTutorial={hasCompletedTutorial}
              onRestartTutorial={() => {
                setHasCompletedTutorial(false);
                setRecoveryNotice(
                  'Tutorial Interativo ativado! Clique em Jogue Offline ou Jogue Online para iniciá-lo no mundo.'
                );
              }}
            />
          )}
              </motion.div>
            </AnimatePresence>
          </div>
        </MotionConfig>
      </main>

      {onlineEntryModal && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-[#0d1018]/88 px-4">
          <div className="w-full max-w-md bg-[#151924] woodblock-panel-gold p-5 text-[#E6DCC8] space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 hanko-seal flex items-center justify-center font-display text-sm font-black shrink-0">
                {onlineEntryModal.status === 'checking'
                  ? '連'
                  : onlineEntryModal.status === 'version_mismatch'
                  ? '版'
                  : '満'}
              </div>
              <div className="min-w-0">
                <p className="text-[11px] text-[#C5A059] font-bold truncate">
                  {onlineEntryModal.serverName} · v{onlineEntryModal.latestVersion}
                </p>
                <h3 className="font-display text-base font-extrabold text-[#E6DCC8]">
                  {onlineEntryModal.status === 'checking'
                    ? 'Conectando ao Servidor Único'
                    : onlineEntryModal.status === 'version_mismatch'
                    ? 'Versão Desatualizada'
                    : onlineEntryModal.status === 'server_full'
                    ? 'Servidor Único Lotado'
                    : 'Servidor Indisponível'}
                </h3>
              </div>
            </div>

            <p className="text-xs leading-relaxed text-[#E6DCC8]/85">
              {onlineEntryModal.message}
            </p>

            {onlineEntryModal.status === 'checking' ? (
              <div className="flex items-center justify-between pt-2 border-t border-[#C5A059]/25 text-[11px] text-[#C5A059]">
                <span>Validando versão v{GAME_VERSION} e capacidade...</span>
                <button
                  type="button"
                  onClick={cancelOnlineEntryCheck}
                  className="px-2.5 py-1 bg-[#1B263B] hover:bg-[#263550] text-[#E6DCC8] font-bold cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#C5A059]/25">
                <button
                  type="button"
                  onClick={cancelOnlineEntryCheck}
                  className="woodblock-btn px-3 py-1.5 bg-[#1B263B] hover:bg-[#263550] text-[#E6DCC8] text-xs font-bold cursor-pointer"
                >
                  Fechar
                </button>
                <button
                  type="button"
                  onClick={handlePlayOffline}
                  className="woodblock-btn px-3 py-1.5 bg-[#2a3142] hover:bg-[#384158] text-[#E6DCC8] text-xs font-bold cursor-pointer"
                >
                  Jogue Offline
                </button>
                {onlineEntryModal.status === 'version_mismatch' ? (
                  <button
                    type="button"
                    onClick={() => window.location.reload()}
                    className="woodblock-btn px-3.5 py-1.5 bg-[#8B1E24] hover:bg-[#a6262d] text-[#E6DCC8] outline outline-1 outline-[#C5A059] -outline-offset-2 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Atualizar Jogo</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handlePlayOnline}
                    className="woodblock-btn px-3.5 py-1.5 bg-[#1B3A4B] hover:bg-[#234d63] text-[#E6DCC8] outline outline-1 outline-[#C5A059] -outline-offset-2 text-xs font-extrabold cursor-pointer"
                  >
                    Tentar Novamente
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <CharacterVaultModal
        isOpen={isVaultModalOpen}
        initialTab={vaultModalTab}
        vault={vaultState}
        activeCharacterId={activeCharacterId}
        cacheHealth={cacheHealth}
        onClose={() => setIsVaultModalOpen(false)}
        onSelectCharacter={handleSelectCharacter}
        onStartCreateNewCharacter={handleStartCreateNewCharacter}
        onDuplicateCharacter={handleDuplicateCharacter}
        onDeleteCharacter={handleDeleteCharacter}
        onRestoreDeletedCharacter={handleRestoreDeletedCharacter}
        onPurgeDeletedCharacter={handlePurgeDeletedCharacter}
        onSaveAllCachesNow={handleSaveAllCachesNow}
        onCreateManualBackup={handleCreateManualBackup}
        onRestoreBackupSnapshot={handleRestoreBackupSnapshot}
        onImportCharacter={handleImportCharacter}
        onImportVault={handleImportVault}
      />
      <HudEditorModal
        isOpen={isHudEditorModalOpen}
        onClose={() => setIsHudEditorModalOpen(false)}
        layout={settings.mobileHudLayout || DEFAULT_MOBILE_HUD_LAYOUT}
        globalHudScale={settings.hudScale || 0.92}
        lastSavedAt={lastHudSavedAt}
        onChangeLayout={(nextLayout, markCustom = true) =>
          setSettings((prev) => ({
            ...prev,
            mobileHudLayout: nextLayout,
            hasCustomMobileHudLayout: markCustom,
          }))
        }
        onChangeHudScale={(nextScale) =>
          setSettings((prev) => ({
            ...prev,
            hudScale: nextScale,
            hasCustomMobileHudLayout: true,
          }))
        }
        onSaveNow={handleSaveMobileHudNow}
        onAutoCalibrate={handleAutoCalibrateScreen}
      />
    </div>
  );
}
