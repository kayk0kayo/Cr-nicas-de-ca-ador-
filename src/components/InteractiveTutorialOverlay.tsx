import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Keyboard,
  SkipForward,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { ActiveQuestState } from '../types/game';
import { soundEngine } from '../utils/sound';

export interface TutorialLiveProgress {
  moved: boolean;
  cameraRotated: boolean;
  sprinted: boolean;
  jumped: boolean;
  rolled: boolean;
  attacked: boolean;
  guarded: boolean;
  breathed: boolean;
  completedFirstQuest: boolean;
  saburoDistanceMeters: number;
}

interface InteractiveTutorialOverlayProps {
  playerName: string;
  isMobileHudEnabled: boolean;
  isWakeUpCutsceneActive: boolean;
  hasCompletedTutorial: boolean;
  activeQuest: ActiveQuestState | null;
  progress: TutorialLiveProgress;
  onSetMobileHudEnabled: (enabled: boolean) => void;
  onCompleteOrSkipTutorial: (skipped: boolean) => void;
  onOpenGuide: () => void;
}

interface TutorialStepDef {
  id: string;
  phaseLabel: string;
  title: string;
  pcText: string;
  mobileText: string;
  pcKeyHint: string;
  mobileKeyHint: string;
  isDone: (p: TutorialLiveProgress, q: ActiveQuestState | null) => boolean;
}

const TUTORIAL_STEPS: TutorialStepDef[] = [
  {
    id: 'move',
    phaseLabel: 'Movimentação',
    title: 'Caminhe pela Vila Okutama',
    pcText: 'Use as teclas W, A, S, D (ou Setas) para explorar os arredores da sua casa.',
    mobileText: 'Arraste o Joystick no canto inferior esquerdo para caminhar pela vila.',
    pcKeyHint: 'W A S D',
    mobileKeyHint: 'Joystick Esq.',
    isDone: (p) => p.moved,
  },
  {
    id: 'camera',
    phaseLabel: 'Câmera',
    title: 'Gire a Câmera ao Redor',
    pcText: 'Segure e arraste o mouse para olhar em volta (aperte V se preferir Câmera Livre).',
    mobileText: 'Deslize o dedo pelo lado direito da tela para girar a visão em 360°.',
    pcKeyHint: 'Arrastar Mouse / V',
    mobileKeyHint: 'Deslizar Tela Dir.',
    isDone: (p) => p.cameraRotated,
  },
  {
    id: 'sprint_jump',
    phaseLabel: 'Agilidade',
    title: 'Corra e Salte',
    pcText: 'Pressione C para ativar Corrida e Espaço para pular obstáculos.',
    mobileText: 'Toque no botão CORRER para acelerar e em PULAR para saltar.',
    pcKeyHint: 'C + Espaço',
    mobileKeyHint: 'CORRER + PULAR',
    isDone: (p) => p.sprinted && p.jumped,
  },
  {
    id: 'roll',
    phaseLabel: 'Sobrevivência',
    title: 'Execute um Rolamento',
    pcText: 'Pressione X para rolar e esquivar com breve invencibilidade.',
    mobileText: 'Toque no botão ROLAR para esquivar de golpes inimigos.',
    pcKeyHint: 'X',
    mobileKeyHint: 'ROLAR',
    isDone: (p) => p.rolled,
  },
  {
    id: 'attack_guard',
    phaseLabel: 'Combate',
    title: 'Ataque e Erga a Guarda',
    pcText: 'Golpeie com Clique Esquerdo (ou J) e defenda segurando Z (ou Clique Direito).',
    mobileText: 'Toque em SOCAR/LEVE para golpear e em DEFESA para bloquear.',
    pcKeyHint: 'Click Esq./J + Z',
    mobileKeyHint: 'LEVE + DEFESA',
    isDone: (p) => p.attacked && p.guarded,
  },
  {
    id: 'breathe',
    phaseLabel: 'Respiração',
    title: 'Concentre seu Fôlego',
    pcText: 'Segure R por um instante para encher sua barra de Respiração e ganhar EXP.',
    mobileText: 'Segure o botão FÔLEGO por um instante para encher sua barra de Respiração.',
    pcKeyHint: 'Segurar R',
    mobileKeyHint: 'Segurar FÔLEGO',
    isDone: (p) => p.breathed,
  },
  {
    id: 'accept_saburo',
    phaseLabel: '1ª Missão',
    title: 'Fale com o Lenhador Saburo',
    pcText: 'Vá até Saburo em Vila Okutama (cristal dourado) e pressione F para aceitar a Coleta de Lenha.',
    mobileText: 'Vá até Saburo em Vila Okutama (cristal dourado) e toque em INTERAGIR para aceitar a missão.',
    pcKeyHint: 'F perto de Saburo',
    mobileKeyHint: 'INTERAGIR c/ Saburo',
    isDone: (p, q) => p.completedFirstQuest || q?.id === 'woodcutter_timber',
  },
  {
    id: 'chop_trees',
    phaseLabel: '1ª Missão',
    title: 'Corte 4 Árvores de Carvalho',
    pcText: 'Com o Machado de Lenhador equipado, aproxime-se das árvores ao redor da vila e pressione Clique Esq. ou J.',
    mobileText: 'Com o Machado de Lenhador equipado, aproxime-se das árvores ao redor da vila e toque em CORTAR.',
    pcKeyHint: 'Click Esq. / J nas árvores',
    mobileKeyHint: 'CORTAR nas árvores',
    isDone: (p, q) =>
      p.completedFirstQuest ||
      (q?.id === 'woodcutter_timber' && q.treesChopped >= q.treesRequired),
  },
  {
    id: 'turn_in_saburo',
    phaseLabel: '1ª Missão',
    title: 'Entregue a Lenha a Saburo',
    pcText: 'Volte até Saburo e pressione F para concluir sua primeira missão e receber 75 Mon + 3.500 EXP.',
    mobileText: 'Volte até Saburo e toque em INTERAGIR para concluir sua primeira missão e receber 75 Mon + 3.500 EXP.',
    pcKeyHint: 'F em Saburo',
    mobileKeyHint: 'INTERAGIR em Saburo',
    isDone: (p) => p.completedFirstQuest,
  },
];

export const InteractiveTutorialOverlay: React.FC<InteractiveTutorialOverlayProps> = ({
  playerName,
  isMobileHudEnabled,
  isWakeUpCutsceneActive,
  hasCompletedTutorial,
  activeQuest,
  progress,
  onSetMobileHudEnabled,
  onCompleteOrSkipTutorial,
  onOpenGuide,
}) => {
  const [phase, setPhase] = useState<'intro' | 'active' | 'completed'>('intro');
  const [collapsed, setCollapsed] = useState(false);
  const [currentStepIdx, setCurrentStepIdx] = useState(0);
  const prevStepIdxRef = useRef(0);

  // Reset intro phase if user re-enables tutorial from the Guide
  useEffect(() => {
    if (!hasCompletedTutorial && phase === 'completed') {
      setPhase('intro');
      setCurrentStepIdx(0);
      prevStepIdxRef.current = 0;
    }
  }, [hasCompletedTutorial, phase]);

  // Advance step monotonically as conditions are satisfied
  useEffect(() => {
    if (hasCompletedTutorial || phase !== 'active') return;
    let idx = currentStepIdx;
    while (idx < TUTORIAL_STEPS.length && TUTORIAL_STEPS[idx].isDone(progress, activeQuest)) {
      idx += 1;
    }
    if (idx !== currentStepIdx) {
      if (idx >= TUTORIAL_STEPS.length) {
        soundEngine.playLevelUp();
        setCurrentStepIdx(TUTORIAL_STEPS.length);
        setPhase('completed');
      } else {
        if (idx > prevStepIdxRef.current) {
          soundEngine.playKatanaDraw(false);
        }
        prevStepIdxRef.current = idx;
        setCurrentStepIdx(idx);
      }
    }
  }, [activeQuest, currentStepIdx, hasCompletedTutorial, phase, progress]);

  const currentStep = useMemo(() => {
    if (currentStepIdx >= TUTORIAL_STEPS.length) return TUTORIAL_STEPS[TUTORIAL_STEPS.length - 1];
    return TUTORIAL_STEPS[currentStepIdx];
  }, [currentStepIdx]);

  if (hasCompletedTutorial || isWakeUpCutsceneActive) {
    return null;
  }

  // 1. INTRO CHOICE CARD (Personalized PC / Mobile + Option to Skip Entire Tutorial)
  if (phase === 'intro') {
    return (
      <div
        data-ui-modal="true"
        className="pointer-events-auto fixed inset-0 z-[85] bg-[#0B0C10]/65 backdrop-blur-[1px] flex items-center justify-center p-3"
      >
        <div className="w-full max-w-[460px] washi-surface woodblock-panel-gold text-[#121316] overflow-hidden">
          <div className="px-4 py-3 bg-[#121316] border-b-2 border-[#C5A059] text-[#E6DCC8] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="hanko-seal px-1.5 py-0.5 text-[10px] font-black shrink-0">入門</span>
              <div className="min-w-0">
                <h2 className="font-display text-sm sm:text-base font-black text-[#E6DCC8] truncate">
                  Treinamento Inicial do Caçador
                </h2>
                <p className="text-[10px] text-[#C5A059] truncate">
                  Bem-vindo, {playerName || 'Jovem da Vila'} · Vila Okutama
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onCompleteOrSkipTutorial(true)}
              className="text-[11px] font-extrabold text-[#E6DCC8]/80 hover:text-[#C5A059] underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Pular
            </button>
          </div>

          <div className="p-4 space-y-3">
            <p className="text-xs text-[#121316]/90 leading-relaxed">
              Este tutorial rápido ensina os <strong>movimentos básicos</strong>, combate,
              concentração de respiração e acompanha você passo a passo na{' '}
              <strong>primeira missão com o Lenhador Saburo</strong>.
            </p>

            {/* Platform selector personalized to PC or Mobile */}
            <div className="bg-[#E6DCC8] border-2 border-[#121316] p-2.5 space-y-2">
              <div className="text-[10px] font-black uppercase tracking-wider text-[#1B263B]">
                Escolha seu modo de controles
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onSetMobileHudEnabled(false)}
                  className={`min-h-[44px] px-2.5 py-2 border-2 border-[#121316] flex items-center justify-center gap-1.5 text-xs font-extrabold cursor-pointer transition-colors ${
                    !isMobileHudEnabled
                      ? 'bg-[#8B1E24] text-[#E6DCC8] shadow-[2px_2px_0_#121316]'
                      : 'bg-[#F5EFE2] text-[#121316] hover:bg-[#DDD1B8]'
                  }`}
                >
                  <Keyboard className="w-4 h-4 shrink-0" />
                  <span>PC (Teclado)</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSetMobileHudEnabled(true)}
                  className={`min-h-[44px] px-2.5 py-2 border-2 border-[#121316] flex items-center justify-center gap-1.5 text-xs font-extrabold cursor-pointer transition-colors ${
                    isMobileHudEnabled
                      ? 'bg-[#8B1E24] text-[#E6DCC8] shadow-[2px_2px_0_#121316]'
                      : 'bg-[#F5EFE2] text-[#121316] hover:bg-[#DDD1B8]'
                  }`}
                >
                  <Smartphone className="w-4 h-4 shrink-0" />
                  <span>Mobile (Toque)</span>
                </button>
              </div>
              <div className="text-[11px] font-semibold text-[#1B263B]">
                {isMobileHudEnabled
                  ? 'HUD de toque ativada: instruções adaptadas para Joystick e botões na tela.'
                  : 'Modo PC ativo: instruções adaptadas para WASD, Mouse e atalhos de teclado.'}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playKatanaDraw(false);
                  setPhase('active');
                }}
                className="woodblock-btn min-h-[44px] px-4 py-2 bg-[#8B1E24] hover:bg-[#a6262d] text-[#E6DCC8] outline outline-1 outline-[#C5A059] -outline-offset-2 text-xs font-black cursor-pointer"
              >
                Iniciar Tutorial ({isMobileHudEnabled ? 'Mobile' : 'PC'})
              </button>
              <button
                type="button"
                onClick={() => onCompleteOrSkipTutorial(true)}
                className="woodblock-btn min-h-[44px] px-4 py-2 bg-[#1B263B] hover:bg-[#263654] text-[#E6DCC8] text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5 text-[#C5A059]" />
                <span>Pular Todo o Tutorial</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 2. COMPLETION CARD
  if (phase === 'completed') {
    return (
      <div
        data-ui-modal="true"
        className="pointer-events-auto fixed inset-0 z-[85] bg-[#0B0C10]/60 flex items-center justify-center p-3"
      >
        <div className="w-full max-w-[420px] washi-surface woodblock-panel-gold text-[#121316] overflow-hidden">
          <div className="px-4 py-3 bg-[#2D6A4F] border-b-2 border-[#121316] text-[#F5EFE2] flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#FDE68A] shrink-0" />
            <div>
              <h2 className="font-display text-base font-black leading-tight">
                Tutorial Concluído!
              </h2>
              <p className="text-[11px] text-[#E6DCC8]">
                Primeira missão entregue · Pronto para a Era Taishō
              </p>
            </div>
          </div>

          <div className="p-4 space-y-3">
            <p className="text-xs text-[#121316]/90 leading-relaxed">
              Você dominou os movimentos essenciais e completou a <strong>Coleta de Lenha</strong>{' '}
              com Saburo! Use suas moedas <strong>Mon</strong> na ferraria de Okutama para comprar
              sua primeira Katana e treinar no Boneco da Vila.
            </p>
            <p className="text-[11px] font-semibold text-[#1B263B]">
              Sempre que quiser revisar Respirações, Combate, Ruínas ou Modo Online, abra o{' '}
              <strong>Guia do Caçador</strong> no Menu Principal ou em Opções.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => onCompleteOrSkipTutorial(false)}
                className="woodblock-btn min-h-[44px] px-4 py-2 bg-[#8B1E24] hover:bg-[#a6262d] text-[#E6DCC8] text-xs font-black cursor-pointer"
              >
                Continuar Aventura
              </button>
              <button
                type="button"
                onClick={() => {
                  onCompleteOrSkipTutorial(false);
                  onOpenGuide();
                }}
                className="woodblock-btn min-h-[44px] px-3 py-2 bg-[#1B263B] hover:bg-[#263654] text-[#C5A059] text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Abrir Guia Completo</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 3. ACTIVE COMPACT FLOATING HUD TRACKER (Never blocks center gameplay or mobile thumb controls)
  const stepNumber = Math.min(TUTORIAL_STEPS.length, currentStepIdx + 1);
  const progressFraction = Math.min(1, currentStepIdx / TUTORIAL_STEPS.length);
  const isWoodcutterStep =
    currentStep.id === 'accept_saburo' ||
    currentStep.id === 'chop_trees' ||
    currentStep.id === 'turn_in_saburo';
  const treesChopped =
    activeQuest?.id === 'woodcutter_timber' ? activeQuest.treesChopped : 0;
  const treesRequired =
    activeQuest?.id === 'woodcutter_timber' ? activeQuest.treesRequired : 4;

  return (
    <div
      data-ui-modal="true"
      className={`pointer-events-auto fixed z-[45] left-1/2 -translate-x-1/2 ${
        isMobileHudEnabled
          ? 'top-10 w-[min(92vw,310px)]'
          : 'top-12 w-[min(92vw,372px)]'
      }`}
    >
      <div className="bg-[#121316]/94 border-2 border-[#C5A059] shadow-[0_6px_18px_rgba(0,0,0,0.68)] text-[#E6DCC8] overflow-hidden">
        {/* Compact Header Bar */}
        <div className="px-2.5 py-1.5 bg-[#1B263B] border-b border-[#C5A059]/45 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-[10px] font-black text-[#FDE68A] font-mono-tabular shrink-0">
              {stepNumber}/{TUTORIAL_STEPS.length}
            </span>
            <span className="text-[10px] font-bold text-[#C5A059] shrink-0">·</span>
            <span className="text-[11px] font-extrabold text-[#E6DCC8] truncate">
              {currentStep.phaseLabel}: {currentStep.title}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setCollapsed((prev) => !prev)}
              aria-label={collapsed ? 'Expandir tutorial' : 'Minimizar tutorial'}
              className="p-1 bg-[#121316] hover:bg-[#C5A059] hover:text-[#121316] text-[#E6DCC8] border border-[#C5A059]/60 cursor-pointer"
            >
              {collapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Thin Gold Progress Bar */}
        <div className="w-full h-1 bg-[#0B0C10]">
          <div
            className="h-full bg-[#C5A059] origin-left transition-transform duration-200 ease-out"
            style={{ transform: `scaleX(${Math.max(0.06, progressFraction)})` }}
          />
        </div>

        {!collapsed && (
          <div className="px-2.5 py-2 space-y-2">
            {/* Instruction + Platform Keycap */}
            <div className="flex items-start justify-between gap-2">
              <p className="text-[11px] leading-snug text-[#E6DCC8]/95">
                {isMobileHudEnabled ? currentStep.mobileText : currentStep.pcText}
              </p>
              <kbd className="shrink-0 px-1.5 py-0.5 bg-[#1E2430] border border-[#C5A059] text-[#FDE68A] font-mono-tabular text-[10px] font-extrabold whitespace-nowrap">
                {isMobileHudEnabled ? currentStep.mobileKeyHint : currentStep.pcKeyHint}
              </kbd>
            </div>

            {/* Sub-checklist for compound steps */}
            {currentStep.id === 'sprint_jump' && (
              <div className="flex items-center gap-3 text-[10px] font-bold">
                <span
                  className={`flex items-center gap-1 ${
                    progress.sprinted ? 'text-[#86efac]' : 'text-[#E6DCC8]/70'
                  }`}
                >
                  <Check className="w-3 h-3" />
                  {isMobileHudEnabled ? 'Correr (CORRER)' : 'Correr (C)'}
                </span>
                <span
                  className={`flex items-center gap-1 ${
                    progress.jumped ? 'text-[#86efac]' : 'text-[#E6DCC8]/70'
                  }`}
                >
                  <Check className="w-3 h-3" />
                  {isMobileHudEnabled ? 'Pular (PULAR)' : 'Pular (Espaço)'}
                </span>
              </div>
            )}

            {currentStep.id === 'attack_guard' && (
              <div className="flex items-center gap-3 text-[10px] font-bold">
                <span
                  className={`flex items-center gap-1 ${
                    progress.attacked ? 'text-[#86efac]' : 'text-[#E6DCC8]/70'
                  }`}
                >
                  <Check className="w-3 h-3" />
                  {isMobileHudEnabled ? 'Atacar (LEVE)' : 'Atacar (Click/J)'}
                </span>
                <span
                  className={`flex items-center gap-1 ${
                    progress.guarded ? 'text-[#86efac]' : 'text-[#E6DCC8]/70'
                  }`}
                >
                  <Check className="w-3 h-3" />
                  {isMobileHudEnabled ? 'Defender (DEFESA)' : 'Defender (Z/Dir.)'}
                </span>
              </div>
            )}

            {/* Live Quest Distance / Tree Progress */}
            {isWoodcutterStep && (
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10 text-[10px] font-mono-tabular">
                {currentStep.id === 'chop_trees' ? (
                  <span className="font-extrabold text-[#FDE68A]">
                    Carvalhos cortados: {treesChopped} / {treesRequired}
                  </span>
                ) : (
                  <span className="font-bold text-[#FDE68A] flex items-center gap-1">
                    <Compass className="w-3 h-3 text-[#C5A059] shrink-0" />
                    <span>
                      Saburo a {Math.max(1, Math.round(progress.saburoDistanceMeters))} m · Vila
                      Okutama
                    </span>
                  </span>
                )}
                <span className="text-[#E6DCC8]/70 font-sans">Recompensa: 75 Mon</span>
              </div>
            )}

            {/* Compact Footer Controls: Switch PC/Mobile, Open Guide, Skip Tutorial */}
            <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-white/10">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onSetMobileHudEnabled(!isMobileHudEnabled)}
                  className="px-2 py-1 bg-[#1B263B] hover:bg-[#2a3b59] border border-[#C5A059]/45 text-[10px] font-bold text-[#E6DCC8] whitespace-nowrap cursor-pointer"
                  title="Alternar instruções e HUD entre PC e Mobile"
                >
                  {isMobileHudEnabled ? 'Modo: Mobile' : 'Modo: PC'}
                </button>
                <button
                  type="button"
                  onClick={onOpenGuide}
                  className="px-2 py-1 bg-[#1B263B] hover:bg-[#2a3b59] border border-[#C5A059]/45 text-[10px] font-bold text-[#C5A059] whitespace-nowrap cursor-pointer"
                >
                  Guia
                </button>
              </div>

              <button
                type="button"
                onClick={() => onCompleteOrSkipTutorial(true)}
                className="px-2 py-1 bg-[#8B1E24] hover:bg-[#a6262d] border border-[#C5A059]/60 text-[10px] font-extrabold text-[#E6DCC8] flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <SkipForward className="w-3 h-3" />
                <span>Pular Tutorial</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
