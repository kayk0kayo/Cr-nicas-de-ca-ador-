import React, { useMemo, useState } from 'react';
import { OVERALL_RANK_TIERS, OverallPowerSummary } from '../types/game';

interface GeralPowerCardProps {
  summary: OverallPowerSummary;
  compact?: boolean;
}

export const GeralPowerCard: React.FC<GeralPowerCardProps> = React.memo(({ summary, compact = false }) => {
  const [showAllTiers, setShowAllTiers] = useState(false);
  const maxPillarPower = useMemo(
    () => Math.max(1, ...summary.pillars.map((p) => p.power)),
    [summary.pillars]
  );

  return (
    <div
      className={`bg-[#1B263B] border-2 border-[#121316] shadow-[3px_3px_0_#121316] text-[#E6DCC8] ${
        compact ? 'p-3 space-y-2.5' : 'p-3.5 space-y-3'
      }`}
    >
      {/* Top Row: Hanko Seal + Grade + Geral Power Score + Rank Title */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="min-w-11 px-1.5 h-11 bg-[#8B1E24] border-2 border-[#C5A059] flex flex-col items-center justify-center shrink-0 shadow-[2px_2px_0_#121316]">
            <span className="text-base font-black leading-none text-[#E6DCC8]">
              {summary.rankKanji}
            </span>
            <span className="text-[9px] font-black tracking-wider text-[#C5A059] mt-0.5">
              {summary.grade}
            </span>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#C5A059]">
                Geral · Nível de Poder
              </span>
              <span className="px-1.5 py-0.5 bg-[#121316] border border-[#C5A059]/70 text-[9px] font-mono-tabular font-bold text-[#E6DCC8]">
                Equilíbrio {summary.balancePct}%
              </span>
            </div>
            <div className="font-display text-sm sm:text-base font-black text-[#E6DCC8] truncate">
              {summary.rankName}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 font-mono-tabular">
          <div className="text-right">
            <div className="text-[9px] font-bold uppercase text-[#E6DCC8]/75">Poder Geral</div>
            <div className="text-xl sm:text-2xl font-black leading-none text-[#C5A059]">
              {summary.geralPower.toLocaleString('pt-BR')}
            </div>
          </div>
          <div className="h-8 w-[1px] bg-[#C5A059]/35" />
          <div className="text-right">
            <div className="text-[9px] font-bold uppercase text-[#E6DCC8]/75">Nível (Média)</div>
            <div className="text-sm sm:text-base font-black leading-none text-[#E6DCC8]">
              Nv.{summary.averageLevel}
            </div>
          </div>
        </div>
      </div>

      {/* Progress toward Next Rank Tier */}
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2 text-[10px] font-mono-tabular font-bold">
          <span className="text-[#E6DCC8]/85 truncate">
            {summary.nextTier
              ? `Próximo Grau: ${summary.nextTier.rankKanji} ${summary.nextTier.rankName} (${summary.nextTier.grade})`
              : 'Grau Máximo Alcançado — Ápice de Poder'}
          </span>
          <span className="text-[#C5A059] shrink-0">
            {summary.nextTier
              ? `Faltam ${summary.pointsToNextTier.toLocaleString('pt-BR')} pts (${summary.progressToNextPct}%)`
              : '100%'}
          </span>
        </div>
        <div className="w-full h-2 bg-[#121316] border border-[#C5A059]/50 overflow-hidden">
          <div
            className="h-full bg-[#C5A059] origin-left transition-transform duration-300"
            style={{ transform: `scaleX(${summary.progressToNextPct / 100})` }}
          />
        </div>
      </div>

      {/* 3 Pillars Computed from All 8 Skills */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {summary.pillars.map((pillar) => {
          const barPct = Math.min(100, Math.round((pillar.power / maxPillarPower) * 100));
          return (
            <div
              key={pillar.id}
              className="bg-[#121316]/80 border border-[#C5A059]/45 px-2.5 py-2 space-y-1"
            >
              <div className="flex items-center justify-between text-[10px] font-extrabold">
                <span className="text-[#E6DCC8]">
                  <span className="text-[#C5A059] mr-1">{pillar.kanji}</span>
                  {pillar.label}
                </span>
                <span className="font-mono-tabular text-[#C5A059]">
                  {pillar.power.toLocaleString('pt-BR')} pts
                </span>
              </div>
              <div className="w-full h-1.5 bg-[#1B263B] overflow-hidden">
                <div
                  className="h-full bg-[#8B1E24] origin-left"
                  style={{ transform: `scaleX(${barPct / 100})` }}
                />
              </div>
              <div className="flex items-center justify-between text-[9px] font-mono-tabular text-[#E6DCC8]/75">
                <span>{pillar.skillCount} habilidades</span>
                <span>Média Nv.{pillar.avgLevel}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer Insights + Expandable Rank Tiers Ladder */}
      <div className="pt-1.5 border-t border-[#C5A059]/30 flex flex-wrap items-center justify-between gap-2 text-[10px]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>
            <strong className="text-[#C5A059]">Destaque:</strong> {summary.highestSkill.name} (Nv.
            {summary.highestSkill.level})
          </span>
          <span>
            <strong className="text-[#E6DCC8]">Prioridade de Treino:</strong>{' '}
            {summary.lowestSkill.name} (Nv.{summary.lowestSkill.level})
          </span>
        </div>
        <div className="flex items-center gap-2 font-mono-tabular text-[9px] text-[#C5A059] font-bold">
          <span>
            {summary.synergyBonus > 0 &&
              `Sinergia +${summary.synergyBonus.toLocaleString('pt-BR')}`}
            {summary.synergyBonus > 0 && summary.breathingBonus > 0 && ' · '}
            {summary.breathingBonus > 0 &&
              `Respiração +${summary.breathingBonus.toLocaleString('pt-BR')}`}
          </span>
          <button
            type="button"
            onClick={() => setShowAllTiers((v) => !v)}
            className="px-1.5 py-0.5 bg-[#121316] border border-[#C5A059]/70 text-[#E6DCC8] hover:border-[#C5A059] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C5A059] focus-visible:outline-offset-1"
          >
            {showAllTiers ? 'Ocultar Graus' : `Ver Graus (${OVERALL_RANK_TIERS.length})`}
          </button>
        </div>
      </div>

      {showAllTiers && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 pt-2 border-t border-[#C5A059]/25 max-h-48 overflow-y-auto pr-0.5">
          {OVERALL_RANK_TIERS.map((tier, idx) => {
            const nextMin =
              idx < OVERALL_RANK_TIERS.length - 1 ? OVERALL_RANK_TIERS[idx + 1].minPower - 1 : null;
            const isCurrent = tier.grade === summary.grade;
            const isUnlocked = summary.geralPower >= tier.minPower;
            return (
              <div
                key={tier.grade}
                className={`px-2 py-1.5 border text-[10px] flex items-center justify-between gap-2 ${
                  isCurrent
                    ? 'bg-[#8B1E24]/85 border-[#C5A059] text-[#FFF7ED]'
                    : isUnlocked
                    ? 'bg-[#121316]/85 border-[#C5A059]/45 text-[#E6DCC8]'
                    : 'bg-[#121316]/45 border-[#E6DCC8]/15 text-[#E6DCC8]/60'
                }`}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="font-black text-[#C5A059] shrink-0">
                    {tier.rankKanji} {tier.grade}
                  </span>
                  <span className="truncate font-semibold">{tier.rankName}</span>
                </div>
                <span className="font-mono-tabular text-[9px] font-bold shrink-0 text-[#C5A059]">
                  {tier.minPower.toLocaleString('pt-BR')}
                  {nextMin !== null ? `–${nextMin.toLocaleString('pt-BR')}` : '+'}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
});

