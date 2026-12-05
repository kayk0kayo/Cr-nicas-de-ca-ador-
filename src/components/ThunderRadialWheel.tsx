import React from 'react';
import { AttributeKey, AttributeProgress } from '../types/game';
import {
  formatThunderFormRequirements,
  isThunderFormUnlocked,
  THUNDER_ADMISSION_HORNS,
  THUNDER_ADMISSION_MON,
  THUNDER_BREATHING_FORMS,
  THUNDER_TRIAL_METAS,
  THUNDER_TRIAL_TARGETS,
  ThunderBreathingForm,
  ThunderMasterProgress,
  computeScaledBreathingAdmission,
} from '../utils/thunderBreathing';
import { ManagedWindowPortal, useManagedWindow } from '../utils/windowManager';

export function getTrialCurrentValue(progress: ThunderMasterProgress, stage: number): number {
  switch (stage) {
    case 1:
      return Math.min(THUNDER_TRIAL_TARGETS.distanceMeters, Math.floor(progress.distanceMeters));
    case 2:
      return Math.min(THUNDER_TRIAL_TARGETS.onisEliminated, progress.onisEliminated);
    case 3:
      return Math.min(THUNDER_TRIAL_TARGETS.jumpsDone, progress.jumpsDone);
    case 4:
      return Math.min(THUNDER_TRIAL_TARGETS.mountainTrips, progress.mountainTrips);
    case 5:
      return Math.min(THUNDER_TRIAL_TARGETS.dummyHits, progress.dummyHits);
    default:
      return 0;
  }
}

export function isCurrentTrialComplete(progress: ThunderMasterProgress): boolean {
  if (progress.currentStage < 1 || progress.currentStage > 5) return false;
  const meta = THUNDER_TRIAL_METAS[progress.currentStage - 1];
  if (!meta) return false;
  return getTrialCurrentValue(progress, progress.currentStage) >= meta.target;
}

// ============================================================================
// 1. MOBILE HOLD-ATTACK CENTERED 10-SECTOR RADIAL SKILL WHEEL
// ============================================================================
interface ThunderRadialWheelProps {
  visible: boolean;
  hoveredIndex: number | null; // 1..10 or null (center cancel)
  dragVector: { x: number; y: number }; // normalized -1..1 for visual pointer
  attributes: Record<AttributeKey, AttributeProgress>;
  breathPercent: number;
  cooldowns: Record<number, number>;
}

export const ThunderRadialWheel: React.FC<ThunderRadialWheelProps> = React.memo(({
  visible,
  hoveredIndex,
  dragVector,
  attributes,
  breathPercent,
  cooldowns,
}) => {
  if (!visible) return null;

  const size = 296;
  const cx = size / 2;
  const cy = size / 2;
  const outerR = 136;
  const innerR = 46;
  const count = THUNDER_BREATHING_FORMS.length; // 10
  const sliceAngle = (Math.PI * 2) / count;
  const startOffset = -Math.PI / 2 - sliceAngle / 2;

  const hoveredForm: ThunderBreathingForm | null =
    hoveredIndex !== null
      ? THUNDER_BREATHING_FORMS.find((f) => f.index === hoveredIndex) || null
      : null;
  const hoveredUnlocked = hoveredForm ? isThunderFormUnlocked(hoveredForm, attributes) : false;
  const hoveredCd = hoveredForm ? cooldowns[hoveredForm.index] || 0 : 0;

  return (
    <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-[#07090f]/45">
      <div className="relative flex flex-col items-center">
        {/* Top Banner showing hovered skill details */}
        <div className="mb-2 px-3 py-1 bg-[#07090f] border-2 border-[#facc15] shadow-[3px_3px_0_#0284c7] text-center max-w-[310px]">
          {hoveredForm ? (
            <>
              <div className="text-[11px] font-black tracking-wide text-[#fef08a]">
                {hoveredForm.kanji} · {hoveredForm.index}ª Forma — {hoveredForm.shortName}
              </div>
              <div className="text-[9px] font-bold text-[#7dd3fc]">
                {!hoveredUnlocked
                  ? `🔒 Requisitos: ${formatThunderFormRequirements(hoveredForm, attributes)}`
                  : hoveredCd > 0.05
                  ? `Recarregando (${hoveredCd.toFixed(1)}s)`
                  : breathPercent < hoveredForm.breathCost
                  ? `Fôlego insuficiente (${breathPercent}/${hoveredForm.breathCost}%)`
                  : `Solte para ativar · Fôlego ${hoveredForm.breathCost}%`}
              </div>
            </>
          ) : (
            <div className="text-[10px] font-extrabold text-[#E6DCC8]">
              ⚡ ARRASTE para escolher uma Forma · Centro cancela
            </div>
          )}
        </div>

        {/* 10-Sector SVG Wheel */}
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="drop-shadow-[0_6px_14px_rgba(0,0,0,0.85)]"
        >
          {/* Outer ink-black ring & electric blue rim */}
          <circle cx={cx} cy={cy} r={outerR + 4} fill="#07090f" stroke="#38bdf8" strokeWidth="2.5" />

          {THUNDER_BREATHING_FORMS.map((form, i) => {
            const a0 = startOffset + i * sliceAngle;
            const a1 = a0 + sliceAngle;
            const midA = (a0 + a1) * 0.5;

            const x0 = cx + Math.cos(a0) * outerR;
            const y0 = cy + Math.sin(a0) * outerR;
            const x1 = cx + Math.cos(a1) * outerR;
            const y1 = cy + Math.sin(a1) * outerR;
            const ix1 = cx + Math.cos(a1) * innerR;
            const iy1 = cy + Math.sin(a1) * innerR;
            const ix0 = cx + Math.cos(a0) * innerR;
            const iy0 = cy + Math.sin(a0) * innerR;

            const pathD = [
              `M ${x0.toFixed(1)} ${y0.toFixed(1)}`,
              `A ${outerR} ${outerR} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`,
              `L ${ix1.toFixed(1)} ${iy1.toFixed(1)}`,
              `A ${innerR} ${innerR} 0 0 0 ${ix0.toFixed(1)} ${iy0.toFixed(1)}`,
              'Z',
            ].join(' ');

            const unlocked = isThunderFormUnlocked(form, attributes);
            const cd = cooldowns[form.index] || 0;
            const isHovered = hoveredIndex === form.index;
            const canCast = unlocked && cd <= 0.05 && breathPercent >= form.breathCost;

            const fill = isHovered
              ? unlocked
                ? '#facc15'
                : '#475569'
              : !unlocked
              ? '#151924'
              : cd > 0.05
              ? '#1e293b'
              : canCast
              ? '#172554'
              : '#1e1b2e';

            const stroke = isHovered ? '#38bdf8' : '#07090f';
            const textR = (outerR + innerR) * 0.54;
            const tx = cx + Math.cos(midA) * textR;
            const ty = cy + Math.sin(midA) * textR;

            return (
              <g key={form.index}>
                <path
                  d={pathD}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={isHovered ? 3 : 2}
                />
                <text
                  x={tx}
                  y={ty - 4}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize="12"
                  fontWeight="900"
                  fill={isHovered ? '#07090f' : unlocked ? '#fef08a' : '#64748b'}
                >
                  {unlocked ? `${form.index}ª` : '🔒'}
                </text>
                <text
                  x={tx}
                  y={ty + 10}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize="7.5"
                  fontWeight="800"
                  fill={isHovered ? '#07090f' : unlocked ? '#bae6fd' : '#475569'}
                >
                  {cd > 0.05 ? `${cd.toFixed(0)}s` : form.kanji}
                </text>
              </g>
            );
          })}

          {/* Center Cancel Hub */}
          <circle
            cx={cx}
            cy={cy}
            r={innerR - 2}
            fill="#0b1020"
            stroke={hoveredIndex === null ? '#facc15' : '#38bdf8'}
            strokeWidth="2.5"
          />
          <text
            x={cx}
            y={cy - 5}
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize="11"
            fontWeight="900"
            fill="#fde047"
          >
            {hoveredForm ? `${hoveredForm.index}ª` : '雷'}
          </text>
          <text
            x={cx}
            y={cy + 10}
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize="7.5"
            fontWeight="800"
            fill="#e2e8f0"
          >
            {hoveredForm ? (hoveredUnlocked ? 'SOLTAR' : 'BLOQ.') : 'CANCELAR'}
          </text>

          {/* Drag vector indicator dot */}
          <circle
            cx={cx + dragVector.x * 34}
            cy={cy + dragVector.y * 34}
            r="5"
            fill="#fef08a"
            stroke="#07090f"
            strokeWidth="2"
          />
        </svg>
      </div>
    </div>
  );
});

// ============================================================================
// 2. PC COMPACT 10-FORM THUNDER SKILL STRIP (KEYS 1..9 & 0)
// ============================================================================
interface ThunderPcSkillBarProps {
  attributes: Record<AttributeKey, AttributeProgress>;
  breathPercent: number;
  cooldowns: Record<number, number>;
  activeFormIndex: number | null;
  onTriggerForm: (formIndex: number) => void;
}

export const ThunderPcSkillBar: React.FC<ThunderPcSkillBarProps> = React.memo(({
  attributes,
  breathPercent,
  cooldowns,
  activeFormIndex,
  onTriggerForm,
}) => {
  return (
    <div
      data-ui-modal="true"
      className="pointer-events-auto flex items-center gap-1 px-1.5 py-1 bg-[#0b0f19]/95 border-2 border-[#facc15] shadow-[3px_3px_0_#07090f]"
    >
      <div className="px-1.5 py-0.5 bg-[#0284c7] border border-[#07090f] text-[9px] font-black text-[#fef08a] tracking-wider hidden sm:block">
        ⚡ TROVÃO
      </div>
      {THUNDER_BREATHING_FORMS.map((form) => {
        const unlocked = isThunderFormUnlocked(form, attributes);
        const cd = cooldowns[form.index] || 0;
        const canAfford = breathPercent >= form.breathCost;
        const isActive = activeFormIndex === form.index;
        return (
          <button
            key={form.index}
            type="button"
            title={
              unlocked
                ? `[${form.pcKey}] ${form.index}ª Forma: ${form.name} (Fôlego ${form.breathCost}% · Recarga ${form.cooldownSec}s)`
                : `[${form.pcKey}] ${form.index}ª Forma Trancada — Requisitos: ${formatThunderFormRequirements(
                    form,
                    attributes
                  )}`
            }
            onClick={() => onTriggerForm(form.index)}
            className={`relative w-8 h-9 sm:w-9 sm:h-10 border flex flex-col items-center justify-center leading-none cursor-pointer transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-[#C5A059] focus-visible:outline-offset-1 ${
              isActive
                ? 'bg-[#facc15] border-[#38bdf8] text-[#07090f]'
                : !unlocked
                ? 'bg-[#141824] border-[#334155] text-[#64748b]'
                : cd > 0.05
                ? 'bg-[#1e293b] border-[#0284c7] text-[#94a3b8]'
                : canAfford
                ? 'bg-[#13203d] border-[#facc15] text-[#fef08a] hover:bg-[#1e3a8a]'
                : 'bg-[#1f1b2e] border-[#78716c] text-[#cbd5e1]'
            }`}
          >
            <span className="absolute top-0.5 left-1 text-[8px] font-black font-mono-tabular opacity-90">
              {form.pcKey}
            </span>
            <span className="text-[10px] font-black font-mono-tabular mt-1.5">
              {!unlocked ? '🔒' : cd > 0.05 ? `${Math.ceil(cd)}s` : `${form.index}ª`}
            </span>
            <span className="text-[7px] font-bold font-mono-tabular text-[#7dd3fc] truncate max-w-[30px]">
              {unlocked ? `${form.breathCost}%` : 'Req'}
            </span>
          </button>
        );
      })}
    </div>
  );
});

// ============================================================================
// 3. COMPACT ON-SCREEN TRIAL PROGRESS TRACKER (DURING TRIALS 1..5)
// ============================================================================
interface ThunderTrialTrackerProps {
  progress: ThunderMasterProgress;
  onDismiss?: () => void;
}

export const ThunderTrialTracker: React.FC<ThunderTrialTrackerProps> = React.memo(({
  progress,
  onDismiss,
}) => {
  if (!progress.paidAdmission || progress.currentStage < 1 || progress.currentStage > 5) {
    return null;
  }
  const meta = THUNDER_TRIAL_METAS[progress.currentStage - 1];
  if (!meta) return null;
  const curVal = getTrialCurrentValue(progress, progress.currentStage);
  const done = curVal >= meta.target;
  const pct = Math.min(100, Math.round((curVal / Math.max(1, meta.target)) * 100));

  return (
    <div data-ui-modal="true" className="pointer-events-auto w-[260px] sm:w-[300px]">
      <div className="bg-[#0b1020]/95 border-2 border-[#facc15] shadow-[3px_3px_0_#07090f] px-2.5 py-1.5 text-[#f8fafc]">
        <div className="flex items-center justify-between gap-2 text-[9px] font-black uppercase tracking-wider">
          <span className="text-[#fde047] truncate">
            ⚡ Treino do Trovão ({progress.currentStage}/5)
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="font-mono-tabular text-[#7dd3fc]">
              {curVal}/{meta.target} {meta.unitLabel}
            </span>
            {onDismiss && (
              <button
                type="button"
                onClick={onDismiss}
                aria-label="Fechar"
                title="Fechar pop-up"
                className="px-1 py-0.2 bg-[#8B1E24] hover:bg-[#a6262d] text-[#f8fafc] border border-[#07090f] text-[9px] font-black leading-none cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C5A059] focus-visible:outline-offset-1"
              >
                ✕
              </button>
            )}
          </div>
        </div>
        <div className="text-[10px] font-bold text-[#e2e8f0] truncate mt-0.5">
          {done
            ? '✓ Provação concluída! Fale com Mestre Jigoro [F] no cume!'
            : progress.currentStage === 4
            ? progress.reachedMountainBase
              ? 'Base alcançada! Agora SUBA até o cume do Monte Raikō!'
              : 'DESÇA até o pórtico da Base do Monte Raikō!'
            : meta.shortLabel}
        </div>
        <div className="w-full h-1.5 bg-[#1e293b] border border-[#07090f] mt-1">
          <div
            className={`h-full origin-left ${done ? 'bg-[#34d399]' : 'bg-[#facc15]'}`}
            style={{ transform: `scaleX(${pct / 100})` }}
          />
        </div>
      </div>
    </div>
  );
});

// ============================================================================
// 4. MESTRE JIGORO DIALOGUE & TRAINING MODAL
// ============================================================================
interface ThunderMasterModalProps {
  open: boolean;
  onClose: () => void;
  coins: number;
  hornQty: number;
  progress: ThunderMasterProgress;
  learnedThunder: boolean;
  otherLearnedCount?: number;
  attributes: Record<AttributeKey, AttributeProgress>;
  onPayAdmission: () => boolean;
  onAdvanceTrial: () => void;
  onCompleteAndLearnThunder: () => void;
  ruinHintRevealed?: boolean;
  ruinDiscovered?: boolean;
  onAskAboutOniNests?: () => void;
}

export const ThunderMasterModal: React.FC<ThunderMasterModalProps> = React.memo(({
  open,
  onClose,
  coins,
  hornQty,
  progress,
  learnedThunder,
  otherLearnedCount = 0,
  attributes,
  onPayAdmission,
  onAdvanceTrial,
  onCompleteAndLearnThunder,
  ruinHintRevealed = false,
  ruinDiscovered = false,
  onAskAboutOniNests,
}) => {
  const windowState = useManagedWindow({
    id: 'world_thunder_master',
    title: 'Mestre Jigoro — Monte do Trovão',
    preferredWidth: 560,
    preferredHeight: 680,
    onClose,
    isOpen: open,
  });

  if (!open) return null;

  const scaledAdmission = computeScaledBreathingAdmission(
    THUNDER_ADMISSION_MON,
    THUNDER_ADMISSION_HORNS,
    otherLearnedCount
  );
  const canAffordAdmission =
    coins >= scaledAdmission.mon && hornQty >= scaledAdmission.horns;
  const activeMeta =
    progress.currentStage >= 1 && progress.currentStage <= 5
      ? THUNDER_TRIAL_METAS[progress.currentStage - 1]
      : null;
  const activeVal = activeMeta ? getTrialCurrentValue(progress, progress.currentStage) : 0;
  const trialReady = isCurrentTrialComplete(progress);

  return (
    <ManagedWindowPortal isOpen={open} windowState={windowState}>
      <div className="washi-surface woodblock-panel-gold w-full h-full overflow-y-auto p-4 text-[#121316] space-y-3">
        {/* Header */}
        <div className="flex items-start justify-between gap-2 border-b-2 border-[#121316] pb-2">
          <div>
            <div className="text-[10px] font-black uppercase tracking-widest text-[#0284c7]">
              Monte do Trovão (Monte Raikō) · Antigo Hashira
            </div>
            <h3 className="font-display text-base sm:text-lg font-black text-[#121316]">
              ⚡ Mestre Jigoro Kuwajima — Respiração do Trovão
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

        {/* STAGE 0: Admission Payment (2000 Mon + 25 Oni Horns) */}
        {!learnedThunder && !progress.paidAdmission && (
          <div className="space-y-3">
            <div className="bg-[#121316] text-[#FEF9C3] border-2 border-[#facc15] p-3 text-xs leading-relaxed">
              &ldquo;Você subiu até o topo do Monte Raikō em busca da{' '}
              <strong className="text-[#38bdf8]">Respiração do Trovão</strong>? Apenas quem
              sobreviveu aos Onis e provou sua determinação merece meu ensino. Traga{' '}
              <strong className="text-[#fde047]">{scaledAdmission.mon.toLocaleString('pt-BR')} Mon</strong> e{' '}
              <strong className="text-[#fde047]">{scaledAdmission.horns} Chifres de Oni</strong> — depois disso,
              passará pelas minhas 5 provações implacáveis!&rdquo;
              {otherLearnedCount > 0 && (
                <div className="mt-1.5 text-[10px] font-bold text-[#38bdf8]">
                  ✦ Custo elevado: por já dominar {otherLearnedCount} respiração, dominar outro estilo exige esforço e tributo maiores.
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
                  Taxa de Treinamento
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
                  Chifres de Oni (40% drop)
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
                  ? 'bg-[#facc15] hover:bg-[#fde047] text-[#121316] cursor-pointer'
                  : 'bg-[#d6cbb5] text-[#121316]/55 cursor-not-allowed'
              }`}
            >
              {canAffordAdmission
                ? `⚡ Pagar ${scaledAdmission.mon} Mon + ${scaledAdmission.horns} Chifres e Iniciar as 5 Provações`
                : `Reúna ${scaledAdmission.mon} Mon e ${scaledAdmission.horns} Chifres de Oni para iniciar`}
            </button>
          </div>
        )}

        {/* STAGES 1..5: Sequential Trials */}
        {!learnedThunder && progress.paidAdmission && activeMeta && (
          <div className="space-y-3">
            <div className="bg-[#121316] text-[#FEF9C3] border-2 border-[#38bdf8] p-3 text-xs leading-relaxed">
              &ldquo;{activeMeta.masterQuote}&rdquo;
            </div>

            <div className="bg-[#F5EFE2] border-2 border-[#121316] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black text-[#8B1E24]">{activeMeta.title}</span>
                <span className="font-mono-tabular text-xs font-black text-[#0284c7]">
                  {activeVal} / {activeMeta.target} {activeMeta.unitLabel}
                </span>
              </div>
              <p className="text-[11px] text-[#1B263B]">{activeMeta.description}</p>
              <div className="w-full h-3 bg-[#121316] border border-[#121316]">
                <div
                  className={`h-full origin-left ${trialReady ? 'bg-[#16a34a]' : 'bg-[#eab308]'}`}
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
                    className="woodblock-btn w-full py-2 bg-[#facc15] hover:bg-[#fde047] text-[#121316] text-xs font-black cursor-pointer"
                  >
                    ✓ Concluir {progress.currentStage}ª Provação e Receber a{' '}
                    {progress.currentStage + 1}ª Provação
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onCompleteAndLearnThunder}
                    className="woodblock-btn w-full py-2.5 bg-[#0284c7] hover:bg-[#0ea5e9] text-[#FEF9C3] text-xs sm:text-sm font-black cursor-pointer"
                  >
                    ⚡ Concluir Treino e Aprender a Respiração do Trovão!
                  </button>
                )
              ) : (
                <div className="text-[11px] font-bold text-[#1B263B] text-center pt-1">
                  Complete esta provação e retorne ao Mestre Jigoro para avançar.
                </div>
              )}
            </div>

            {/* 5-Trial Checklist */}
            <div className="space-y-1">
              <div className="text-[10px] font-black uppercase tracking-wider text-[#1B263B]">
                Ordem das 5 Provações do Trovão
              </div>
              {THUNDER_TRIAL_METAS.map((tm) => {
                const isDone = progress.currentStage > tm.stage;
                const isCur = progress.currentStage === tm.stage;
                return (
                  <div
                    key={tm.stage}
                    className={`px-2.5 py-1.5 border text-[11px] font-bold flex items-center justify-between ${
                      isDone
                        ? 'bg-[#DCFCE7] border-[#166534] text-[#14532D]'
                        : isCur
                        ? 'bg-[#FEF9C3] border-[#121316] text-[#121316]'
                        : 'bg-[#E6DCC8]/60 border-[#121316]/30 text-[#1B263B]/65'
                    }`}
                  >
                    <span>
                      {isDone ? '✓' : isCur ? '▶' : '○'} {tm.stage}. {tm.shortLabel}
                    </span>
                    <span className="font-mono-tabular text-[10px]">
                      {isDone
                        ? 'Concluída'
                        : isCur
                        ? `${activeVal}/${tm.target}`
                        : `0/${tm.target}`}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* STAGE 6: Already Mastered / Learned Thunder Breathing */}
        {learnedThunder && (
          <div className="space-y-2.5">
            <div className="bg-[#121316] text-[#FEF9C3] border-2 border-[#facc15] p-3 text-xs leading-relaxed">
              &ldquo;Esplêndido, meu discípulo! A{' '}
              <strong className="text-[#fde047]">Respiração do Trovão</strong> agora corre em seu
              sangue. Aperfeiçoe seus atributos para despertar todas as 10 Formas — no PC pressione{' '}
              <strong className="text-[#38bdf8]">1 a 9 e 0</strong>; no celular,{' '}
              <strong className="text-[#38bdf8]">segure o botão de Ataque</strong> e deslize na
              roleta central!&rdquo;
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-[260px] overflow-y-auto pr-1">
              {THUNDER_BREATHING_FORMS.map((form) => {
                const unlocked = isThunderFormUnlocked(form, attributes);
                return (
                  <div
                    key={form.index}
                    className={`p-2 border-2 text-[10px] ${
                      unlocked
                        ? 'bg-[#FEF9C3] border-[#121316] text-[#121316]'
                        : 'bg-[#E6DCC8]/80 border-[#121316]/40 text-[#1B263B]/75'
                    }`}
                  >
                    <div className="font-black flex items-center justify-between gap-1">
                      <span className="truncate">
                        [{form.pcKey}] {form.index}ª {form.shortName}
                      </span>
                      <span className={unlocked ? 'text-[#0284c7]' : 'text-[#8B1E24]'}>
                        {unlocked ? '✓' : '🔒'}
                      </span>
                    </div>
                    <div className="text-[9px] font-bold mt-0.5">
                      {unlocked
                        ? `Fôlego ${form.breathCost}% · Recarga ${form.cooldownSec}s`
                        : formatThunderFormRequirements(form, attributes)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* RUÍNA RAIKO / ONI NESTS DIALOGUE OPTION */}
        {onAskAboutOniNests && (
          <div className="border-2 border-[#121316] bg-[#E6DCC8] p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[11px] font-black uppercase tracking-wider text-[#8B1E24]">
                Rumores de Ninhos de Onis
              </div>
              <span className="text-[10px] font-extrabold text-[#1B263B]">
                {ruinDiscovered
                  ? 'Ruína Descoberta'
                  : ruinHintRevealed
                  ? 'Área Marcada no Mapa'
                  : 'Sem Pista'}
              </span>
            </div>

            {ruinDiscovered ? (
              <div className="bg-[#121316] text-[#FEF9C3] border border-[#C5A059] p-2.5 text-[11px] leading-relaxed">
                &ldquo;Você localizou as cavernas ocultas além desta montanha — a{' '}
                <strong className="text-[#facc15]">Ruína Raiko</strong> (1 km ao norte) e a{' '}
                <strong className="text-[#facc15]">Ruína Narukami</strong> (800m a noroeste). A aura de cada
                caverna muda de rank a cada 10 minutos, e os Onis e baús se regeneram a cada 5 minutos!&rdquo;
              </div>
            ) : ruinHintRevealed ? (
              <div className="bg-[#121316] text-[#FEF9C3] border border-[#f87171] p-2.5 text-[11px] leading-relaxed">
                &ldquo;Há dois ninhos subterrâneos ocultos além do Monte Raikō: a{' '}
                <strong className="text-[#fca5a5]">Ruína Raiko</strong> cerca de{' '}
                <strong className="text-[#fde047]">1 km ao norte</strong> e a{' '}
                <strong className="text-[#fca5a5]">Ruína Narukami</strong> cerca de{' '}
                <strong className="text-[#fde047]">800 metros a noroeste</strong>. Siga a bússola rumo às
                áreas marcadas no seu mapa regional.&rdquo;
              </div>
            ) : (
              <p className="text-[11px] text-[#1B263B] leading-snug">
                Pergunte ao antigo Hashira sobre a Ruína Raiko (1 km ao norte) e a Ruína Narukami (800m a noroeste).
              </p>
            )}

            {!ruinDiscovered && (
              <button
                type="button"
                onClick={onAskAboutOniNests}
                className="woodblock-btn w-full py-2 bg-[#8B1E24] hover:bg-[#a1262d] text-[#E6DCC8] text-xs font-extrabold cursor-pointer"
              >
                {ruinHintRevealed
                  ? 'Reconfirmar Ruína Raiko (1 km N) e Ruína Narukami (800m NO)'
                  : 'Perguntar sobre as Ruínas Raiko (1 km N) e Narukami (800m NO)'}
              </button>
            )}
          </div>
        )}
      </div>
    </ManagedWindowPortal>
  );
});
