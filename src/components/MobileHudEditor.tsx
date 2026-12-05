import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_MOBILE_HUD_LAYOUT,
  MobileHudElementId,
  MobileHudLayoutMap,
} from '../types/game';
import {
  loadMobileHudSlots,
  MobileHudPresetSlot,
  sanitizeMobileHudLayout,
  saveMobileHudSlot,
} from '../utils/mobileHudStorage';
import { X } from 'lucide-react';
import { soundEngine } from '../utils/sound';
import { ManagedWindowPortal, useManagedWindow } from '../utils/windowManager';

interface MobileHudEditorProps {
  layout: MobileHudLayoutMap;
  globalHudScale: number;
  lastSavedAt?: number | null;
  onChangeLayout: (nextLayout: MobileHudLayoutMap, markCustom?: boolean) => void;
  onChangeHudScale?: (nextScale: number) => void;
  onSaveNow?: (layoutOverride?: MobileHudLayoutMap, hudScaleOverride?: number) => void;
  onAutoCalibrate: () => void;
  onOpenWindowModal?: () => void;
}

const LEFT_HANDED_PRESET: MobileHudLayoutMap = {
  ...DEFAULT_MOBILE_HUD_LAYOUT,
  joystick: {
    ...DEFAULT_MOBILE_HUD_LAYOUT.joystick,
    xPercent: 86,
    yPercent: 74,
  },
  btn_sprint: {
    ...DEFAULT_MOBILE_HUD_LAYOUT.btn_sprint,
    xPercent: 89,
    yPercent: 48,
  },
  btn_exercise: {
    ...DEFAULT_MOBILE_HUD_LAYOUT.btn_exercise,
    xPercent: 77,
    yPercent: 52,
  },
  btn_recover: {
    ...DEFAULT_MOBILE_HUD_LAYOUT.btn_recover,
    xPercent: 73,
    yPercent: 67,
  },
  btn_item: {
    ...DEFAULT_MOBILE_HUD_LAYOUT.btn_item,
    xPercent: 72,
    yPercent: 83,
  },
  btn_attack: {
    ...DEFAULT_MOBILE_HUD_LAYOUT.btn_attack,
    xPercent: 13,
    yPercent: 74,
  },
  btn_roll: {
    ...DEFAULT_MOBILE_HUD_LAYOUT.btn_roll,
    xPercent: 27,
    yPercent: 84,
  },
  btn_parry: {
    ...DEFAULT_MOBILE_HUD_LAYOUT.btn_parry,
    xPercent: 26,
    yPercent: 67,
  },
  btn_guard: {
    ...DEFAULT_MOBILE_HUD_LAYOUT.btn_guard,
    xPercent: 39,
    yPercent: 78,
  },
  btn_heavy: {
    ...DEFAULT_MOBILE_HUD_LAYOUT.btn_heavy,
    xPercent: 11,
    yPercent: 56,
  },
  btn_jump: {
    ...DEFAULT_MOBILE_HUD_LAYOUT.btn_jump,
    xPercent: 24,
    yPercent: 51,
  },
  btn_lockon: {
    ...DEFAULT_MOBILE_HUD_LAYOUT.btn_lockon,
    xPercent: 37,
    yPercent: 58,
  },
  btn_shiftlock: {
    ...DEFAULT_MOBILE_HUD_LAYOUT.btn_shiftlock,
    xPercent: 11,
    yPercent: 40,
  },
  btn_sheath: {
    ...DEFAULT_MOBILE_HUD_LAYOUT.btn_sheath,
    xPercent: 23,
    yPercent: 36,
  },
};

function formatSaveTime(ts?: number | null): string {
  if (!ts) return '';
  try {
    const d = new Date(ts);
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const ss = String(d.getSeconds()).padStart(2, '0');
    return `${hh}:${mm}:${ss}`;
  } catch {
    return '';
  }
}

export const MobileHudEditor: React.FC<MobileHudEditorProps> = React.memo(({
  layout,
  globalHudScale,
  lastSavedAt,
  onChangeLayout,
  onChangeHudScale,
  onSaveNow,
  onAutoCalibrate,
  onOpenWindowModal,
}) => {
  const mergedLayout: MobileHudLayoutMap = useMemo(
    () => sanitizeMobileHudLayout(layout),
    [layout]
  );
  const stageRef = useRef<HTMLDivElement | null>(null);
  const initialSnapshotRef = useRef<MobileHudLayoutMap>(mergedLayout);
  const latestLayoutRef = useRef<MobileHudLayoutMap>(mergedLayout);
  latestLayoutRef.current = mergedLayout;

  const [selectedId, setSelectedId] = useState<MobileHudElementId>('btn_attack');
  const [draggingId, setDraggingId] = useState<MobileHudElementId | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string>('');
  const [savedSlots, setSavedSlots] = useState<Partial<Record<1 | 2 | 3, MobileHudPresetSlot>>>(() =>
    loadMobileHudSlots()
  );
  const feedbackTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const flashFeedback = (msg: string) => {
    setSaveFeedback(msg);
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setSaveFeedback('');
    }, 2600);
  };

  const selectedEl = mergedLayout[selectedId] || mergedLayout.btn_attack;

  const commitSave = (
    targetLayout: MobileHudLayoutMap = latestLayoutRef.current,
    targetScale: number = globalHudScale,
    label = 'HUD Mobile salvo!'
  ) => {
    const clean = sanitizeMobileHudLayout(targetLayout);
    initialSnapshotRef.current = clean;
    setHasUnsavedChanges(false);
    onSaveNow?.(clean, targetScale);
    flashFeedback(label);
  };

  const updateElement = (
    id: MobileHudElementId,
    patch: Partial<{ xPercent: number; yPercent: number; scale: number }>,
    autoCommit = false
  ) => {
    const next: MobileHudLayoutMap = {
      ...mergedLayout,
      [id]: {
        ...mergedLayout[id],
        ...patch,
      },
    };
    latestLayoutRef.current = next;
    onChangeLayout(next, true);
    if (autoCommit) {
      commitSave(next, globalHudScale, 'Alteração salva!');
    } else {
      setHasUnsavedChanges(true);
    }
  };

  const handlePointerDown = (id: MobileHudElementId, e: React.PointerEvent) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setSelectedId(id);
    setDraggingId(id);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!draggingId || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const rawX = ((e.clientX - rect.left) / rect.width) * 100;
    const rawY = ((e.clientY - rect.top) / rect.height) * 100;

    const xPercent = Math.round(Math.max(5, Math.min(95, rawX)) * 10) / 10;
    const yPercent = Math.round(Math.max(6, Math.min(94, rawY)) * 10) / 10;

    updateElement(draggingId, { xPercent, yPercent }, false);
  };

  const handlePointerUp = () => {
    if (draggingId) {
      setDraggingId(null);
      commitSave(latestLayoutRef.current, globalHudScale, 'Posição salva automaticamente!');
    }
  };

  const handleApplyPreset = (preset: MobileHudLayoutMap, label: string, markCustom: boolean) => {
    const clean = sanitizeMobileHudLayout(preset);
    latestLayoutRef.current = clean;
    onChangeLayout(clean, markCustom);
    commitSave(clean, globalHudScale, `${label} aplicado e salvo!`);
  };

  const handleUndo = () => {
    const restored = sanitizeMobileHudLayout(initialSnapshotRef.current);
    latestLayoutRef.current = restored;
    onChangeLayout(restored, true);
    commitSave(restored, globalHudScale, 'Posições anteriores restauradas!');
  };

  const handleSaveToSlot = (slot: 1 | 2 | 3) => {
    const nextSlots = saveMobileHudSlot(
      slot,
      latestLayoutRef.current,
      globalHudScale,
      `Perfil ${slot}`
    );
    setSavedSlots(nextSlots);
    commitSave(latestLayoutRef.current, globalHudScale, `Salvo no Perfil ${slot}!`);
    soundEngine.playLevelUp();
  };

  const handleLoadFromSlot = (slot: 1 | 2 | 3) => {
    const entry = savedSlots[slot];
    if (!entry) return;
    const clean = sanitizeMobileHudLayout(entry.layout);
    latestLayoutRef.current = clean;
    onChangeLayout(clean, true);
    if (onChangeHudScale && typeof entry.hudScale === 'number') {
      onChangeHudScale(entry.hudScale);
    }
    commitSave(clean, entry.hudScale ?? globalHudScale, `Perfil ${slot} carregado!`);
    soundEngine.playKatanaDraw(false);
  };

  const elementsList = useMemo(
    () =>
      (Object.keys(DEFAULT_MOBILE_HUD_LAYOUT) as MobileHudElementId[]).map(
        (id) => mergedLayout[id] || DEFAULT_MOBILE_HUD_LAYOUT[id]
      ),
    [mergedLayout]
  );

  const formattedTime = formatSaveTime(lastSavedAt);

  return (
    <div className="washi-surface woodblock-panel-gold p-5 lg:p-6 space-y-4 text-[#121316]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#121316] pb-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-display text-base font-extrabold text-[#121316]">
              Editor de Posições e Tamanho dos Botões (HUD Mobile &amp; Painéis)
            </h3>
            {saveFeedback ? (
              <span className="px-2 py-0.5 bg-[#2D6A4F] border border-[#121316] text-[10px] font-extrabold text-[#E6DCC8]">
                ✓ {saveFeedback}
              </span>
            ) : formattedTime ? (
              <span className="px-2 py-0.5 bg-[#1B263B] border border-[#121316] text-[10px] font-bold text-[#C5A059] font-mono-tabular">
                {hasUnsavedChanges ? 'Alterações pendentes' : `Salvo às ${formattedTime}`}
              </span>
            ) : null}
          </div>
          <p className="text-xs text-[#1B263B] mt-0.5">
            Arraste qualquer botão na tela abaixo. Suas posições ficam gravadas mesmo após fechar ou
            redimensionar o celular.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              commitSave(latestLayoutRef.current, globalHudScale, 'HUD Mobile salvo com sucesso!');
              soundEngine.playLevelUp();
            }}
            className="woodblock-btn px-3 py-1.5 bg-[#2D6A4F] hover:bg-[#22543d] text-xs font-extrabold text-[#E6DCC8] cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#C5A059] focus-visible:outline-offset-1"
          >
            Salvar HUD
          </button>
          <button
            type="button"
            onClick={handleUndo}
            className="woodblock-btn px-2.5 py-1.5 bg-[#E6DCC8] hover:bg-[#C5A059] text-xs font-bold text-[#121316] cursor-pointer whitespace-nowrap shrink-0"
          >
            Desfazer
          </button>
          <button
            type="button"
            onClick={() => handleApplyPreset(DEFAULT_MOBILE_HUD_LAYOUT, 'Padrão Destro', false)}
            className="woodblock-btn px-2.5 py-1.5 bg-[#1B263B] hover:bg-[#121316] text-xs font-bold text-[#E6DCC8] cursor-pointer whitespace-nowrap shrink-0"
          >
            Padrão (Destro)
          </button>
          <button
            type="button"
            onClick={() => handleApplyPreset(LEFT_HANDED_PRESET, 'Preset Canhoto', true)}
            className="woodblock-btn px-2.5 py-1.5 bg-[#1B263B] hover:bg-[#121316] text-xs font-bold text-[#E6DCC8] cursor-pointer whitespace-nowrap shrink-0"
          >
            Preset Canhoto
          </button>
          <button
            type="button"
            onClick={() => {
              onAutoCalibrate();
              flashFeedback('HUD ajustado à tela atual!');
            }}
            className="woodblock-btn px-2.5 py-1.5 bg-[#8B1E24] hover:bg-[#a3242b] text-xs font-bold text-[#E6DCC8] cursor-pointer whitespace-nowrap shrink-0"
          >
            Auto-Encaixar
          </button>
          {onOpenWindowModal && (
            <button
              type="button"
              onClick={onOpenWindowModal}
              className="woodblock-btn px-2.5 py-1.5 bg-[#C5A059] hover:bg-[#d8b46b] text-xs font-black text-[#121316] cursor-pointer whitespace-nowrap shrink-0"
            >
              Janela Gerenciada
            </button>
          )}
        </div>
      </div>

      {/* 3 Custom Saved HUD Slots */}
      <div className="bg-[#DDD1B8] border-2 border-[#121316] p-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="text-[11px] font-extrabold text-[#121316]">
          Perfis de HUD Salvos (Posições + Escala):
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {([1, 2, 3] as const).map((slot) => {
            const entry = savedSlots[slot];
            return (
              <div
                key={slot}
                className="flex items-center gap-1 bg-[#F5EFE2] border-2 border-[#121316] px-2 py-1"
              >
                <span className="text-[11px] font-extrabold text-[#121316] mr-1">
                  Perfil {slot}
                  {entry ? (
                    <span className="ml-1 text-[9px] font-mono-tabular text-[#2D6A4F]">
                      ({Math.round(entry.hudScale * 100)}%)
                    </span>
                  ) : (
                    <span className="ml-1 text-[9px] text-[#1B263B]/60">(vazio)</span>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => handleSaveToSlot(slot)}
                  className="px-2 py-0.5 bg-[#8B1E24] hover:bg-[#a3242b] text-[#E6DCC8] text-[10px] font-bold border border-[#121316] cursor-pointer"
                >
                  Salvar
                </button>
                <button
                  type="button"
                  disabled={!entry}
                  onClick={() => handleLoadFromSlot(slot)}
                  className={`px-2 py-0.5 text-[10px] font-bold border border-[#121316] ${
                    entry
                      ? 'bg-[#1B263B] hover:bg-[#121316] text-[#C5A059] cursor-pointer'
                      : 'bg-[#E6DCC8] text-[#121316]/40 cursor-not-allowed'
                  }`}
                >
                  Carregar
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Interactive Drag-and-Drop Viewport Stage */}
      <div
        ref={stageRef}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="relative w-full h-[360px] sm:h-[420px] bg-[#1B263B] border-2 border-[#121316] outline outline-1 outline-[#C5A059] -outline-offset-4 overflow-hidden select-none touch-none"
      >
        {/* Subtle Alignment Grid Lines */}
        <div
          className="pointer-events-none absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              'linear-gradient(to right, #C5A059 1px, transparent 1px), linear-gradient(to bottom, #C5A059 1px, transparent 1px)',
            backgroundSize: '10% 10%',
          }}
        />
        <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-[#C5A059]/60" />
        <div className="pointer-events-none absolute inset-y-0 left-1/2 border-l border-dashed border-[#C5A059]/60" />

        <div className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 text-[11px] text-[#E6DCC8] bg-[#121316] px-2.5 py-0.5 border border-[#C5A059] font-semibold">
          Área Segura da Tela · Toque e arraste qualquer selo para posicionar
        </div>

        {elementsList.map((el) => {
          const isSelected = el.id === selectedId;
          const combinedScale = Number((el.scale * globalHudScale).toFixed(2));

          const isPanel =
            el.id === 'menu_panel' || el.id === 'clock_panel' || el.id === 'online_panel';
          const isMinimap = el.id === 'minimap_panel';
          const isJoystick = el.id === 'joystick';
          const isPrimaryAttack = el.id === 'btn_attack';

          return (
            <div
              key={el.id}
              onPointerDown={(e) => handlePointerDown(el.id, e)}
              style={{
                left: `${el.xPercent}%`,
                top: `${el.yPercent}%`,
                transform: `translate(-50%, -50%) scale(${combinedScale})`,
              }}
              className={`absolute cursor-grab active:cursor-grabbing ${
                isSelected
                  ? 'z-30 ring-2 ring-[#C5A059] shadow-[3px_3px_0_#121316]'
                  : 'z-10'
              } ${
                isPanel
                  ? 'px-3 py-2 bg-[#E6DCC8] border-2 border-[#121316] text-[#121316] min-w-[125px] text-center'
                  : isMinimap
                  ? 'w-20 h-20 rounded-full bg-[#0F1520] border-2 border-[#C5A059] flex items-center justify-center text-[#E6DCC8] shadow-[2px_2px_0_#121316]'
                  : isJoystick
                  ? 'w-24 h-24 rounded-full bg-[#121316] border-2 border-[#C5A059] flex items-center justify-center text-[#E6DCC8]'
                  : isPrimaryAttack
                  ? 'w-16 h-16 rounded-full bg-[#8B1E24] border-2 border-[#C5A059] flex items-center justify-center text-[#E6DCC8] font-bold'
                  : 'w-12 h-12 rounded-full bg-[#E6DCC8] border-2 border-[#121316] flex items-center justify-center text-[#121316]'
              }`}
            >
              {isMinimap && (
                <div className="pointer-events-none absolute inset-1.5 rounded-full border border-dashed border-[#C5A059]/45" />
              )}
              <div className="pointer-events-none flex flex-col items-center justify-center leading-tight">
                <span className="text-[11px] font-bold whitespace-nowrap">
                  {el.shortLabel}
                </span>
                <span className="text-[9px] opacity-75 font-mono-tabular">
                  {Math.round(el.xPercent)}%, {Math.round(el.yPercent)}%
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Selected Element Precision Controls */}
      <div className="bg-[#1B263B] border-2 border-[#121316] p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center text-[#E6DCC8]">
        <div className="lg:col-span-4">
          <div className="text-xs text-[#C5A059] font-bold uppercase tracking-wider">Elemento Selecionado</div>
          <div className="text-sm font-bold text-[#E6DCC8] mt-0.5">{selectedEl.label}</div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {elementsList.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedId(item.id)}
                className={`px-2 py-1 text-[11px] border-2 border-[#121316] cursor-pointer whitespace-nowrap shrink-0 font-bold ${
                  selectedId === item.id
                    ? 'bg-[#8B1E24] text-[#E6DCC8]'
                    : 'bg-[#E6DCC8] text-[#121316] hover:bg-[#C5A059]'
                }`}
              >
                {item.shortLabel}
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* X Position Control */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-3">
            <div className="flex items-center justify-between text-xs text-slate-300 mb-1.5">
              <span>Posição X (Horizontal)</span>
              <span className="font-mono-tabular font-semibold text-white">
                {selectedEl.xPercent}%
              </span>
            </div>
            <input
              type="range"
              min={5}
              max={95}
              step={0.5}
              value={selectedEl.xPercent}
              onChange={(e) =>
                updateElement(selectedEl.id, { xPercent: Number(e.target.value) }, false)
              }
              onPointerUp={() => commitSave(latestLayoutRef.current, globalHudScale, 'Posição X salva!')}
              className="w-full accent-rose-600 cursor-pointer"
            />
            <div className="mt-1.5 flex justify-between gap-2">
              <button
                type="button"
                onClick={() =>
                  updateElement(
                    selectedEl.id,
                    { xPercent: Math.max(5, Number((selectedEl.xPercent - 2).toFixed(1))) },
                    true
                  )
                }
                className="flex-1 py-1 bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 rounded cursor-pointer"
              >
                ← Esq
              </button>
              <button
                type="button"
                onClick={() =>
                  updateElement(
                    selectedEl.id,
                    { xPercent: Math.min(95, Number((selectedEl.xPercent + 2).toFixed(1))) },
                    true
                  )
                }
                className="flex-1 py-1 bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 rounded cursor-pointer"
              >
                Dir →
              </button>
            </div>
          </div>

          {/* Y Position Control */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-3">
            <div className="flex items-center justify-between text-xs text-slate-300 mb-1.5">
              <span>Posição Y (Vertical)</span>
              <span className="font-mono-tabular font-semibold text-white">
                {selectedEl.yPercent}%
              </span>
            </div>
            <input
              type="range"
              min={6}
              max={94}
              step={0.5}
              value={selectedEl.yPercent}
              onChange={(e) =>
                updateElement(selectedEl.id, { yPercent: Number(e.target.value) }, false)
              }
              onPointerUp={() => commitSave(latestLayoutRef.current, globalHudScale, 'Posição Y salva!')}
              className="w-full accent-rose-600 cursor-pointer"
            />
            <div className="mt-1.5 flex justify-between gap-2">
              <button
                type="button"
                onClick={() =>
                  updateElement(
                    selectedEl.id,
                    { yPercent: Math.max(6, Number((selectedEl.yPercent - 2).toFixed(1))) },
                    true
                  )
                }
                className="flex-1 py-1 bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 rounded cursor-pointer"
              >
                ↑ Cima
              </button>
              <button
                type="button"
                onClick={() =>
                  updateElement(
                    selectedEl.id,
                    { yPercent: Math.min(94, Number((selectedEl.yPercent + 2).toFixed(1))) },
                    true
                  )
                }
                className="flex-1 py-1 bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 rounded cursor-pointer"
              >
                Baixo ↓
              </button>
            </div>
          </div>

          {/* Individual Button Scale Control */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-3">
            <div className="flex items-center justify-between text-xs text-slate-300 mb-1.5">
              <span>Tamanho deste Botão</span>
              <span className="font-mono-tabular font-semibold text-amber-400">
                {Math.round(selectedEl.scale * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.35}
              max={1.5}
              step={0.05}
              value={selectedEl.scale}
              onChange={(e) =>
                updateElement(selectedEl.id, { scale: Number(e.target.value) }, false)
              }
              onPointerUp={() => commitSave(latestLayoutRef.current, globalHudScale, 'Tamanho salvo!')}
              className="w-full accent-rose-600 cursor-pointer"
            />
            <div className="mt-1.5 flex justify-between gap-2">
              <button
                type="button"
                onClick={() =>
                  updateElement(
                    selectedEl.id,
                    { scale: Math.max(0.35, Number((selectedEl.scale - 0.1).toFixed(2))) },
                    true
                  )
                }
                className="flex-1 py-1 bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 rounded cursor-pointer"
              >
                - Diminuir
              </button>
              <button
                type="button"
                onClick={() =>
                  updateElement(
                    selectedEl.id,
                    { scale: Math.min(1.5, Number((selectedEl.scale + 0.1).toFixed(2))) },
                    true
                  )
                }
                className="flex-1 py-1 bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 rounded cursor-pointer"
              >
                + Aumentar
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

interface HudEditorModalProps extends Omit<MobileHudEditorProps, 'onOpenWindowModal'> {
  isOpen: boolean;
  onClose: () => void;
}

export const HudEditorModal: React.FC<HudEditorModalProps> = React.memo(({
  isOpen,
  onClose,
  ...editorProps
}) => {
  const windowState = useManagedWindow({
    id: 'hud_editor',
    title: 'Editor de HUD Mobile',
    preferredWidth: 960,
    preferredHeight: 740,
    onClose,
    isOpen,
  });

  if (!isOpen) return null;

  return (
    <ManagedWindowPortal isOpen={isOpen} windowState={windowState}>
      <div className="relative w-full h-full flex flex-col bg-[#121316] border-2 border-[#C5A059] shadow-[6px_6px_0_#000] text-[#E6DCC8] overflow-hidden">
        <div className="px-4 py-2.5 bg-[#1B263B] border-b-2 border-[#C5A059] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="hanko-seal px-1.5 py-0.5 text-[10px] font-black shrink-0">配置</span>
            <h2 className="font-display text-sm sm:text-base font-black text-[#E6DCC8] truncate">
              Editor de HUD &amp; Controles
            </h2>
            {windowState.openCount >= 2 && (
              <span className="px-1.5 py-0.5 bg-[#121316] border border-[#C5A059]/60 text-[9px] font-mono-tabular font-black text-[#C5A059] shrink-0">
                Z:{windowState.zIndex}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="woodblock-btn p-1.5 bg-[#8B1E24] hover:bg-[#a6262d] text-[#E6DCC8] cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[#C5A059] focus-visible:outline-offset-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto min-h-0 p-2 sm:p-3 bg-[#E6DCC8]/10">
          <MobileHudEditor {...editorProps} />
        </div>
      </div>
    </ManagedWindowPortal>
  );
});

