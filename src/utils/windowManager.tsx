import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { Columns2, Layers, Maximize2, Minimize2, X } from 'lucide-react';

export type WindowLayoutMode = 'auto_tile' | 'cascade';

export interface ManagedWindowConfig {
  id: string;
  title: string;
  badge?: string;
  preferredWidth?: number;
  preferredHeight?: number;
  fullscreenWhenAlone?: boolean;
  dismissOnBackdrop?: boolean;
  onClose?: () => void;
}

interface RegisteredWindowEntry {
  id: string;
  title: string;
  badge?: string;
  preferredWidth?: number;
  preferredHeight?: number;
  fullscreenWhenAlone?: boolean;
  dismissOnBackdrop?: boolean;
  onCloseRef: React.MutableRefObject<(() => void) | undefined>;
}

export interface ManagedWindowState {
  zIndex: number;
  isFocused: boolean;
  isMinimized: boolean;
  openCount: number;
  visibleCount: number;
  rankFromTop: number;
  layoutMode: WindowLayoutMode;
  menuScale: number;
  frameStyle: React.CSSProperties;
  focusWindow: () => void;
  toggleMinimize: () => void;
  closeWindow: () => void;
}

interface WindowManagerContextValue {
  registerWindow: (entry: RegisteredWindowEntry) => void;
  updateWindowMeta: (entry: RegisteredWindowEntry) => void;
  unregisterWindow: (id: string) => void;
  focusWindow: (id: string) => void;
  toggleMinimize: (id: string) => void;
  closeWindow: (id: string) => void;
  closeAllWindows: () => void;
  setLayoutMode: React.Dispatch<React.SetStateAction<WindowLayoutMode>>;
  layoutMode: WindowLayoutMode;
  menuScale: number;
  setMenuScale: (scale: number) => void;
  order: string[];
  minimizedIds: Record<string, boolean>;
  getWindowState: (id: string) => ManagedWindowState;
}

const BASE_WINDOW_Z = 100;
const Z_STEP = 10;

const WindowManagerContext = createContext<WindowManagerContextValue | null>(null);

function computeSmartWindowRect(
  entry: RegisteredWindowEntry | undefined,
  rankFromTop: number,
  visibleCount: number,
  totalRegistered: number,
  hasMinimized: boolean,
  layoutMode: WindowLayoutMode,
  viewport: { width: number; height: number },
  menuScale: number
): React.CSSProperties {
  const vw = Math.max(320, viewport.width);
  const vh = Math.max(320, viewport.height);
  const isDesktop = vw >= 900;
  const showDock = totalRegistered >= 2 || hasMinimized;
  const topBarH = showDock ? (isDesktop ? Math.round(46 * menuScale) : Math.round(48 * menuScale)) : isDesktop ? 14 : 10;
  const pad = isDesktop ? 12 : 8;
  const gap = isDesktop ? 12 : 8;

  if (visibleCount <= 1) {
    if (entry?.fullscreenWhenAlone && !hasMinimized) {
      return {
        position: 'fixed',
        top: 0,
        left: 0,
        width: vw,
        height: vh,
      };
    }
    if (entry?.fullscreenWhenAlone && hasMinimized) {
      return {
        position: 'fixed',
        top: topBarH,
        left: pad,
        width: vw - pad * 2,
        height: Math.max(240, vh - topBarH - pad),
      };
    }
    const maxAvailW = vw - pad * 2;
    const maxAvailH = Math.max(200, vh - topBarH - pad);
    const scaledPrefW = Math.round((entry?.preferredWidth ?? 820) * menuScale);
    const scaledPrefH = Math.round((entry?.preferredHeight ?? Math.round(vh * 0.88)) * menuScale);
    const targetW = Math.min(Math.max(180, scaledPrefW), maxAvailW);
    const targetH = Math.min(Math.max(150, scaledPrefH), maxAvailH);
    return {
      position: 'fixed',
      top: Math.round(topBarH + Math.max(0, (maxAvailH - targetH) / 2)),
      left: Math.round((vw - targetW) / 2),
      width: targetW,
      height: targetH,
    };
  }

  if (layoutMode === 'cascade') {
    const maxAvailW = vw - pad * 2;
    const maxAvailH = Math.max(200, vh - topBarH - pad);
    const baseW = Math.min(
      Math.max(180, Math.round((entry?.preferredWidth ?? Math.round(vw * 0.72)) * menuScale)),
      maxAvailW - 32
    );
    const baseH = Math.min(
      Math.max(150, Math.round((entry?.preferredHeight ?? Math.round(vh * 0.78)) * menuScale)),
      maxAvailH - 28
    );
    const step = isDesktop ? 26 : 16;
    const offset = Math.min(4, rankFromTop) * step;
    const left = Math.max(pad, Math.min(vw - baseW - pad, Math.round((vw - baseW) / 2 - offset)));
    const top = Math.max(topBarH, Math.min(vh - baseH - pad, Math.round(topBarH + offset)));
    return {
      position: 'fixed',
      top,
      left,
      width: baseW,
      height: baseH,
    };
  }

  // AUTO-TILE (Smart non-overlapping layout driven by last user interaction)
  const availH = Math.max(240, vh - topBarH - pad);

  if (isDesktop) {
    const rightRatio = visibleCount === 2 ? 0.58 : 0.54;
    const usableW = vw - pad * 2 - gap;
    const rightW = Math.round(usableW * rightRatio);
    const leftW = usableW - rightW;

    // rankFromTop === 0 is always the most recently interacted window -> Spotlight Right Panel
    if (rankFromTop === 0) {
      return {
        position: 'fixed',
        top: topBarH,
        left: pad + leftW + gap,
        width: rightW,
        height: availH,
      };
    }

    // Background windows tile cleanly without overlapping on the Left Column
    const bgCount = Math.max(1, visibleCount - 1);
    const bgIdx = rankFromTop - 1;
    const slotH = Math.max(140, Math.floor((availH - gap * (bgCount - 1)) / bgCount));
    const slotTop = topBarH + bgIdx * (slotH + gap);
    const clampedH =
      bgIdx === bgCount - 1 ? Math.max(140, topBarH + availH - slotTop) : slotH;

    return {
      position: 'fixed',
      top: slotTop,
      left: pad,
      width: leftW,
      height: clampedH,
    };
  }

  // Mobile / Narrow Viewports: Top/Bottom non-overlapping split
  const usableW = vw - pad * 2;
  const primaryRatio = visibleCount === 2 ? 0.6 : 0.56;
  const primaryH = Math.round((availH - gap) * primaryRatio);
  const secondaryH = Math.max(120, availH - gap - primaryH);

  if (rankFromTop === 0) {
    return {
      position: 'fixed',
      top: topBarH + secondaryH + gap,
      left: pad,
      width: usableW,
      height: primaryH,
    };
  }

  const bgCount = Math.max(1, visibleCount - 1);
  const bgIdx = rankFromTop - 1;
  const slotW = Math.max(120, Math.floor((usableW - gap * (bgCount - 1)) / bgCount));
  const slotLeft = pad + bgIdx * (slotW + gap);
  const clampedW = bgIdx === bgCount - 1 ? Math.max(120, pad + usableW - slotLeft) : slotW;

  return {
    position: 'fixed',
    top: topBarH,
    left: slotLeft,
    width: clampedW,
    height: secondaryH,
  };
}

export const WindowManagerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const entriesRef = useRef<Record<string, RegisteredWindowEntry>>({});
  const [order, setOrder] = useState<string[]>([]);
  const orderRef = useRef<string[]>(order);
  orderRef.current = order;

  const [minimizedIds, setMinimizedIds] = useState<Record<string, boolean>>({});
  const [layoutMode, setLayoutMode] = useState<WindowLayoutMode>('auto_tile');
  const [menuScale, setMenuScaleState] = useState<number>(1);
  const [metaVersion, setMetaVersion] = useState<number>(0);
  const [viewport, setViewport] = useState<{ width: number; height: number }>(() =>
    typeof window !== 'undefined'
      ? { width: window.innerWidth, height: window.innerHeight }
      : { width: 1280, height: 720 }
  );

  const setMenuScale = useCallback((scale: number) => {
    const clamped = Math.round(Math.max(0.4, Math.min(1.2, scale)) * 100) / 100;
    setMenuScaleState((prev) => (Math.abs(prev - clamped) < 0.001 ? prev : clamped));
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let rafId = 0;
    const onResize = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        setViewport({ width: window.innerWidth, height: window.innerHeight });
      });
    };
    window.addEventListener('resize', onResize);
    window.visualViewport?.addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      window.visualViewport?.removeEventListener('resize', onResize);
    };
  }, []);

  const focusWindow = useCallback((id: string) => {
    setMinimizedIds((prev) => {
      if (!prev[id]) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setOrder((prev) => {
      if (!entriesRef.current[id]) return prev;
      if (prev.length > 0 && prev[prev.length - 1] === id) return prev;
      return [...prev.filter((w) => w !== id), id];
    });
  }, []);

  const registerWindow = useCallback((entry: RegisteredWindowEntry) => {
    entriesRef.current[entry.id] = entry;
    setMinimizedIds((prev) => {
      if (!prev[entry.id]) return prev;
      const next = { ...prev };
      delete next[entry.id];
      return next;
    });
    setOrder((prev) => {
      if (prev.length > 0 && prev[prev.length - 1] === entry.id) return prev;
      return [...prev.filter((w) => w !== entry.id), entry.id];
    });
    setMetaVersion((v) => v + 1);
  }, []);

  const updateWindowMeta = useCallback((entry: RegisteredWindowEntry) => {
    const existing = entriesRef.current[entry.id];
    if (!existing) return;
    const changed =
      existing.title !== entry.title ||
      existing.badge !== entry.badge ||
      existing.preferredWidth !== entry.preferredWidth ||
      existing.preferredHeight !== entry.preferredHeight ||
      existing.fullscreenWhenAlone !== entry.fullscreenWhenAlone ||
      existing.dismissOnBackdrop !== entry.dismissOnBackdrop;
    entriesRef.current[entry.id] = entry;
    if (changed) {
      setMetaVersion((v) => v + 1);
    }
  }, []);

  const unregisterWindow = useCallback((id: string) => {
    delete entriesRef.current[id];
    setOrder((prev) => (prev.includes(id) ? prev.filter((w) => w !== id) : prev));
    setMinimizedIds((prev) => {
      if (!prev[id]) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setMetaVersion((v) => v + 1);
  }, []);

  const toggleMinimize = useCallback((id: string) => {
    setMinimizedIds((prev) => {
      const nextMin = !prev[id];
      const next = { ...prev };
      if (nextMin) {
        next[id] = true;
      } else {
        delete next[id];
      }
      return next;
    });
    setOrder((prev) => {
      if (prev.length > 0 && prev[prev.length - 1] === id) return prev;
      return [...prev.filter((w) => w !== id), id];
    });
  }, []);

  const closeWindow = useCallback((id: string) => {
    const entry = entriesRef.current[id];
    entry?.onCloseRef.current?.();
  }, []);

  const closeAllWindows = useCallback(() => {
    const ids = [...orderRef.current];
    ids.forEach((id) => {
      entriesRef.current[id]?.onCloseRef.current?.();
    });
  }, []);

  const visibleOrder = useMemo(
    () => order.filter((id) => !minimizedIds[id] && Boolean(entriesRef.current[id])),
    [order, minimizedIds, metaVersion]
  );

  const hasMinimized = useMemo(
    () => order.some((id) => Boolean(minimizedIds[id]) && Boolean(entriesRef.current[id])),
    [order, minimizedIds, metaVersion]
  );

  // Global ESC closes only the topmost visible window (last user interaction)
  useEffect(() => {
    if (visibleOrder.length === 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const topId = visibleOrder[visibleOrder.length - 1];
      if (!topId) return;
      const topEntry = entriesRef.current[topId];
      if (topEntry?.onCloseRef.current) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        topEntry.onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [visibleOrder]);

  const getWindowState = useCallback(
    (id: string): ManagedWindowState => {
      const isMin = Boolean(minimizedIds[id]);
      const visibleIdx = visibleOrder.indexOf(id);
      const visibleCount = visibleOrder.length;
      const rankFromTop =
        visibleIdx >= 0 ? visibleCount - 1 - visibleIdx : Math.max(0, visibleCount);
      const zIndex =
        visibleIdx >= 0 ? BASE_WINDOW_Z + visibleIdx * Z_STEP : BASE_WINDOW_Z;
      const isFocused = visibleCount > 0 && visibleIdx === visibleCount - 1;
      const entry = entriesRef.current[id];
      const frameStyle = computeSmartWindowRect(
        entry,
        rankFromTop,
        visibleCount,
        order.length,
        hasMinimized,
        layoutMode,
        viewport,
        menuScale
      );
      return {
        zIndex,
        isFocused,
        isMinimized: isMin,
        openCount: order.length,
        visibleCount,
        rankFromTop,
        layoutMode,
        menuScale: entry?.fullscreenWhenAlone && !hasMinimized && visibleCount <= 1 ? 1 : menuScale,
        frameStyle: {
          ...frameStyle,
          zIndex,
          transition:
            'top 220ms cubic-bezier(0.16, 1, 0.3, 1), left 220ms cubic-bezier(0.16, 1, 0.3, 1), width 220ms cubic-bezier(0.16, 1, 0.3, 1), height 220ms cubic-bezier(0.16, 1, 0.3, 1)',
        },
        focusWindow: () => focusWindow(id),
        toggleMinimize: () => toggleMinimize(id),
        closeWindow: () => closeWindow(id),
      };
    },
    [
      minimizedIds,
      visibleOrder,
      order.length,
      hasMinimized,
      layoutMode,
      menuScale,
      viewport,
      focusWindow,
      toggleMinimize,
      closeWindow,
    ]
  );

  const contextValue = useMemo<WindowManagerContextValue>(
    () => ({
      registerWindow,
      updateWindowMeta,
      unregisterWindow,
      focusWindow,
      toggleMinimize,
      closeWindow,
      closeAllWindows,
      setLayoutMode,
      layoutMode,
      menuScale,
      setMenuScale,
      order,
      minimizedIds,
      getWindowState,
    }),
    [
      registerWindow,
      updateWindowMeta,
      unregisterWindow,
      focusWindow,
      toggleMinimize,
      closeWindow,
      closeAllWindows,
      layoutMode,
      menuScale,
      setMenuScale,
      order,
      minimizedIds,
      getWindowState,
    ]
  );

  const showDock = order.length >= 2 || hasMinimized;
  const topVisibleId = visibleOrder[visibleOrder.length - 1];
  const topVisibleEntry = topVisibleId ? entriesRef.current[topVisibleId] : undefined;

  const portalRoot = typeof document !== 'undefined' ? document.body : null;

  return (
    <WindowManagerContext.Provider value={contextValue}>
      {children}

      {portalRoot &&
        visibleOrder.length > 0 &&
        createPortal(
          <div
            data-ui-modal="true"
            style={{ zIndex: BASE_WINDOW_Z - 10 }}
            onClick={() => {
              if (
                visibleOrder.length === 1 &&
                topVisibleEntry?.dismissOnBackdrop !== false &&
                topVisibleEntry?.onCloseRef.current
              ) {
                topVisibleEntry.onCloseRef.current();
              }
            }}
            className="fixed inset-0 bg-[#090B10]/70 transition-opacity duration-200"
          />,
          portalRoot
        )}

      {portalRoot &&
        showDock &&
        createPortal(
          <div
            data-ui-modal="true"
            style={{
              zIndex: 490,
              transform: `translateX(-50%) scale(${menuScale})`,
              transformOrigin: 'top center',
            }}
            className="fixed top-1.5 left-1/2 max-w-[96vw] flex items-center gap-1 px-2 py-1 bg-[#121316]/95 border-2 border-[#C5A059] shadow-[3px_3px_0_#000] text-[#E6DCC8] overflow-x-auto"
          >
            <span className="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#1B263B] border border-[#C5A059]/40 text-[9px] font-black uppercase tracking-wider text-[#C5A059] shrink-0">
              <Layers className="w-3 h-3" />
              Janelas ({order.length})
            </span>

            {order.map((id) => {
              const meta = entriesRef.current[id];
              if (!meta) return null;
              const isMin = Boolean(minimizedIds[id]);
              const vIdx = visibleOrder.indexOf(id);
              const isTop = vIdx >= 0 && vIdx === visibleOrder.length - 1;
              const zVal = vIdx >= 0 ? BASE_WINDOW_Z + vIdx * Z_STEP : 0;

              return (
                <div
                  key={id}
                  className={`flex items-center border transition-colors shrink-0 ${
                    isTop && !isMin
                      ? 'bg-[#8B1E24] border-[#C5A059] text-[#FFF7ED]'
                      : isMin
                      ? 'bg-[#121316] border-[#C5A059]/30 text-[#E6DCC8]/65'
                      : 'bg-[#1B263B] border-[#C5A059]/50 text-[#E6DCC8] hover:border-[#C5A059]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => focusWindow(id)}
                    title={`Focar ${meta.title}`}
                    className="px-2 py-0.5 text-[10px] font-extrabold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <span className="truncate max-w-[120px]">{meta.title}</span>
                    <span className="px-1 bg-[#121316]/85 text-[#C5A059] text-[8px] font-mono-tabular">
                      {isMin ? 'MIN' : `Z:${zVal}`}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleMinimize(id)}
                    title={isMin ? 'Restaurar' : 'Minimizar'}
                    className="px-1 py-0.5 border-l border-[#C5A059]/25 hover:bg-black/30 cursor-pointer"
                  >
                    {isMin ? (
                      <Maximize2 className="w-2.5 h-2.5" />
                    ) : (
                      <Minimize2 className="w-2.5 h-2.5" />
                    )}
                  </button>
                  {meta.onCloseRef.current && (
                    <button
                      type="button"
                      onClick={() => closeWindow(id)}
                      title={`Fechar ${meta.title}`}
                      className="px-1 py-0.5 border-l border-[#C5A059]/25 hover:bg-black/40 cursor-pointer"
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  )}
                </div>
              );
            })}

            {visibleOrder.length >= 2 && (
              <button
                type="button"
                onClick={() =>
                  setLayoutMode((prev) => (prev === 'auto_tile' ? 'cascade' : 'auto_tile'))
                }
                title="Alternar organização automática (Mosaico sem sobreposição / Cascata)"
                className="ml-0.5 px-2 py-0.5 bg-[#C5A059] hover:bg-[#d8b46b] text-[#121316] text-[9px] font-black flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Columns2 className="w-3 h-3" />
                <span className="hidden md:inline">
                  {layoutMode === 'auto_tile' ? 'Auto-Mosaico' : 'Cascata'}
                </span>
              </button>
            )}
          </div>,
          portalRoot
        )}
    </WindowManagerContext.Provider>
  );
};

export function useWindowManager() {
  const ctx = useContext(WindowManagerContext);
  if (!ctx) {
    throw new Error('useWindowManager must be used within a WindowManagerProvider');
  }
  return ctx;
}

export function useManagedWindow(
  config: ManagedWindowConfig & { isOpen: boolean }
): ManagedWindowState {
  const ctx = useWindowManager();
  const {
    id,
    title,
    badge,
    preferredWidth,
    preferredHeight,
    fullscreenWhenAlone,
    dismissOnBackdrop,
    onClose,
    isOpen,
  } = config;

  const { registerWindow, updateWindowMeta, unregisterWindow } = ctx;
  const onCloseRef = useRef<(() => void) | undefined>(onClose);
  onCloseRef.current = onClose;

  const latestEntryRef = useRef<RegisteredWindowEntry>({
    id,
    title,
    badge,
    preferredWidth,
    preferredHeight,
    fullscreenWhenAlone,
    dismissOnBackdrop,
    onCloseRef,
  });
  latestEntryRef.current = {
    id,
    title,
    badge,
    preferredWidth,
    preferredHeight,
    fullscreenWhenAlone,
    dismissOnBackdrop,
    onCloseRef,
  };

  // Lifecycle-only registration: avoids re-register loops when contextValue updates
  useEffect(() => {
    if (!isOpen) return;
    registerWindow(latestEntryRef.current);
    return () => {
      unregisterWindow(id);
    };
  }, [id, isOpen, registerWindow, unregisterWindow]);

  // Metadata sync without disturbing window stack order
  useEffect(() => {
    if (!isOpen) return;
    updateWindowMeta(latestEntryRef.current);
  }, [
    id,
    isOpen,
    title,
    badge,
    preferredWidth,
    preferredHeight,
    fullscreenWhenAlone,
    dismissOnBackdrop,
    updateWindowMeta,
  ]);

  return ctx.getWindowState(id);
}

interface ManagedWindowPortalProps {
  isOpen: boolean;
  windowState: ManagedWindowState;
  className?: string;
  children: React.ReactNode;
}

export const ManagedWindowPortal: React.FC<ManagedWindowPortalProps> = ({
  isOpen,
  windowState,
  className = '',
  children,
}) => {
  if (!isOpen || windowState.isMinimized || typeof document === 'undefined') {
    return null;
  }

  const scale = windowState.menuScale ?? 1;
  const shouldScale = Math.abs(scale - 1) > 0.005;

  return createPortal(
    <div
      data-ui-modal="true"
      onPointerDownCapture={windowState.focusWindow}
      onFocusCapture={windowState.focusWindow}
      style={windowState.frameStyle}
      className={`pointer-events-auto flex flex-col overflow-hidden ${
        windowState.visibleCount >= 2
          ? windowState.isFocused
            ? 'ring-2 ring-[#C5A059] shadow-[0_14px_38px_rgba(0,0,0,0.85)]'
            : 'ring-1 ring-[#C5A059]/45 opacity-95 shadow-[0_8px_24px_rgba(0,0,0,0.7)]'
          : ''
      } ${className}`}
    >
      {shouldScale ? (
        <div
          style={{
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
            width: `${100 / scale}%`,
            height: `${100 / scale}%`,
          }}
          className="flex flex-col min-h-0 overflow-hidden"
        >
          {children}
        </div>
      ) : (
        children
      )}
    </div>,
    document.body
  );
};
