import {
  DEFAULT_MOBILE_HUD_LAYOUT,
  MobileHudElementId,
  MobileHudLayoutMap,
} from '../types/game';

export const MOBILE_HUD_STORAGE_KEY = 'lamina_crepusculo_mobile_hud_v2';
export const MOBILE_HUD_SLOTS_KEY = 'lamina_crepusculo_mobile_hud_slots_v1';

export interface SavedMobileHudPayload {
  version: 2;
  layout: MobileHudLayoutMap;
  hudScale?: number;
  mobileHudEnabled?: boolean;
  isCustomLayout: boolean;
  updatedAt: number;
}

export interface MobileHudPresetSlot {
  slot: 1 | 2 | 3;
  name: string;
  layout: MobileHudLayoutMap;
  hudScale: number;
  updatedAt: number;
}

function clampNum(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  return Math.round(Math.max(min, Math.min(max, n)) * 100) / 100;
}

/**
 * Merges any partial or legacy saved HUD layout cleanly with DEFAULT_MOBILE_HUD_LAYOUT.
 * Never discards user positions when new buttons are introduced in future updates.
 */
export function sanitizeMobileHudLayout(raw: unknown): MobileHudLayoutMap {
  const rawObj =
    raw && typeof raw === 'object'
      ? (raw as Partial<Record<MobileHudElementId, Partial<MobileHudLayoutMap[MobileHudElementId]>>>)
      : {};

  const result = {} as MobileHudLayoutMap;
  (Object.keys(DEFAULT_MOBILE_HUD_LAYOUT) as MobileHudElementId[]).forEach((id) => {
    const def = DEFAULT_MOBILE_HUD_LAYOUT[id];
    const saved = rawObj[id];
    if (saved && typeof saved === 'object') {
      result[id] = {
        id,
        label: def.label,
        shortLabel: def.shortLabel,
        xPercent: clampNum(saved.xPercent, 5, 95, def.xPercent),
        yPercent: clampNum(saved.yPercent, 6, 94, def.yPercent),
        scale: clampNum(saved.scale, 0.35, 1.5, def.scale),
      };
    } else {
      result[id] = { ...def };
    }
  });
  return result;
}

export function loadSavedMobileHudConfig(): SavedMobileHudPayload | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(MOBILE_HUD_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedMobileHudPayload>;
    if (!parsed || !parsed.layout) return null;
    return {
      version: 2,
      layout: sanitizeMobileHudLayout(parsed.layout),
      hudScale:
        typeof parsed.hudScale === 'number' && Number.isFinite(parsed.hudScale)
          ? clampNum(parsed.hudScale, 0.35, 1.35, 0.85)
          : undefined,
      mobileHudEnabled:
        typeof parsed.mobileHudEnabled === 'boolean' ? parsed.mobileHudEnabled : undefined,
      isCustomLayout: Boolean(parsed.isCustomLayout),
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function saveMobileHudConfig(
  layout: MobileHudLayoutMap,
  options?: {
    hudScale?: number;
    mobileHudEnabled?: boolean;
    isCustomLayout?: boolean;
  }
): SavedMobileHudPayload | null {
  if (typeof window === 'undefined') return null;
  const sanitized = sanitizeMobileHudLayout(layout);
  const payload: SavedMobileHudPayload = {
    version: 2,
    layout: sanitized,
    hudScale: options?.hudScale,
    mobileHudEnabled: options?.mobileHudEnabled,
    isCustomLayout: options?.isCustomLayout ?? true,
    updatedAt: Date.now(),
  };
  try {
    localStorage.setItem(MOBILE_HUD_STORAGE_KEY, JSON.stringify(payload));
    return payload;
  } catch {
    return null;
  }
}

export function loadMobileHudSlots(): Partial<Record<1 | 2 | 3, MobileHudPresetSlot>> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(MOBILE_HUD_SLOTS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Partial<MobileHudPresetSlot>>;
    const out: Partial<Record<1 | 2 | 3, MobileHudPresetSlot>> = {};
    ([1, 2, 3] as const).forEach((slot) => {
      const entry = parsed?.[String(slot)];
      if (entry && entry.layout) {
        out[slot] = {
          slot,
          name: typeof entry.name === 'string' && entry.name.trim() ? entry.name.trim() : `Slot ${slot}`,
          layout: sanitizeMobileHudLayout(entry.layout),
          hudScale: clampNum(entry.hudScale, 0.35, 1.35, 0.85),
          updatedAt: typeof entry.updatedAt === 'number' ? entry.updatedAt : Date.now(),
        };
      }
    });
    return out;
  } catch {
    return {};
  }
}

export function saveMobileHudSlot(
  slot: 1 | 2 | 3,
  layout: MobileHudLayoutMap,
  hudScale: number,
  name?: string
): Partial<Record<1 | 2 | 3, MobileHudPresetSlot>> {
  const existing = loadMobileHudSlots();
  const next: Partial<Record<1 | 2 | 3, MobileHudPresetSlot>> = {
    ...existing,
    [slot]: {
      slot,
      name: name?.trim() || existing[slot]?.name || `Perfil ${slot}`,
      layout: sanitizeMobileHudLayout(layout),
      hudScale: clampNum(hudScale, 0.35, 1.35, 0.85),
      updatedAt: Date.now(),
    },
  };
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(MOBILE_HUD_SLOTS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}
