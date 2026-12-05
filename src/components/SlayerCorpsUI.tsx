import React, { useEffect, useState } from 'react';
import {
  FINAL_SELECTION_BOSS_POWER,
  FINAL_SELECTION_REQUIRED_ONIS,
  getNextSlayerRankMeta,
  getSlayerRankMeta,
  SLAYER_CORPS_RANKS,
  SlayerCorpsState,
} from '../utils/slayerCorpsSystem';
import { formatCountdownMs } from '../utils/raikoRuinSystem';
import { ManagedWindowPortal, useManagedWindow } from '../utils/windowManager';

// ============================================================================
// 1. COMPACT FINAL SELECTION EXAM TRACKER HUD
// ============================================================================
export interface FinalSelectionGuideHudRefs {
  arrowBoxEl: HTMLSpanElement | null;
  arrowEl: HTMLSpanElement | null;
  targetLabelEl: HTMLSpanElement | null;
  distanceEl: HTMLSpanElement | null;
  cardinalEl: HTMLSpanElement | null;
}

interface FinalSelectionTrackerProps {
  state: SlayerCorpsState;
  guideHudRefs?: React.MutableRefObject<FinalSelectionGuideHudRefs>;
  onDismiss?: () => void;
}

export const FinalSelectionTracker: React.FC<FinalSelectionTrackerProps> = React.memo(({
  state,
  guideHudRefs,
  onDismiss,
}) => {
  if (
    state.finalSelectionStage !== 'in_progress' &&
    state.finalSelectionStage !== 'return_to_girls'
  ) {
    return null;
  }

  const isReturnPhase = state.finalSelectionStage === 'return_to_girls';
  const isBossHuntPhase =
    !isReturnPhase &&
    state.examOnisEliminated >= FINAL_SELECTION_REQUIRED_ONIS &&
    !state.examBossDefeated;
  const oniPct = Math.min(
    100,
    Math.round((state.examOnisEliminated / FINAL_SELECTION_REQUIRED_ONIS) * 100)
  );

  return (
    <div
      data-ui-modal="true"
      className={`pointer-events-auto px-2.5 py-2 text-left max-w-[262px] shadow-lg border-2 ${
        isBossHuntPhase
          ? 'bg-[#22090d]/95 border-[#ef4444]'
          : isReturnPhase
          ? 'bg-[#081f18]/95 border-[#34d399]'
          : 'bg-[#170b24]/95 border-[#a855f7]'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={`text-[9px] font-black uppercase tracking-wider truncate ${
            isBossHuntPhase
              ? 'text-[#fca5a5]'
              : isReturnPhase
              ? 'text-[#6ee7b7]'
              : 'text-[#d8b4fe]'
          }`}
        >
          {isBossHuntPhase
            ? 'Seleção Final · Caça ao Chefe'
            : 'Seleção Final · Glicínias'}
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="font-mono-tabular text-[10px] font-black text-[#f3e8ff]">
            {isReturnPhase
              ? 'PRONTO'
              : `${state.examOnisEliminated}/${FINAL_SELECTION_REQUIRED_ONIS}`}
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

      {/* Live Directional Guiding Arrow Row (60fps DOM-ref updated, zero re-renders) */}
      {guideHudRefs && (
        <div
          className={`mt-1.5 px-2 py-1.5 border flex items-center gap-2 ${
            isBossHuntPhase
              ? 'bg-[#3b0a10]/95 border-[#f87171]'
              : isReturnPhase
              ? 'bg-[#0b2e23]/95 border-[#34d399]'
              : 'bg-[#241038]/95 border-[#c084fc]'
          }`}
        >
          <span
            ref={(el) => {
              guideHudRefs.current.arrowBoxEl = el;
            }}
            className="inline-flex items-center justify-center w-7 h-7 bg-[#0c0a12] border border-[#facc15] shrink-0"
            style={{
              color: isBossHuntPhase ? '#ef4444' : isReturnPhase ? '#34d399' : '#e879f9',
            }}
          >
            <span
              ref={(el) => {
                guideHudRefs.current.arrowEl = el;
              }}
              className="inline-block text-base font-black leading-none"
              style={{ transform: 'rotate(0deg)' }}
            >
              ▲
            </span>
          </span>
          <div className="min-w-0 leading-tight flex-1">
            <div className="text-[9px] font-black uppercase tracking-wide text-[#facc15] truncate">
              <span
                ref={(el) => {
                  guideHudRefs.current.targetLabelEl = el;
                }}
              >
                {isBossHuntPhase
                  ? 'Chefe Oni Gigante'
                  : isReturnPhase
                  ? 'Garotas da Seleção'
                  : 'Oni do Exame'}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-[10.5px] font-mono-tabular font-extrabold text-[#f8fafc]">
              <span
                ref={(el) => {
                  guideHudRefs.current.distanceEl = el;
                }}
              >
                -- m
              </span>
              <span className="text-[#c5a059]">·</span>
              <span
                ref={(el) => {
                  guideHudRefs.current.cardinalEl = el;
                }}
                className="text-[#fde047]"
              >
                Rumo L
              </span>
            </div>
          </div>
        </div>
      )}

      {isReturnPhase ? (
        <div className="mt-1.5 space-y-0.5">
          <div className="text-[11px] font-black text-[#34d399] leading-tight">
            ✓ Exame Cumprido! Retorne às duas garotinhas
          </div>
          <div className="text-[9px] font-bold text-[#d1fae5]">
            Siga a seta verde de volta ao pátio de glicínias e converse [F] para receber suas recompensas.
          </div>
        </div>
      ) : (
        <div className="mt-1.5 space-y-1.5">
          <div>
            <div className="flex items-center justify-between text-[10px] font-bold text-[#f3e8ff]">
              <span>Onis da Floresta</span>
              <span className="font-mono-tabular">
                {state.examOnisEliminated} / {FINAL_SELECTION_REQUIRED_ONIS}
              </span>
            </div>
            <div className="w-full h-1.5 bg-[#09040f] border border-[#a855f7]/50 mt-0.5">
              <div
                className={`h-full origin-left ${
                  state.examOnisEliminated >= FINAL_SELECTION_REQUIRED_ONIS
                    ? 'bg-[#34d399]'
                    : 'bg-[#a855f7]'
                }`}
                style={{ transform: `scaleX(${oniPct / 100})` }}
              />
            </div>
          </div>

          <div className="flex items-center justify-between text-[10px] font-bold">
            <span className={isBossHuntPhase ? 'text-[#fef08a] font-black' : 'text-[#fca5a5]'}>
              {isBossHuntPhase ? '🎯 ' : ''}Oni Chefe Gigante (
              {FINAL_SELECTION_BOSS_POWER.toLocaleString('pt-BR')})
            </span>
            <span
              className={`font-mono-tabular font-black ${
                state.examBossDefeated ? 'text-[#34d399]' : 'text-[#f87171]'
              }`}
            >
              {state.examBossDefeated ? '1 / 1 ✓' : '0 / 1'}
            </span>
          </div>

          <div className="text-[9px] font-semibold text-[#d8b4fe]/85 leading-tight border-t border-[#a855f7]/30 pt-1">
            {isBossHuntPhase
              ? '20/20 Onis eliminados! Siga a seta vermelha e o pilar rubro até o Chefe Gigante.'
              : 'Atenção: morrer encerra o exame e envia de volta ao seu spawn.'}
          </div>
        </div>
      )}
    </div>
  );
});

// ============================================================================
// 2. TWIN GUIDE GIRLS MODAL (FINAL SELECTION ENTRY & GRADUATION)
// ============================================================================
interface FinalSelectionModalProps {
  open: boolean;
  onClose: () => void;
  state: SlayerCorpsState;
  onStartExam: () => void;
  onCompleteExamAndClaimRewards: () => void;
}

export const FinalSelectionModal: React.FC<FinalSelectionModalProps> = React.memo(({
  open,
  onClose,
  state,
  onStartExam,
  onCompleteExamAndClaimRewards,
}) => {
  const windowState = useManagedWindow({
    id: 'world_final_selection_modal',
    title: 'Seleção Final — As Duas Guias das Glicínias',
    preferredWidth: 540,
    preferredHeight: 540,
    onClose,
    isOpen: open,
  });

  if (!open) return null;

  const currentRank = getSlayerRankMeta(state.isSlayerMember, state.contributionPoints);

  return (
    <ManagedWindowPortal isOpen={open} windowState={windowState}>
      <div className="washi-surface woodblock-panel w-full h-full overflow-y-auto p-4 text-[#121316] space-y-3">
        <div className="flex items-start justify-between gap-2 border-b-2 border-[#121316] pb-2">
          <div>
            <div className="text-[10px] font-black uppercase tracking-widest text-[#6b21a8]">
              Monte Fujikasane (1,5 km Leste de Nishijin) · Seleção Final
            </div>
            <h3 className="font-display text-base sm:text-lg font-black text-[#121316]">
              Guias Gêmeas das Glicínias
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            title="Fechar"
            className="woodblock-btn px-2.5 py-1 bg-[#8B1E24] text-[#f3e8ff] text-xs font-extrabold cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[#C5A059] focus-visible:outline-offset-1"
          >
            ✕
          </button>
        </div>

        {/* STAGE: NOT STARTED */}
        {state.finalSelectionStage === 'not_started' && (
          <div className="space-y-3">
            <div className="bg-[#170b24] text-[#f3e8ff] border-2 border-[#a855f7] p-3 text-xs leading-relaxed space-y-2">
              <p>
                &ldquo;Sejam bem-vindos à <strong className="text-[#d8b4fe]">Seleção Final</strong>.
                Além deste portão estende-se uma floresta de <strong>800m × 800m</strong> cercada por
                árvores de glicínias que impedem os Onis aprisionados de escapar.&rdquo;
              </p>
              <p>
                &ldquo;Para se tornar um Caçador de Onis oficial, entre na floresta, elimine{' '}
                <strong className="text-[#fde047]">
                  {FINAL_SELECTION_REQUIRED_ONIS} Onis
                </strong>{' '}
                e derrote o{' '}
                <strong className="text-[#fca5a5]">
                  Oni Chefe Gigante ({FINAL_SELECTION_BOSS_POWER.toLocaleString('pt-BR')} de Poder)
                </strong>
                . Se morrer durante a provação, você falhará no exame e retornará ao seu ponto de spawn.&rdquo;
              </p>
            </div>

            {state.examFailedCount > 0 && (
              <div className="bg-[#FEF2F2] border-2 border-[#8B1E24] p-2.5 text-[11px] font-bold text-[#7f1d1d]">
                Tentativas anteriores falhas: {state.examFailedCount}. Você pode recomeçar o exame agora mesmo.
              </div>
            )}

            <div className="bg-[#F5EFE2] border-2 border-[#121316] p-3 text-[11px] space-y-1">
              <div className="font-black uppercase tracking-wider text-[#581c87]">
                Recompensas da Formatura
              </div>
              <div>• Roupa de Caçador (Uniforme Kisatsutai): +10 Dano · +8% Velocidade · +9% Crítico</div>
              <div>• Katana Nichirin Oficial: 40 de Dano Base + Cor de Lâmina Aleatória</div>
              <div>• Corvo Kasugai: 5 missões rotativas de ruínas a cada 10 minutos</div>
              <div>• Rank Inicial Mizunoto (+30% de XP) com evolução até Hashira (+125% de XP)</div>
            </div>

            <button
              type="button"
              onClick={onStartExam}
              className="woodblock-btn w-full py-2.5 bg-[#6b21a8] hover:bg-[#7e22ce] text-[#f3e8ff] text-xs sm:text-sm font-black cursor-pointer"
            >
              Iniciar Seleção Final e Abrir o Portão da Floresta
            </button>
          </div>
        )}

        {/* STAGE: IN PROGRESS */}
        {state.finalSelectionStage === 'in_progress' && (
          <div className="space-y-3">
            <div className="bg-[#170b24] text-[#f3e8ff] border-2 border-[#a855f7] p-3 text-xs leading-relaxed">
              &ldquo;O portão das glicínias já está aberto à sua frente (Leste). Conclua a eliminação
              dos Onis e do Oni Chefe Gigante dentro da floresta de 800m × 800m e então retorne até nós.&rdquo;
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="bg-[#F5EFE2] border-2 border-[#121316] p-2.5">
                <div className="text-[10px] font-black uppercase text-[#581c87]">
                  Onis Eliminados
                </div>
                <div className="font-mono-tabular text-base font-black text-[#121316]">
                  {state.examOnisEliminated} / {FINAL_SELECTION_REQUIRED_ONIS}
                </div>
              </div>
              <div className="bg-[#F5EFE2] border-2 border-[#121316] p-2.5">
                <div className="text-[10px] font-black uppercase text-[#991b1b]">
                  Oni Chefe (18.000)
                </div>
                <div className="font-mono-tabular text-base font-black text-[#121316]">
                  {state.examBossDefeated ? 'Derrotado ✓' : 'Vivo (0 / 1)'}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="woodblock-btn w-full py-2 bg-[#4c1d95] text-[#f3e8ff] text-xs font-black cursor-pointer"
            >
              Voltar à Floresta da Seleção Final
            </button>
          </div>
        )}

        {/* STAGE: RETURN TO GIRLS -> GRADUATION */}
        {state.finalSelectionStage === 'return_to_girls' && (
          <div className="space-y-3">
            <div className="bg-[#170b24] text-[#f3e8ff] border-2 border-[#34d399] p-3 text-xs leading-relaxed space-y-2">
              <p>
                &ldquo;Parabéns por sobreviver à <strong className="text-[#34d399]">Seleção Final</strong>!
                Você derrotou os {FINAL_SELECTION_REQUIRED_ONIS} Onis e abateu o temível Oni Chefe Gigante.&rdquo;
              </p>
              <p>
                &ldquo;A partir de hoje, você integra oficialmente o Corpo de Caçadores de Onis no
                rank <strong className="text-[#93c5fd]">Mizunoto (+30% de XP)</strong>. Receba seu
                uniforme, sua Katana Nichirin e seu Corvo Kasugai!&rdquo;
              </p>
            </div>

            <div className="bg-[#DCFCE7] border-2 border-[#166534] p-3 text-[11px] font-bold text-[#14532D] space-y-1">
              <div>✓ Uniforme Kisatsutai (+10 Dano · +8% Velocidade · +9% Crítico)</div>
              <div>✓ Katana Nichirin (40 Dano Base · Cor da Lâmina sorteada ao empunhar)</div>
              <div>✓ Corvo Kasugai (Chame a qualquer hora para 5 missões de ruínas)</div>
              <div>✓ Rank Mizunoto desbloqueado (+30% XP em todo ganho de experiência)</div>
            </div>

            <button
              type="button"
              onClick={onCompleteExamAndClaimRewards}
              className="woodblock-btn w-full py-2.5 bg-[#15803d] hover:bg-[#16a34a] text-[#f0fdf4] text-xs sm:text-sm font-black cursor-pointer"
            >
              Concluir Seleção Final e Receber Todas as Recompensas
            </button>
          </div>
        )}

        {/* STAGE: COMPLETED */}
        {state.finalSelectionStage === 'completed' && (
          <div className="space-y-3">
            <div className="bg-[#170b24] text-[#f3e8ff] border-2 border-[#a855f7] p-3 text-xs leading-relaxed">
              &ldquo;Que a proteção das glicínias acompanhe sua lâmina, Caçador{' '}
              <strong style={{ color: currentRank.colorHex }}>
                {currentRank.name} ({currentRank.kanji})
              </strong>
              . Chame seu Corvo Kasugai sempre que desejar novas missões de ruínas para acumular
              Pontos de Contribuição rumo ao posto de Hashira.&rdquo;
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-[#F5EFE2] border-2 border-[#121316] p-2.5">
                <div className="text-[10px] font-black uppercase text-[#581c87]">Rank Atual</div>
                <div className="font-black text-sm text-[#121316]">
                  {currentRank.name} ({currentRank.kanji}) · +{currentRank.xpBonusPct}% XP
                </div>
              </div>
              <div className="bg-[#F5EFE2] border-2 border-[#121316] p-2.5">
                <div className="text-[10px] font-black uppercase text-[#581c87]">
                  Cor da Nichirin
                </div>
                <div className="font-black text-sm text-[#121316] flex items-center gap-1.5">
                  {state.nichirinBladeColorHex && (
                    <span
                      className="inline-block w-3 h-3 border border-[#121316]"
                      style={{ backgroundColor: state.nichirinBladeColorHex }}
                    />
                  )}
                  <span className="truncate">{state.nichirinBladeColorName || 'Nichirin'}</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </ManagedWindowPortal>
  );
});

// ============================================================================
// 3. KASUGAI CROW MISSIONS & DEMON SLAYER RANK PROGRESSION PANEL
// ============================================================================
interface KasugaiCrowModalProps {
  open: boolean;
  onClose: () => void;
  state: SlayerCorpsState;
}

export const KasugaiCrowModal: React.FC<KasugaiCrowModalProps> = React.memo(({
  open,
  onClose,
  state,
}) => {
  const [nowTs, setNowTs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!open) return;
    setNowTs(Date.now());
    const id = window.setInterval(() => setNowTs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [open]);

  const windowState = useManagedWindow({
    id: 'world_kasugai_crow_modal',
    title: 'Corvo Kasugai — Missões do Corpo de Caçadores',
    preferredWidth: 600,
    preferredHeight: 640,
    onClose,
    isOpen: open,
  });

  if (!open) return null;

  const currentRank = getSlayerRankMeta(state.isSlayerMember, state.contributionPoints);
  const nextRank = getNextSlayerRankMeta(currentRank);
  const ptsIntoRank = Math.max(0, state.contributionPoints - currentRank.minPoints);
  const ptsNeeded = nextRank ? Math.max(1, nextRank.minPoints - currentRank.minPoints) : 1;
  const rankProgressPct = nextRank ? Math.min(100, Math.round((ptsIntoRank / ptsNeeded) * 100)) : 100;
  const rotationRemainingMs = Math.max(0, state.crowNextRotationAt - nowTs);

  return (
    <ManagedWindowPortal isOpen={open} windowState={windowState}>
      <div className="washi-surface woodblock-panel w-full h-full overflow-y-auto p-4 text-[#121316] space-y-3">
        {/* Header */}
        <div className="flex items-start justify-between gap-2 border-b-2 border-[#121316] pb-2">
          <div>
            <div className="text-[10px] font-black uppercase tracking-widest text-[#7f1d1d]">
              Corpo de Caçadores de Onis · Mensageiro Kasugai
            </div>
            <h3 className="font-display text-base sm:text-lg font-black text-[#121316]">
              Corvo Kasugai — Ordens de Ruína
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="woodblock-btn px-2.5 py-1 bg-[#18181b] text-[#f4f4f5] text-xs font-extrabold cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[#C5A059] focus-visible:outline-offset-1"
          >
            Dispensar Corvo
          </button>
        </div>

        {/* Rank & Contribution Summary Bar */}
        <div className="bg-[#111318] text-[#f4f4f5] border-2 border-[#3f3f46] p-3 space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <div
                className="w-9 h-9 flex items-center justify-center font-display text-lg font-black border-2"
                style={{
                  backgroundColor: currentRank.badgeBgHex,
                  borderColor: currentRank.colorHex,
                  color: currentRank.colorHex,
                }}
              >
                {currentRank.kanji}
              </div>
              <div>
                <div className="text-xs font-black tracking-wide" style={{ color: currentRank.colorHex }}>
                  Rank {currentRank.name}
                </div>
                <div className="text-[10px] text-[#cbd5e1]">{currentRank.titleFlavor}</div>
              </div>
            </div>

            <div className="text-right">
              <div className="font-mono-tabular text-sm font-black text-[#fde047]">
                +{currentRank.xpBonusPct}% XP Ativo
              </div>
              <div className="font-mono-tabular text-[10px] text-[#94a3b8]">
                {state.contributionPoints.toLocaleString('pt-BR')} pts de contribuição
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-[10px] font-bold text-[#cbd5e1] mb-1">
              <span>
                {nextRank
                  ? `Próximo Rank: ${nextRank.name} (${nextRank.kanji}) · +${nextRank.xpBonusPct}% XP`
                  : 'Patente Máxima Alcançada: Hashira (Pilar)'}
              </span>
              <span className="font-mono-tabular">
                {nextRank
                  ? `${state.contributionPoints} / ${nextRank.minPoints} pts`
                  : 'MÁXIMO'}
              </span>
            </div>
            <div className="w-full h-2.5 bg-[#09090b] border border-[#52525b]">
              <div
                className="h-full origin-left bg-[#eab308]"
                style={{ transform: `scaleX(${rankProgressPct / 100})` }}
              />
            </div>
          </div>
        </div>

        {/* 5 Rotating Ruin Missions */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-black uppercase tracking-wider text-[#121316]">
              5 Missões Atuais do Corvo (Qualquer Rank da Ruína)
            </span>
            <span className="font-mono-tabular text-[11px] font-black text-[#8B1E24]">
              Rotação em {formatCountdownMs(rotationRemainingMs)}
            </span>
          </div>

          <div className="text-[10px] font-semibold text-[#1B263B] bg-[#F5EFE2] border border-[#121316]/30 px-2.5 py-1.5">
            Conclua a ruína específica indicada abaixo derrotando o chefe interno — o rank atual da
            ruína não importa. Ao concluir, os Pontos de Contribuição são creditados automaticamente.
          </div>

          <div className="space-y-1.5">
            {state.crowMissions.map((mission, idx) => (
              <div
                key={mission.id}
                className={`p-2.5 border-2 flex items-start justify-between gap-3 ${
                  mission.completed
                    ? 'bg-[#DCFCE7] border-[#166534] text-[#14532D]'
                    : 'bg-[#FAF6EC] border-[#121316] text-[#121316]'
                }`}
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tabular text-[10px] font-black text-[#8B1E24]">
                      #{idx + 1}
                    </span>
                    <span className="text-xs font-black truncate">{mission.title}</span>
                  </div>
                  <div className="text-[10px] font-extrabold text-[#1e3a8a]">
                    Alvo: {mission.ruinLabel} (qualquer rank)
                  </div>
                  <p className="text-[10px] text-[#334155] leading-snug">{mission.briefing}</p>
                </div>

                <div className="text-right shrink-0 space-y-0.5">
                  <div className="font-mono-tabular text-xs font-black text-[#b45309]">
                    +{mission.contributionReward} pts
                  </div>
                  <div className="font-mono-tabular text-[10px] font-bold text-[#1B263B]">
                    +{mission.monReward} Mon
                  </div>
                  <div
                    className={`text-[10px] font-black uppercase ${
                      mission.completed ? 'text-[#15803d]' : 'text-[#7f1d1d]'
                    }`}
                  >
                    {mission.completed ? 'Concluída ✓' : 'Pendente'}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Full Official Demon Slayer Rank Ladder */}
        <div className="border-t-2 border-[#121316]/30 pt-2">
          <div className="text-[10px] font-black uppercase tracking-wider text-[#1B263B] mb-1.5">
            Hierarquia Oficial do Corpo de Caçadores (Bônus de XP)
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-1">
            {SLAYER_CORPS_RANKS.slice(1).map((r) => {
              const reached = state.isSlayerMember && state.contributionPoints >= r.minPoints;
              const isCur = currentRank.id === r.id;
              return (
                <div
                  key={r.id}
                  className={`px-1.5 py-1 border text-[9px] font-bold ${
                    isCur
                      ? 'bg-[#111318] text-[#fde047] border-[#eab308]'
                      : reached
                      ? 'bg-[#DCFCE7] text-[#14532D] border-[#166534]'
                      : 'bg-[#E6DCC8]/70 text-[#475569] border-[#121316]/30'
                  }`}
                >
                  <div className="font-black truncate">
                    {r.kanji} {r.name}
                  </div>
                  <div className="font-mono-tabular">
                    +{r.xpBonusPct}% XP · {r.minPoints}pt
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </ManagedWindowPortal>
  );
});
