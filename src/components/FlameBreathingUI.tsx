import React from 'react';
import { AttributeKey, AttributeProgress } from '../types/game';
import {
  FLAME_ADMISSION_HORNS,
  FLAME_ADMISSION_MON,
  FLAME_BREATHING_FORMS,
  FLAME_TRIAL_METAS,
  FlameBreathingForm,
  FlameMasterProgress,
  formatFlameFormRequirements,
  isFlameFormUnlocked,
} from '../utils/flameBreathing';
import { computeScaledBreathingAdmission } from '../utils/thunderBreathing';
import { ManagedWindowPortal, useManagedWindow } from '../utils/windowManager';

export function getFlameTrialCurrentValue(
  p: FlameMasterProgress,
  stage: number
): number {
  if (stage === 1) return Math.floor(p.distanceMeters);
  if (stage === 2) return p.agilityActions;
  if (stage === 3) return p.onisEliminated;
  if (stage === 4) return Math.floor(p.breathFocusSeconds);
  if (stage === 5) return p.dummyHits;
  return 0;
}

export function isCurrentFlameTrialComplete(p: FlameMasterProgress): boolean {
  if (p.currentStage < 1 || p.currentStage > 5) return false;
  const meta = FLAME_TRIAL_METAS[p.currentStage - 1];
  return getFlameTrialCurrentValue(p, p.currentStage) >= meta.target;
}

// ============================================================================
// 1. MOBILE HOLD-TO-OPEN 9-FORM FLAME BREATHING RADIAL WHEEL
// ============================================================================
interface FlameRadialWheelProps {
  visible: boolean;
  hoveredFormIndex: number | null;
  attributes: Record<AttributeKey, AttributeProgress>;
  cooldowns: Record<number, number>;
  currentBreath: number;
}

export const FlameRadialWheel: React.FC<FlameRadialWheelProps> = React.memo(({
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
  const count = FLAME_BREATHING_FORMS.length; // 9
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

  const hoveredForm: FlameBreathingForm | undefined = hoveredFormIndex
    ? FLAME_BREATHING_FORMS.find((f) => f.index === hoveredFormIndex)
    : undefined;
  const hoveredUnlocked = hoveredForm
    ? isFlameFormUnlocked(hoveredForm, attributes)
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
            fill="rgba(22, 8, 8, 0.84)"
            stroke="#f97316"
            strokeWidth="2.5"
          />
          {FLAME_BREATHING_FORMS.map((form, i) => {
            const unlocked = isFlameFormUnlocked(form, attributes);
            const cd = cooldowns[form.index] || 0;
            const enoughBreath = currentBreath >= form.breathCost;
            const isHovered = hoveredFormIndex === form.index;
            const midA = -Math.PI * 0.5 + i * sliceAngle;
            const labelR = (outerR + innerR) * 0.5;
            const lx = cx + Math.cos(midA) * labelR;
            const ly = cy + Math.sin(midA) * labelR;

            let fill = '#2b1210';
            if (!unlocked) fill = '#181416';
            else if (isHovered && cd <= 0 && enoughBreath) fill = '#ea580c';
            else if (isHovered) fill = '#9a3412';
            else if (form.isUltimate) fill = '#451212';

            return (
              <g key={form.index}>
                <path
                  d={describeArcSector(i)}
                  fill={fill}
                  fillOpacity={unlocked ? 0.94 : 0.72}
                  stroke={isHovered ? '#fef08a' : '#f97316'}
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
                      ? '#fef9c3'
                      : form.isUltimate
                      ? '#facc15'
                      : '#fed7aa'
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
                  fill={unlocked ? '#fef3c7' : '#64748b'}
                  fontSize="7.5"
                  fontWeight="800"
                >
                  {cd > 0.1
                    ? `${cd.toFixed(0)}s`
                    : unlocked
                    ? `${form.breathCost}%`
                    : ''}
                </text>
              </g>
            );
          })}
          <circle
            cx={cx}
            cy={cy}
            r={innerR - 2}
            fill="#160908"
            stroke="#facc15"
            strokeWidth="2.2"
          />
        </svg>

        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-[84px] text-center px-1">
            {hoveredForm ? (
              <>
                <div className="text-[9px] font-black text-[#facc15] uppercase tracking-wider truncate">
                  {hoveredForm.index}ª Forma
                </div>
                <div className="text-[10px] font-black text-[#FEF9C3] leading-tight line-clamp-2">
                  {hoveredForm.shortName}
                </div>
                <div className="text-[8px] font-bold text-[#fb923c] mt-0.5">
                  {!hoveredUnlocked
                    ? 'Bloqueada'
                    : hoveredCd > 0.1
                    ? `Recarga ${hoveredCd.toFixed(1)}s`
                    : `${hoveredForm.breathCost}% Fôlego`}
                </div>
              </>
            ) : (
              <>
                <div className="text-[11px] font-black text-[#f97316]">炎</div>
                <div className="text-[9px] font-bold text-[#E6DCC8] leading-tight">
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
// 2. PC KEYBOARD SKILL BAR (Keys 1..9)
// ============================================================================
interface FlamePcSkillBarProps {
  visible: boolean;
  attributes: Record<AttributeKey, AttributeProgress>;
  cooldowns: Record<number, number>;
  currentBreath: number;
  activeFormIndex: number | null;
  onTriggerForm: (formIndex: number) => void;
}

export const FlamePcSkillBar: React.FC<FlamePcSkillBarProps> = React.memo(({
  visible,
  attributes,
  cooldowns,
  currentBreath,
  activeFormIndex,
  onTriggerForm,
}) => {
  if (!visible) return null;

  return (
    <div className="pointer-events-auto flex items-center gap-1 bg-[#160908]/95 border-2 border-[#f97316] px-2 py-1 shadow-xl">
      <div className="pr-1.5 border-r border-[#f97316]/40 text-left hidden sm:block">
        <div className="text-[9px] font-black uppercase tracking-wider text-[#facc15] leading-none">
          炎 Chamas
        </div>
        <div className="text-[8px] font-bold text-[#fdba74] leading-tight mt-0.5">
          Teclas 1–9
        </div>
      </div>

      {FLAME_BREATHING_FORMS.map((form) => {
        const unlocked = isFlameFormUnlocked(form, attributes);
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
                : `[${form.pcKey}] ${form.name} (Req: ${formatFlameFormRequirements(
                    form,
                    attributes
                  )})`
            }
            onClick={() => onTriggerForm(form.index)}
            className={`relative w-8 h-9 sm:w-9 sm:h-10 border flex flex-col items-center justify-center transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C5A059] focus-visible:outline-offset-1 ${
              isActive
                ? 'bg-[#ea580c] border-[#fef08a] text-[#FEF9C3] scale-105'
                : !unlocked
                ? 'bg-[#1a1314] border-[#44403c] text-[#94a3b8]/60'
                : canUse
                ? form.isUltimate
                  ? 'bg-[#450a0a] hover:bg-[#7f1d1d] border-[#facc15] text-[#FEF9C3]'
                  : 'bg-[#2a100c] hover:bg-[#431407] border-[#f97316] text-[#FEF9C3]'
                : 'bg-[#1e1210] border-[#8B1E24] text-[#E6DCC8]/65'
            }`}
          >
            <span className="text-[9px] font-black font-mono-tabular leading-none text-[#facc15]">
              {form.pcKey}
            </span>
            <span className="text-[8px] font-bold font-mono-tabular leading-tight mt-0.5 truncate max-w-[30px]">
              {unlocked ? (form.isUltimate ? 'ULT' : `${form.index}ª`) : '🔒'}
            </span>
            {cd > 0.05 && (
              <div className="absolute inset-0 bg-[#090B10]/85 flex items-center justify-center text-[9px] font-black font-mono-tabular text-[#fb923c]">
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
// 3. COMPACT FLAME TRIAL TRACKER HUD
// ============================================================================
interface FlameTrialTrackerProps {
  progress: FlameMasterProgress;
  learnedFlame: boolean;
  onDismiss?: () => void;
}

export const FlameTrialTracker: React.FC<FlameTrialTrackerProps> = React.memo(({
  progress,
  learnedFlame,
  onDismiss,
}) => {
  if (learnedFlame || !progress.paidAdmission || progress.currentStage < 1 || progress.currentStage > 5) {
    return null;
  }
  const meta = FLAME_TRIAL_METAS[progress.currentStage - 1];
  const current = getFlameTrialCurrentValue(progress, progress.currentStage);
  const pct = Math.min(100, Math.round((current / Math.max(1, meta.target)) * 100));
  const done = current >= meta.target;

  return (
    <div
      data-ui-modal="true"
      className="pointer-events-auto bg-[#160908]/95 border-2 border-[#f97316] px-2.5 py-1.5 text-left max-w-[235px] shadow-lg"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[9px] font-black uppercase tracking-wider text-[#facc15] truncate">
          🔥 Treino das Chamas ({progress.currentStage}/5)
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="font-mono-tabular text-[10px] font-black text-[#fb923c]">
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
      <div className="text-[11px] font-extrabold text-[#FEF9C3] leading-tight mt-0.5">
        {done ? '✓ Fale com o Mestre das Chamas [F]!' : meta.shortLabel}
      </div>
      <div className="w-full h-1.5 bg-[#090B10] border border-[#f97316]/40 mt-1">
        <div
          className={`h-full origin-left ${done ? 'bg-[#34d399]' : 'bg-[#f97316]'}`}
          style={{ transform: `scaleX(${pct / 100})` }}
        />
      </div>
    </div>
  );
});

// ============================================================================
// 4. MESTRE DAS CHAMAS DIALOGUE & TRAINING MODAL
// ============================================================================
interface FlameMasterModalProps {
  open: boolean;
  onClose: () => void;
  coins: number;
  hornQty: number;
  progress: FlameMasterProgress;
  learnedFlame: boolean;
  otherLearnedCount?: number;
  attributes: Record<AttributeKey, AttributeProgress>;
  onPayAdmission: () => boolean;
  onAdvanceTrial: () => void;
  onCompleteAndLearnFlame: () => void;
  emmeiRuinHintRevealed?: boolean;
  emmeiRuinDiscovered?: boolean;
  onRevealEmmeiRuinHint?: () => void;
}

export const FlameMasterModal: React.FC<FlameMasterModalProps> = React.memo(({
  open,
  onClose,
  coins,
  hornQty,
  progress,
  learnedFlame,
  otherLearnedCount = 0,
  attributes,
  onPayAdmission,
  onAdvanceTrial,
  onCompleteAndLearnFlame,
  emmeiRuinHintRevealed = false,
  emmeiRuinDiscovered = false,
  onRevealEmmeiRuinHint,
}) => {
  const windowState = useManagedWindow({
    id: 'world_flame_master',
    title: 'Mestre das Chamas — Mansão Enmei-tei',
    preferredWidth: 560,
    preferredHeight: 660,
    onClose,
    isOpen: open,
  });

  if (!open) return null;

  const scaledAdmission = computeScaledBreathingAdmission(
    FLAME_ADMISSION_MON,
    FLAME_ADMISSION_HORNS,
    otherLearnedCount
  );
  const canAffordAdmission =
    coins >= scaledAdmission.mon && hornQty >= scaledAdmission.horns;
  const activeMeta =
    progress.currentStage >= 1 && progress.currentStage <= 5
      ? FLAME_TRIAL_METAS[progress.currentStage - 1]
      : null;
  const activeVal = activeMeta ? getFlameTrialCurrentValue(progress, progress.currentStage) : 0;
  const trialReady = isCurrentFlameTrialComplete(progress);

  return (
    <ManagedWindowPortal isOpen={open} windowState={windowState}>
      <div className="washi-surface woodblock-panel-crimson w-full h-full overflow-y-auto p-4 text-[#121316] space-y-3">
        {/* Header */}
        <div className="flex items-start justify-between gap-2 border-b-2 border-[#121316] pb-2">
          <div>
            <div className="text-[10px] font-black uppercase tracking-widest text-[#b91c1c]">
              Mansão das Chamas (1,5 km Oeste) · Hashira das Chamas
            </div>
            <h3 className="font-display text-base sm:text-lg font-black text-[#121316]">
              🔥 Mestre Shinjurō Rengoku — Respiração das Chamas
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            title="Fechar"
            className="woodblock-btn px-2.5 py-1 bg-[#8B1E24] text-[#E6DCC8] text-xs font-extrabold cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[#C5A059] focus-visible:outline-offset-1"
          >
            ✕
          </button>
        </div>

        {/* STAGE 0: Scaled Admission Payment */}
        {!learnedFlame && !progress.paidAdmission && (
          <div className="space-y-3">
            <div className="bg-[#160908] text-[#FEF9C3] border-2 border-[#f97316] p-3 text-xs leading-relaxed">
              &ldquo;Você percorreu 1,5 quilômetro até a{' '}
              <strong className="text-[#fb923c]">Mansão das Chamas</strong>? A{' '}
              <strong className="text-[#facc15]">Respiração das Chamas</strong> não aceita corações
              mornos. Para iniciar as 5 provações do fogo, entregue{' '}
              <strong className="text-[#fde047]">
                {scaledAdmission.mon.toLocaleString('pt-BR')} Mon
              </strong>{' '}
              e{' '}
              <strong className="text-[#fde047]">
                {scaledAdmission.horns} Chifres de Oni
              </strong>
              !&rdquo;
              {otherLearnedCount > 0 && (
                <div className="mt-1.5 text-[10px] font-bold text-[#fb923c]">
                  ✦ Custo elevado: por já dominar {otherLearnedCount} respiração, herdar a Chama exige tributo maior.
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
                  ? 'bg-[#ea580c] hover:bg-[#f97316] text-[#FEF9C3] cursor-pointer'
                  : 'bg-[#d6cbb5] text-[#121316]/55 cursor-not-allowed'
              }`}
            >
              {canAffordAdmission
                ? `🔥 Pagar ${scaledAdmission.mon} Mon + ${scaledAdmission.horns} Chifres e Iniciar as 5 Provações`
                : `Reúna ${scaledAdmission.mon} Mon e ${scaledAdmission.horns} Chifres de Oni para iniciar`}
            </button>
          </div>
        )}

        {/* STAGES 1..5: Sequential Fire Trials */}
        {!learnedFlame && progress.paidAdmission && activeMeta && (
          <div className="space-y-3">
            <div className="bg-[#160908] text-[#FEF9C3] border-2 border-[#f97316] p-3 text-xs leading-relaxed">
              &ldquo;{activeMeta.masterQuote}&rdquo;
            </div>

            <div className="bg-[#F5EFE2] border-2 border-[#121316] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black text-[#8B1E24]">{activeMeta.title}</span>
                <span className="font-mono-tabular text-xs font-black text-[#c2410c]">
                  {activeVal} / {activeMeta.target} {activeMeta.unitLabel}
                </span>
              </div>
              <p className="text-[11px] text-[#1B263B]">{activeMeta.description}</p>
              <div className="w-full h-3 bg-[#121316] border border-[#121316]">
                <div
                  className={`h-full origin-left ${trialReady ? 'bg-[#16a34a]' : 'bg-[#ea580c]'}`}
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
                    className="woodblock-btn w-full py-2 bg-[#f97316] hover:bg-[#fb923c] text-[#121316] text-xs font-black cursor-pointer"
                  >
                    ✓ Concluir {progress.currentStage}ª Provação e Receber a{' '}
                    {progress.currentStage + 1}ª Provação
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onCompleteAndLearnFlame}
                    className="woodblock-btn w-full py-2.5 bg-[#b91c1c] hover:bg-[#dc2626] text-[#FEF9C3] text-xs sm:text-sm font-black cursor-pointer"
                  >
                    🔥 Concluir Treino e Aprender a Respiração das Chamas!
                  </button>
                )
              ) : (
                <div className="text-[11px] font-bold text-[#1B263B] text-center pt-1">
                  Conclua esta provação e retorne ao Mestre das Chamas para avançar.
                </div>
              )}
            </div>

            <div className="space-y-1">
              <div className="text-[10px] font-black uppercase tracking-wider text-[#1B263B]">
                Ordem das 5 Provações das Chamas
              </div>
              {FLAME_TRIAL_METAS.map((fm) => {
                const isDone = progress.currentStage > fm.stage;
                const isCur = progress.currentStage === fm.stage;
                return (
                  <div
                    key={fm.stage}
                    className={`px-2.5 py-1.5 border text-[11px] font-bold flex items-center justify-between ${
                      isDone
                        ? 'bg-[#DCFCE7] border-[#166534] text-[#14532D]'
                        : isCur
                        ? 'bg-[#FFEDD5] border-[#121316] text-[#121316]'
                        : 'bg-[#E6DCC8]/60 border-[#121316]/30 text-[#1B263B]/65'
                    }`}
                  >
                    <span>
                      {isDone ? '✓' : isCur ? '▶' : '○'} {fm.stage}. {fm.shortLabel}
                    </span>
                    <span className="font-mono-tabular text-[10px]">
                      {isDone
                        ? 'Concluída'
                        : isCur
                        ? `${activeVal}/${fm.target}`
                        : `0/${fm.target}`}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* STAGE 6: Learned Flame Breathing — 9 Forms Grimoire */}
        {learnedFlame && (
          <div className="space-y-2.5">
            <div className="bg-[#160908] text-[#FEF9C3] border-2 border-[#f97316] p-3 text-xs leading-relaxed">
              &ldquo;Incendeie seu coração! A{' '}
              <strong className="text-[#fb923c]">Respiração das Chamas</strong> agora arde em sua
              lâmina. Alterne livremente entre suas respirações aprendidas pelo menu{' '}
              <strong className="text-[#facc15]">[Q]</strong> — no PC pressione{' '}
              <strong className="text-[#fde047]">1 a 9</strong>; a 9ª Forma{' '}
              <strong className="text-[#fde047]">Rengoku</strong> é sua Ultimate cinematográfica invulnerável!&rdquo;
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-[300px] overflow-y-auto pr-1">
              {FLAME_BREATHING_FORMS.map((form) => {
                const unlocked = isFlameFormUnlocked(form, attributes);
                return (
                  <div
                    key={form.index}
                    className={`p-2 border-2 text-[10px] ${
                      unlocked
                        ? form.isUltimate
                          ? 'bg-[#FEE2E2] border-[#b91c1c] text-[#121316]'
                          : 'bg-[#FFEDD5] border-[#121316] text-[#121316]'
                        : 'bg-[#E6DCC8]/80 border-[#121316]/40 text-[#1B263B]/75'
                    }`}
                  >
                    <div className="font-black flex items-center justify-between gap-1">
                      <span className="truncate">
                        [{form.pcKey}] {form.index}ª {form.shortName}
                      </span>
                      <span className={unlocked ? 'text-[#c2410c]' : 'text-[#8B1E24]'}>
                        {unlocked ? (form.isUltimate ? '★' : '✓') : '🔒'}
                      </span>
                    </div>
                    <div className="text-[9px] font-bold mt-0.5">
                      {unlocked
                        ? `Fôlego ${form.breathCost}% · Recarga ${form.cooldownSec}s`
                        : formatFlameFormRequirements(form, attributes)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Ruína Emmei (800m West) & Ruína Kagutsuchi (800m South) Lore & Search Hint */}
        {onRevealEmmeiRuinHint && (
          <div className="border-t-2 border-[#121316]/30 pt-2.5">
            {emmeiRuinDiscovered ? (
              <div className="bg-[#180a0b] border border-[#dc2626] p-2.5 text-[11px] text-[#fecaca]">
                <span className="font-black text-[#f87171]">🕳️ Ruínas das Chamas descobertas:</span>{' '}
                A <strong>Ruína Emmei</strong> (800m a oeste) e a <strong>Ruína Kagutsuchi</strong> (800m ao
                sul) guardam Onis de Rank e 3 baús selados em cada caverna — com 1% de chance da{' '}
                <strong className="text-[#e4e4e7]">Katana Negra</strong>.
              </div>
            ) : emmeiRuinHintRevealed ? (
              <div className="bg-[#180a0b] border border-[#dc2626] p-2.5 text-[11px] text-[#fecaca]">
                <strong className="text-[#fb923c]">📜 Pistas marcadas no Mapa:</strong> Siga{' '}
                <strong>800 metros a oeste</strong> até a <strong>Ruína Emmei</strong> ou{' '}
                <strong>800 metros ao sul</strong> da Mansão das Chamas até a{' '}
                <strong>Ruína Kagutsuchi</strong>.
              </div>
            ) : (
              <button
                type="button"
                onClick={onRevealEmmeiRuinHint}
                className="woodblock-btn w-full py-2 bg-[#1c0c0e] hover:bg-[#2a1115] text-[#fecaca] border border-[#dc2626] text-xs font-black cursor-pointer"
              >
                🕳️ Perguntar sobre as Ruínas Emmei (800m O) e Kagutsuchi (800m S)
              </button>
            )}
          </div>
        )}
      </div>
    </ManagedWindowPortal>
  );
});
