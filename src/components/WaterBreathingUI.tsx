import React from 'react';
import { AttributeKey, AttributeProgress } from '../types/game';
import {
  formatWaterFormRequirements,
  isWaterFormUnlocked,
  WATER_ADMISSION_HORNS,
  WATER_ADMISSION_MON,
  WATER_BREATHING_FORMS,
  WATER_TRIAL_METAS,
  WaterBreathingForm,
  WaterMasterProgress,
} from '../utils/waterBreathing';
import { computeScaledBreathingAdmission } from '../utils/thunderBreathing';
import { ManagedWindowPortal, useManagedWindow } from '../utils/windowManager';

export function getWaterTrialCurrentValue(
  p: WaterMasterProgress,
  stage: number
): number {
  if (stage === 1) return Math.floor(p.distanceMeters);
  if (stage === 2) return p.agilityActions;
  if (stage === 3) return p.onisEliminated;
  if (stage === 4) return Math.floor(p.breathFocusSeconds);
  if (stage === 5) return p.dummyHits;
  return 0;
}

export function isCurrentWaterTrialComplete(p: WaterMasterProgress): boolean {
  if (p.currentStage < 1 || p.currentStage > 5) return false;
  const meta = WATER_TRIAL_METAS[p.currentStage - 1];
  return getWaterTrialCurrentValue(p, p.currentStage) >= meta.target;
}

// ============================================================================
// 1. MOBILE HOLD-TO-OPEN 10-FORM WATER BREATHING RADIAL WHEEL
// ============================================================================
interface WaterRadialWheelProps {
  visible: boolean;
  hoveredFormIndex: number | null;
  attributes: Record<AttributeKey, AttributeProgress>;
  cooldowns: Record<number, number>;
  currentBreath: number;
}

export const WaterRadialWheel: React.FC<WaterRadialWheelProps> = React.memo(({
  visible,
  hoveredFormIndex,
  attributes,
  cooldowns,
  currentBreath,
}) => {
  if (!visible) return null;

  const size = 276;
  const cx = size / 2;
  const cy = size / 2;
  const outerR = 128;
  const innerR = 46;
  const count = WATER_BREATHING_FORMS.length; // 10
  const sliceAngle = (Math.PI * 2) / count;

  const describeArcSector = (idx: number) => {
    const startA = -Math.PI * 0.5 + idx * sliceAngle - sliceAngle * 0.5;
    const endA = startA + sliceAngle;
    const x1 = cx + Math.cos(startA) * outerR;
    const y1 = cy + Math.sin(startA) * outerR;
    const x2 = cx + Math.cos(endA) * outerR;
    const y2 = cy + Math.sin(endA) * outerR;
    const x3 = cx + Math.cos(endA) * innerR;
    const y3 = cy + Math.sin(endA) * innerR;
    const x4 = cx + Math.cos(startA) * innerR;
    const y4 = cy + Math.sin(startA) * innerR;
    return `M ${x1} ${y1} A ${outerR} ${outerR} 0 0 1 ${x2} ${y2} L ${x3} ${y3} A ${innerR} ${innerR} 0 0 0 ${x4} ${y4} Z`;
  };

  const hoveredForm: WaterBreathingForm | undefined = hoveredFormIndex
    ? WATER_BREATHING_FORMS.find((f) => f.index === hoveredFormIndex)
    : undefined;
  const hoveredUnlocked = hoveredForm
    ? isWaterFormUnlocked(hoveredForm, attributes)
    : false;
  const hoveredCd = hoveredForm ? cooldowns[hoveredForm.index] || 0 : 0;

  return (
    <div className="fixed inset-0 z-40 pointer-events-none flex items-center justify-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <circle
            cx={cx}
            cy={cy}
            r={outerR + 4}
            fill="rgba(7, 19, 32, 0.88)"
            stroke="#38bdf8"
            strokeWidth="2.5"
          />
          {WATER_BREATHING_FORMS.map((form, i) => {
            const unlocked = isWaterFormUnlocked(form, attributes);
            const cd = cooldowns[form.index] || 0;
            const enoughBreath = currentBreath >= form.breathCost;
            const isHovered = hoveredFormIndex === form.index;
            const midA = -Math.PI * 0.5 + i * sliceAngle;
            const labelR = (outerR + innerR) * 0.5;
            const lx = cx + Math.cos(midA) * labelR;
            const ly = cy + Math.sin(midA) * labelR;

            let fill = '#0c2340';
            if (!unlocked) fill = '#111827';
            else if (isHovered && cd <= 0 && enoughBreath) fill = '#0284c7';
            else if (isHovered) fill = '#075985';
            else if (form.isUltimate) fill = '#0f3460';

            return (
              <g key={form.index}>
                <path
                  d={describeArcSector(i)}
                  fill={fill}
                  fillOpacity={unlocked ? 0.94 : 0.72}
                  stroke={isHovered ? '#e0f2fe' : '#38bdf8'}
                  strokeWidth={isHovered ? 2.6 : 1.2}
                />
                <text
                  x={lx}
                  y={ly - 4}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill={
                    !unlocked
                      ? '#94a3b8'
                      : isHovered
                      ? '#f0f9ff'
                      : form.isUltimate
                      ? '#7dd3fc'
                      : '#bae6fd'
                  }
                  fontSize={form.isUltimate ? '13' : '12'}
                  fontWeight="900"
                >
                  {unlocked ? `${form.index}ª` : '🔒'}
                </text>
                <text
                  x={lx}
                  y={ly + 10}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill={unlocked ? '#e0f2fe' : '#64748b'}
                  fontSize="7.5"
                  fontWeight="800"
                >
                  {cd > 0.1 ? `${cd.toFixed(0)}s` : unlocked ? `${form.breathCost}%` : ''}
                </text>
              </g>
            );
          })}
          <circle
            cx={cx}
            cy={cy}
            r={innerR - 2}
            fill="#071320"
            stroke="#7dd3fc"
            strokeWidth="2.2"
          />
        </svg>

        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-[84px] text-center px-1">
            {hoveredForm ? (
              <>
                <div className="text-[9px] font-black text-[#7dd3fc] uppercase tracking-wider truncate">
                  {hoveredForm.index}ª Forma
                </div>
                <div className="text-[10px] font-black text-[#f0f9ff] leading-tight line-clamp-2">
                  {hoveredForm.shortName}
                </div>
                <div className="text-[8px] font-bold text-[#38bdf8] mt-0.5">
                  {!hoveredUnlocked
                    ? 'Bloqueada'
                    : hoveredCd > 0.1
                    ? `Recarga ${hoveredCd.toFixed(1)}s`
                    : `${hoveredForm.breathCost}% Fôlego`}
                </div>
              </>
            ) : (
              <>
                <div className="text-[11px] font-black text-[#38bdf8]">水</div>
                <div className="text-[9px] font-bold text-[#e0f2fe] leading-tight">
                  Deslize e Solte
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
});

// ============================================================================
// 2. PC KEYBOARD SKILL BAR (Keys 1..9 + 0 for 10th Form Ultimate)
// ============================================================================
interface WaterPcSkillBarProps {
  visible: boolean;
  attributes: Record<AttributeKey, AttributeProgress>;
  cooldowns: Record<number, number>;
  currentBreath: number;
  activeFormIndex: number | null;
  onTriggerForm: (formIndex: number) => void;
}

export const WaterPcSkillBar: React.FC<WaterPcSkillBarProps> = React.memo(({
  visible,
  attributes,
  cooldowns,
  currentBreath,
  activeFormIndex,
  onTriggerForm,
}) => {
  if (!visible) return null;

  return (
    <div className="pointer-events-auto flex items-center gap-1 bg-[#071320]/95 border-2 border-[#38bdf8] px-2 py-1 shadow-xl">
      <div className="pr-1.5 border-r border-[#38bdf8]/40 text-left hidden sm:block">
        <div className="text-[9px] font-black uppercase tracking-wider text-[#7dd3fc] leading-none">
          水 Água
        </div>
        <div className="text-[8px] font-bold text-[#bae6fd] leading-tight mt-0.5">
          Teclas 1–0
        </div>
      </div>

      {WATER_BREATHING_FORMS.map((form) => {
        const unlocked = isWaterFormUnlocked(form, attributes);
        const cd = cooldowns[form.index] || 0;
        const lowBreath = currentBreath < form.breathCost;
        const isActive = activeFormIndex === form.index;
        const canUse = unlocked && cd <= 0 && !lowBreath;

        return (
          <button
            key={form.index}
            type="button"
            title={
              unlocked
                ? `[${form.pcKey}] ${form.name} · Fôlego ${form.breathCost}% · Recarga ${form.cooldownSec}s`
                : `[${form.pcKey}] ${form.name} (Req: ${formatWaterFormRequirements(
                    form,
                    attributes
                  )})`
            }
            onClick={() => onTriggerForm(form.index)}
            className={`relative w-8 h-9 sm:w-9 sm:h-10 border flex flex-col items-center justify-center transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C5A059] focus-visible:outline-offset-1 ${
              isActive
                ? 'bg-[#0284c7] border-[#e0f2fe] text-[#f0f9ff] scale-105'
                : !unlocked
                ? 'bg-[#0f172a] border-[#334155] text-[#94a3b8]/60'
                : canUse
                ? form.isUltimate
                  ? 'bg-[#0c4a6e] hover:bg-[#0369a1] border-[#7dd3fc] text-[#f0f9ff]'
                  : 'bg-[#0b243b] hover:bg-[#0f3456] border-[#38bdf8] text-[#e0f2fe]'
                : 'bg-[#0c1a2a] border-[#075985] text-[#bae6fd]/60'
            }`}
          >
            <span className="text-[9px] font-black font-mono-tabular leading-none text-[#7dd3fc]">
              {form.pcKey}
            </span>
            <span className="text-[8px] font-bold font-mono-tabular leading-tight mt-0.5 truncate max-w-[30px]">
              {unlocked ? (form.isUltimate ? 'ULT' : `${form.index}ª`) : '🔒'}
            </span>
            {cd > 0.05 && (
              <div className="absolute inset-0 bg-[#071320]/85 flex items-center justify-center text-[9px] font-black font-mono-tabular text-[#38bdf8]">
                {cd.toFixed(0)}
              </div>
            )}
          </button>
        );
      })}
    </div>
  );
});

// ============================================================================
// 3. COMPACT WATER TRIAL TRACKER HUD
// ============================================================================
interface WaterTrialTrackerProps {
  progress: WaterMasterProgress;
  learnedWater: boolean;
  onDismiss?: () => void;
}

export const WaterTrialTracker: React.FC<WaterTrialTrackerProps> = React.memo(({
  progress,
  learnedWater,
  onDismiss,
}) => {
  if (
    learnedWater ||
    !progress.paidAdmission ||
    progress.currentStage < 1 ||
    progress.currentStage > 5
  ) {
    return null;
  }
  const meta = WATER_TRIAL_METAS[progress.currentStage - 1];
  const current = getWaterTrialCurrentValue(progress, progress.currentStage);
  const pct = Math.min(100, Math.round((current / Math.max(1, meta.target)) * 100));
  const done = current >= meta.target;

  return (
    <div
      data-ui-modal="true"
      className="pointer-events-auto bg-[#071320]/95 border-2 border-[#38bdf8] px-2.5 py-1.5 text-left max-w-[235px] shadow-lg"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[9px] font-black uppercase tracking-wider text-[#7dd3fc] truncate">
          水 Treino da Água ({progress.currentStage}/5)
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="font-mono-tabular text-[10px] font-black text-[#38bdf8]">
            {current}/{meta.target}
          </span>
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Fechar"
              title="Fechar pop-up"
              className="px-1 py-0.2 bg-[#8B1E24] hover:bg-[#a6262d] text-[#f8fafc] border border-[#121316] text-[9px] font-black leading-none cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C5A059] focus-visible:outline-offset-1"
            >
              ✕
            </button>
          )}
        </div>
      </div>
      <div className="text-[11px] font-extrabold text-[#e0f2fe] leading-tight mt-0.5">
        {done ? '✓ Fale com o Mestre da Água [F]!' : meta.shortLabel}
      </div>
      <div className="w-full h-1.5 bg-[#040a12] border border-[#38bdf8]/40 mt-1">
        <div
          className={`h-full origin-left ${done ? 'bg-[#34d399]' : 'bg-[#0284c7]'}`}
          style={{ transform: `scaleX(${pct / 100})` }}
        />
      </div>
    </div>
  );
});

// ============================================================================
// 4. MESTRE DA ÁGUA DIALOGUE & TRAINING MODAL
// ============================================================================
interface WaterMasterModalProps {
  open: boolean;
  onClose: () => void;
  coins: number;
  hornQty: number;
  progress: WaterMasterProgress;
  learnedWater: boolean;
  otherLearnedCount?: number;
  attributes: Record<AttributeKey, AttributeProgress>;
  onPayAdmission: () => boolean;
  onAdvanceTrial: () => void;
  onCompleteAndLearnWater: () => void;
  mizuchiRuinHintRevealed?: boolean;
  mizuchiRuinDiscovered?: boolean;
  onRevealMizuchiRuinHint?: () => void;
}

export const WaterMasterModal: React.FC<WaterMasterModalProps> = React.memo(({
  open,
  onClose,
  coins,
  hornQty,
  progress,
  learnedWater,
  otherLearnedCount = 0,
  attributes,
  onPayAdmission,
  onAdvanceTrial,
  onCompleteAndLearnWater,
  mizuchiRuinHintRevealed = false,
  mizuchiRuinDiscovered = false,
  onRevealMizuchiRuinHint,
}) => {
  const windowState = useManagedWindow({
    id: 'world_water_master',
    title: 'Mestre da Água — Casa do Monte Sagiri',
    preferredWidth: 560,
    preferredHeight: 670,
    onClose,
    isOpen: open,
  });

  if (!open) return null;

  const scaledAdmission = computeScaledBreathingAdmission(
    WATER_ADMISSION_MON,
    WATER_ADMISSION_HORNS,
    otherLearnedCount
  );
  const canAffordAdmission =
    coins >= scaledAdmission.mon && hornQty >= scaledAdmission.horns;
  const activeMeta =
    progress.currentStage >= 1 && progress.currentStage <= 5
      ? WATER_TRIAL_METAS[progress.currentStage - 1]
      : null;
  const activeVal = activeMeta ? getWaterTrialCurrentValue(progress, progress.currentStage) : 0;
  const trialReady = isCurrentWaterTrialComplete(progress);

  return (
    <ManagedWindowPortal isOpen={open} windowState={windowState}>
      <div className="washi-surface woodblock-panel w-full h-full overflow-y-auto p-4 text-[#121316] space-y-3">
        <div className="flex items-start justify-between gap-2 border-b-2 border-[#121316] pb-2">
          <div>
            <div className="text-[10px] font-black uppercase tracking-widest text-[#0369a1]">
              Casa Tradicional do Monte Sagiri (1,5 km Sul) · Cultivador da Água
            </div>
            <h3 className="font-display text-base sm:text-lg font-black text-[#121316]">
              水 Mestre Sakonji Urokodaki — Respiração da Água
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            title="Fechar"
            className="woodblock-btn px-2.5 py-1 bg-[#8B1E24] text-[#e0f2fe] text-xs font-extrabold cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[#C5A059] focus-visible:outline-offset-1"
          >
            ✕
          </button>
        </div>

        {!learnedWater && !progress.paidAdmission && (
          <div className="space-y-3">
            <div className="bg-[#071320] text-[#e0f2fe] border-2 border-[#38bdf8] p-3 text-xs leading-relaxed">
              &ldquo;Você desceu 1,5 quilômetro ao sul de Okutama até minha casa nas névoas. A{' '}
              <strong className="text-[#7dd3fc]">Respiração da Água</strong> exige disciplina calma
              e corpo incansável. Para iniciar as 5 provações da água, apresente{' '}
              <strong className="text-[#bae6fd]">
                {scaledAdmission.mon.toLocaleString('pt-BR')} Mon
              </strong>{' '}
              e{' '}
              <strong className="text-[#bae6fd]">{scaledAdmission.horns} Chifres de Oni</strong>.&rdquo;
              {otherLearnedCount > 0 && (
                <div className="mt-1.5 text-[10px] font-bold text-[#38bdf8]">
                  ✦ Custo ajustado: por já dominar {otherLearnedCount} respiração(ões), aprender o estilo da Água exige tributo proporcional.
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div
                className={`p-2.5 border-2 ${
                  coins >= scaledAdmission.mon
                    ? 'bg-[#DCFCE7] border-[#166534]'
                    : 'bg-[#FEF2F2] border-[#8B1E24]'
                }`}
              >
                <div className="text-[10px] font-extrabold uppercase text-[#1B263B]">
                  Taxa de Iniciação
                </div>
                <div className="font-mono-tabular text-sm font-black text-[#121316]">
                  {coins} / {scaledAdmission.mon} Mon
                </div>
              </div>
              <div
                className={`p-2.5 border-2 ${
                  hornQty >= scaledAdmission.horns
                    ? 'bg-[#DCFCE7] border-[#166534]'
                    : 'bg-[#FEF2F2] border-[#8B1E24]'
                }`}
              >
                <div className="text-[10px] font-extrabold uppercase text-[#1B263B]">
                  Chifres de Oni
                </div>
                <div className="font-mono-tabular text-sm font-black text-[#121316]">
                  {hornQty} / {scaledAdmission.horns} Chifres
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={!canAffordAdmission}
              onClick={() => {
                onPayAdmission();
              }}
              className={`woodblock-btn w-full py-2.5 text-xs sm:text-sm font-black ${
                canAffordAdmission
                  ? 'bg-[#0284c7] hover:bg-[#0369a1] text-[#f0f9ff] cursor-pointer'
                  : 'bg-[#d6cbb5] text-[#121316]/55 cursor-not-allowed'
              }`}
            >
              {canAffordAdmission
                ? `水 Pagar ${scaledAdmission.mon} Mon + ${scaledAdmission.horns} Chifres e Iniciar as 5 Provações`
                : `Reúna ${scaledAdmission.mon} Mon e ${scaledAdmission.horns} Chifres de Oni para iniciar`}
            </button>
          </div>
        )}

        {!learnedWater && progress.paidAdmission && activeMeta && (
          <div className="space-y-3">
            <div className="bg-[#071320] text-[#e0f2fe] border-2 border-[#38bdf8] p-3 text-xs leading-relaxed">
              &ldquo;{activeMeta.masterQuote}&rdquo;
            </div>

            <div className="bg-[#F5EFE2] border-2 border-[#121316] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black text-[#0369a1]">{activeMeta.title}</span>
                <span className="font-mono-tabular text-xs font-black text-[#0c4a6e]">
                  {activeVal} / {activeMeta.target} {activeMeta.unitLabel}
                </span>
              </div>
              <p className="text-[11px] text-[#1B263B]">{activeMeta.description}</p>
              <div className="w-full h-3 bg-[#121316] border border-[#121316]">
                <div
                  className={`h-full origin-left ${trialReady ? 'bg-[#16a34a]' : 'bg-[#0284c7]'}`}
                  style={{
                    transform: `scaleX(${Math.min(1, activeVal / Math.max(1, activeMeta.target))})`,
                  }}
                />
              </div>

              {trialReady ? (
                progress.currentStage < 5 ? (
                  <button
                    type="button"
                    onClick={onAdvanceTrial}
                    className="woodblock-btn w-full py-2 bg-[#0284c7] hover:bg-[#0369a1] text-[#f0f9ff] text-xs font-black cursor-pointer"
                  >
                    ✓ Concluir {progress.currentStage}ª Provação e Receber a{' '}
                    {progress.currentStage + 1}ª Provação
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onCompleteAndLearnWater}
                    className="woodblock-btn w-full py-2.5 bg-[#0c4a6e] hover:bg-[#0369a1] text-[#e0f2fe] text-xs sm:text-sm font-black cursor-pointer"
                  >
                    水 Concluir Treino e Aprender a Respiração da Água!
                  </button>
                )
              ) : (
                <div className="text-[11px] font-bold text-[#1B263B] text-center pt-1">
                  Conclua esta provação e retorne ao Mestre da Água para avançar.
                </div>
              )}
            </div>

            <div className="space-y-1">
              <div className="text-[10px] font-black uppercase tracking-wider text-[#1B263B]">
                Ordem das 5 Provações da Água
              </div>
              {WATER_TRIAL_METAS.map((wm) => {
                const isDone = progress.currentStage > wm.stage;
                const isCur = progress.currentStage === wm.stage;
                return (
                  <div
                    key={wm.stage}
                    className={`px-2.5 py-1.5 border text-[11px] font-bold flex items-center justify-between ${
                      isDone
                        ? 'bg-[#DCFCE7] border-[#166534] text-[#14532D]'
                        : isCur
                        ? 'bg-[#E0F2FE] border-[#121316] text-[#121316]'
                        : 'bg-[#E6DCC8]/60 border-[#121316]/30 text-[#1B263B]/65'
                    }`}
                  >
                    <span>
                      {isDone ? '✓' : isCur ? '▶' : '○'} {wm.stage}. {wm.shortLabel}
                    </span>
                    <span className="font-mono-tabular text-[10px]">
                      {isDone
                        ? 'Concluída'
                        : isCur
                        ? `${activeVal}/${wm.target}`
                        : `0/${wm.target}`}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {learnedWater && (
          <div className="space-y-2.5">
            <div className="bg-[#071320] text-[#e0f2fe] border-2 border-[#38bdf8] p-3 text-xs leading-relaxed">
              &ldquo;Sua lâmina agora flui como a correnteza eterna. A{' '}
              <strong className="text-[#7dd3fc]">Respiração da Água</strong> conta com 10 Formas
              oficiais e o <strong className="text-[#bae6fd]">Rolamento de Água</strong>. Alterne
              entre seus estilos no menu <strong className="text-[#7dd3fc]">[Q]</strong> — no PC
              use <strong className="text-[#e0f2fe]">1 a 9 e 0</strong> para invocar a 10ª Forma{' '}
              <strong className="text-[#7dd3fc]">Fluxo Constante</strong>!&rdquo;
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-[300px] overflow-y-auto pr-1">
              {WATER_BREATHING_FORMS.map((form) => {
                const unlocked = isWaterFormUnlocked(form, attributes);
                return (
                  <div
                    key={form.index}
                    className={`p-2 border-2 text-[10px] ${
                      unlocked
                        ? form.isUltimate
                          ? 'bg-[#E0F2FE] border-[#0284c7] text-[#121316]'
                          : 'bg-[#F0F9FF] border-[#121316] text-[#121316]'
                        : 'bg-[#E6DCC8]/80 border-[#121316]/40 text-[#1B263B]/75'
                    }`}
                  >
                    <div className="font-black flex items-center justify-between gap-1">
                      <span className="truncate">
                        [{form.pcKey}] {form.index}ª {form.shortName}
                      </span>
                      <span className={unlocked ? 'text-[#0284c7]' : 'text-[#8B1E24]'}>
                        {unlocked ? (form.isUltimate ? '★' : '✓') : '🔒'}
                      </span>
                    </div>
                    <div className="text-[9px] font-bold mt-0.5">
                      {unlocked
                        ? `Fôlego ${form.breathCost}% · Recarga ${form.cooldownSec}s`
                        : formatWaterFormRequirements(form, attributes)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {onRevealMizuchiRuinHint && (
          <div className="border-t-2 border-[#121316]/30 pt-2.5">
            {mizuchiRuinDiscovered ? (
              <div className="bg-[#071320] border border-[#0284c7] p-2.5 text-[11px] text-[#bae6fd]">
                <span className="font-black text-[#38bdf8]">Grutas da Água descobertas:</span>{' '}
                A <strong>Ruína Mizuchi</strong> (800m a sudeste) e a <strong>Ruína Wadatsumi</strong> (500m a
                sudoeste) guardam Onis de Rank e 3 baús selados em cada gruta (com 1% de chance da Katana Negra).
              </div>
            ) : mizuchiRuinHintRevealed ? (
              <div className="bg-[#071320] border border-[#0284c7] p-2.5 text-[11px] text-[#bae6fd]">
                <strong className="text-[#7dd3fc]">Pistas marcadas no Mapa:</strong> Siga{' '}
                <strong>800 metros a sudeste</strong> até a <strong>Ruína Mizuchi</strong> ou{' '}
                <strong>500 metros a sudoeste</strong> desta casa até a <strong>Ruína Wadatsumi</strong>.
              </div>
            ) : (
              <button
                type="button"
                onClick={onRevealMizuchiRuinHint}
                className="woodblock-btn w-full py-2 bg-[#0b243b] hover:bg-[#0f3456] text-[#e0f2fe] border border-[#38bdf8] text-xs font-black cursor-pointer"
              >
                Perguntar sobre as Ruínas Mizuchi (800m SE) e Wadatsumi (500m SO)
              </button>
            )}
          </div>
        )}
      </div>
    </ManagedWindowPortal>
  );
});
