import React, { useEffect, useState } from 'react';

export interface WorldLoadingScreenProps {
  visible: boolean;
  fadingOut: boolean;
  progress: number;
  stage: string;
  playerName: string;
}

const LOADING_TIPS: readonly string[] = [
  'Defenda no instante exato de um golpe inimigo para aparar o ataque e abrir guarda para um contra-ataque crítico.',
  'Na Vila Nishijin você encontra a Casa das Sedas com dez trajes no térreo e dez haoris exclusivos no segundo andar.',
  'As ruínas ancestrais regeneram seus Onis e tesouros automaticamente cinco minutos após serem concluídas.',
  'Ao cair da noite, Onis patrulham as estradas e matas. Acenda sua lanterna para iluminar a trilha à frente.',
  'Alterne estilos de respiração e domine novas formas treinando com os mestres nas montanhas e santuários.',
  'Use a esquiva no momento certo para escapar de investidas pesadas sem drenar toda a sua estamina.',
];

export const WorldLoadingScreen: React.FC<WorldLoadingScreenProps> = React.memo(({
  visible,
  fadingOut,
  progress,
  stage,
  playerName,
}) => {
  const [tipIndex, setTipIndex] = useState<number>(() =>
    Math.floor(Math.random() * LOADING_TIPS.length)
  );

  useEffect(() => {
    if (!visible || fadingOut) return;
    const id = window.setInterval(() => {
      setTipIndex((prev) => (prev + 1) % LOADING_TIPS.length);
    }, 3600);
    return () => window.clearInterval(id);
  }, [visible, fadingOut]);

  if (!visible) return null;

  const clampedPct = Math.max(0, Math.min(100, Math.round(progress)));

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={`Carregando mundo 3D: ${clampedPct}%`}
      className={`fixed inset-0 z-[120] flex flex-col items-center justify-center px-6 py-8 asanoha-pattern transition-opacity duration-[350ms] ease-out ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100 pointer-events-auto'
      }`}
      style={{
        backgroundColor: '#10141f',
      }}
    >
      {/* Subtle atmospheric ink vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 42%, rgba(27,38,59,0.22) 0%, rgba(12,14,20,0.86) 72%, rgba(8,10,14,0.96) 100%)',
        }}
      />

      {/* Primary centered woodblock lacquer loading panel */}
      <div className="relative z-10 w-full max-w-xl bg-[#151924] woodblock-panel-gold px-7 py-8 sm:px-10 sm:py-9 text-[#E6DCC8]">
        {/* Top crest & title row */}
        <div className="flex items-center gap-5">
          {/* Custom inline SVG Taishō blade-compass emblem */}
          <div className="relative w-14 h-14 sm:w-16 sm:h-16 shrink-0 flex items-center justify-center">
            <svg
              viewBox="0 0 64 64"
              className="w-full h-full motion-safe:animate-[spin_10s_linear_infinite]"
              aria-hidden="true"
            >
              <circle
                cx="32"
                cy="32"
                r="28"
                fill="none"
                stroke="#C5A059"
                strokeWidth="1.5"
                strokeDasharray="6 4"
                strokeOpacity="0.8"
              />
              <circle
                cx="32"
                cy="32"
                r="20"
                fill="none"
                stroke="#C5A059"
                strokeWidth="1"
                strokeOpacity="0.45"
              />
              <polygon
                points="32,4 35,12 32,10 29,12"
                fill="#C5A059"
              />
              <polygon
                points="32,60 35,52 32,54 29,52"
                fill="#C5A059"
              />
              <polygon
                points="4,32 12,29 10,32 12,35"
                fill="#C5A059"
              />
              <polygon
                points="60,32 52,29 54,32 52,35"
                fill="#C5A059"
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-8 h-8 hanko-seal flex items-center justify-center font-display text-sm font-bold leading-none">
                旅
              </div>
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-xs text-[#C5A059] tracking-wide">
              Crônicas da Era Taishō · {playerName || 'Jovem da Vila'}
            </p>
            <h2
              className="font-display text-2xl sm:text-[1.7rem] font-bold text-[#E6DCC8] leading-tight mt-0.5"
              style={{ textWrap: 'balance' }}
            >
              Adentrando o Mundo
            </h2>
          </div>
        </div>

        {/* Hairline woodblock divider */}
        <div className="my-6 h-px bg-[#C5A059]/25" />

        {/* Real staged loading progress bar & stage label */}
        <div className="space-y-2.5">
          <div className="flex items-baseline justify-between gap-4">
            <p className="text-sm text-[#E6DCC8]/90 truncate">{stage}</p>
            <span className="font-mono-tabular text-sm font-semibold text-[#C5A059] shrink-0">
              {clampedPct}%
            </span>
          </div>

          <div
            className="relative h-2.5 w-full bg-[#0c0f16] border border-[#C5A059]/45 overflow-hidden"
            role="progressbar"
            aria-valuenow={clampedPct}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full w-full origin-left transition-transform duration-200 ease-out"
              style={{
                transform: `scaleX(${clampedPct / 100})`,
                background:
                  'linear-gradient(90deg, #8B1E24 0%, #b9362b 58%, #C5A059 100%)',
              }}
            />
          </div>
        </div>

        {/* Subtle rotating travel tip (clean unboxed typography, zero pills) */}
        <div className="mt-6 pt-5 border-t border-[#E6DCC8]/12">
          <p className="text-xs sm:text-[13px] leading-relaxed text-[#E6DCC8]/75">
            <span className="text-[#C5A059] font-semibold">Dica de Viagem</span>
            <span aria-hidden="true" className="mx-2 text-[#C5A059]/50">
              ·
            </span>
            <span>{LOADING_TIPS[tipIndex]}</span>
          </p>
        </div>
      </div>
    </div>
  );
});
