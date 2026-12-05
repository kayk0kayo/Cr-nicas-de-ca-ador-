import React, { useRef, useState } from 'react';
import {
  applyGraphicsPresetToSettings,
  GameSettings,
  GraphicsPresetId,
  NpcDensityLevel,
  ParticleQualityLevel,
  TargetFpsLimit,
  TreeDensityLevel,
  VegetationDensityLevel,
  ViewDistanceLevel,
} from '../types/game';
import { detectDevicePerformanceProfile } from '../utils/devicePerformance';
import { soundEngine } from '../utils/sound';
import { setLowTextureQualityMode } from '../utils/textures';

interface GraphicsSettingsPanelProps {
  settings: GameSettings;
  onUpdateSettings: (updater: (prev: GameSettings) => GameSettings) => void;
  compact?: boolean;
  onNotify?: (message: string) => void;
  /** Optional: pass the active renderer's AA state inside 3D world to show an honest re-entry hint */
  activeWorldAntialias?: boolean;
}

const PRESET_OPTIONS: {
  id: Exclude<GraphicsPresetId, 'personalizado'>;
  label: string;
  desc: string;
}[] = [
  { id: 'alto', label: 'Alto', desc: '60 FPS · Visual total' },
  { id: 'medio', label: 'Médio', desc: '45 FPS · Equilibrado' },
  { id: 'baixo', label: 'Baixo', desc: '30 FPS · Mobile leve' },
  { id: 'minimo', label: 'Mínimo', desc: '30 FPS · Sem efeitos' },
  { id: 'ultra_baixo', label: 'Celular Fraco', desc: 'Ultra leve · Anti-lag' },
];

const FPS_OPTIONS: { value: TargetFpsLimit; label: string }[] = [
  { value: 24, label: '24 FPS' },
  { value: 30, label: '30 FPS' },
  { value: 45, label: '45 FPS' },
  { value: 60, label: '60 FPS' },
];

const RESOLUTION_OPTIONS: { value: number; label: string }[] = [
  { value: 0.35, label: '35%' },
  { value: 0.4, label: '40%' },
  { value: 0.5, label: '50%' },
  { value: 0.65, label: '65%' },
  { value: 0.8, label: '80%' },
  { value: 1.0, label: '100%' },
];

const VIEW_DISTANCE_OPTIONS: { value: ViewDistanceLevel; label: string }[] = [
  { value: 'ultra_baixa', label: 'M. Curta' },
  { value: 'baixa', label: 'Curta' },
  { value: 'media', label: 'Média' },
  { value: 'alta', label: 'Longa' },
];

const VEGETATION_OPTIONS: { value: VegetationDensityLevel; label: string }[] = [
  { value: 'minima', label: 'Mínima' },
  { value: 'baixa', label: 'Baixa' },
  { value: 'media', label: 'Média' },
  { value: 'alta', label: 'Alta' },
];

const TREE_DENSITY_OPTIONS: { value: TreeDensityLevel; label: string }[] = [
  { value: 'baixa', label: 'Baixa' },
  { value: 'media', label: 'Média' },
  { value: 'alta', label: 'Alta' },
];

const NPC_DENSITY_OPTIONS: { value: NpcDensityLevel; label: string }[] = [
  { value: 'baixa', label: 'Baixa' },
  { value: 'media', label: 'Média' },
  { value: 'alta', label: 'Alta' },
];

const PARTICLE_QUALITY_OPTIONS: { value: ParticleQualityLevel; label: string }[] = [
  { value: 'desligada', label: 'Desligada' },
  { value: 'baixa', label: 'Reduzida' },
  { value: 'alta', label: 'Completa' },
];

export const GraphicsSettingsPanel: React.FC<GraphicsSettingsPanelProps> = React.memo(({
  settings,
  onUpdateSettings,
  compact = false,
  onNotify,
  activeWorldAntialias,
}) => {
  const [autoDetectMsg, setAutoDetectMsg] = useState<string | null>(null);
  const soundVolume = Math.max(0, Math.min(100, Math.round(settings.soundVolume ?? 65)));
  const lastNonZeroVolumeRef = useRef<number>(soundVolume > 0 ? soundVolume : 65);
  if (soundVolume > 0) {
    lastNonZeroVolumeRef.current = soundVolume;
  }
  const cameraSensitivity = Math.max(
    1,
    Math.min(15, Math.round((Number(settings.cameraSensitivity ?? 5) || 5) * 2) / 2)
  );
  const sensitivityLabel =
    cameraSensitivity <= 3
      ? 'Baixa'
      : cameraSensitivity <= 6.5
      ? 'Padrão'
      : cameraSensitivity <= 10.5
      ? 'Alta'
      : 'Muito Alta';

  const activePreset: GraphicsPresetId = settings.graphicsPreset || 'alto';
  const resolutionScale = settings.resolutionScale ?? (settings.lowTextureQuality ? 0.8 : 1.0);
  const dynamicResolutionEnabled = Boolean(settings.dynamicResolutionEnabled);
  const targetFps: TargetFpsLimit = settings.targetFps || 60;
  const antialiasEnabled = settings.antialiasEnabled !== false;
  const simplifiedLighting = Boolean(settings.simplifiedLighting);
  const viewDistance: ViewDistanceLevel = settings.viewDistance || 'alta';
  const vegetationDensity: VegetationDensityLevel = settings.vegetationDensity || 'alta';
  const treeDensity: TreeDensityLevel = settings.treeDensity || 'alta';
  const npcDensity: NpcDensityLevel = settings.npcDensity || 'alta';
  const particleQuality: ParticleQualityLevel = settings.particleQuality || 'alta';
  const weatherParticlesEnabled = settings.weatherParticlesEnabled !== false;
  const ambientParticlesEnabled = settings.ambientParticlesEnabled !== false;
  const groundCombatVfxEnabled = settings.groundCombatVfxEnabled !== false;
  const breathingVaporEnabled = settings.breathingVaporEnabled !== false;
  const volumetricCloudsEnabled = settings.volumetricCloudsEnabled !== false;
  const foliageWindEnabled = settings.foliageWindEnabled !== false;
  const clothHairPhysicsEnabled = settings.clothHairPhysicsEnabled !== false;
  const npcBaldMode = Boolean(settings.npcBaldMode);
  const sunGlareEnabled = settings.sunGlareEnabled !== false;
  const reduceUiAnimations = Boolean(settings.reduceUiAnimations);

  const antialiasNeedsReentry =
    typeof activeWorldAntialias === 'boolean' && activeWorldAntialias !== antialiasEnabled;

  const applyPreset = (preset: Exclude<GraphicsPresetId, 'personalizado'>) => {
    onUpdateSettings((prev) => {
      const next = applyGraphicsPresetToSettings(prev, preset);
      setLowTextureQualityMode(Boolean(next.lowTextureQuality));
      return next;
    });
    const labelMap: Record<Exclude<GraphicsPresetId, 'personalizado'>, string> = {
      alto: 'Gráficos: Alto (60 FPS · Visual Completo)',
      medio: 'Gráficos: Médio (45 FPS · Equilibrado)',
      baixo: 'Gráficos: Baixo (30 FPS · Mobile Leve)',
      minimo: 'Gráficos: Mínimo (30 FPS · Máximo Desempenho)',
      ultra_baixo: 'Gráficos: Celular Fraco (Ultra Leve · Anti-Lag)',
    };
    onNotify?.(labelMap[preset]);
  };

  const handleAutoOptimizeDevice = () => {
    const profile = detectDevicePerformanceProfile();
    applyPreset(profile.recommendedPreset);
    setAutoDetectMsg(`Detectado: ${profile.tierLabel} — ${profile.summary}`);
    onNotify?.(`Auto-Otimização aplicada: ${profile.tierLabel}!`);
  };

  const patchCustom = (patch: Partial<GameSettings>) => {
    onUpdateSettings((prev) => {
      if (typeof patch.lowTextureQuality === 'boolean') {
        setLowTextureQualityMode(patch.lowTextureQuality);
      }
      return {
        ...prev,
        ...patch,
        graphicsPreset: 'personalizado',
      };
    });
  };

  const renderToggleRow = (
    title: string,
    description: string,
    checked: boolean,
    onToggle: () => void,
    disabledNote?: string
  ) => (
    <div className="flex items-center justify-between gap-2.5 py-2 border-b border-[#121316]/20 last:border-b-0">
      <div className="min-w-0">
        <div className="text-xs font-extrabold text-[#121316] leading-tight">{title}</div>
        <div className="text-[10.5px] text-[#1B263B] leading-snug mt-0.5">
          {description}
          {disabledNote && (
            <span className="ml-1 font-bold text-[#8B1E24]">({disabledNote})</span>
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={onToggle}
        className={`woodblock-btn px-2.5 py-1 text-[11px] font-extrabold cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[#C5A059] focus-visible:outline-offset-1 ${
          checked ? 'bg-[#2D6A4F] text-[#E6DCC8]' : 'bg-[#1B263B] text-[#E6DCC8]/85'
        }`}
      >
        {checked ? 'Ativo' : 'Desligado'}
      </button>
    </div>
  );

  return (
    <div className={compact ? 'space-y-3 text-[#121316]' : 'space-y-4 text-[#121316]'}>
      {/* Preset Bar + Auto-Optimize for Weak Mobile */}
      <div className="washi-surface woodblock-panel-gold p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#121316]/25 pb-2">
          <div>
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#8B1E24]">
              Otimização Mobile & Desempenho 3D
            </div>
            <div className="font-display text-sm font-black text-[#121316]">
              Perfil de Gráficos, FPS e Economia de GPU
            </div>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={handleAutoOptimizeDevice}
              className="woodblock-btn px-2.5 py-1 bg-[#2D6A4F] hover:bg-[#1E4D38] text-[#E6DCC8] text-[10.5px] font-extrabold cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C5A059] focus-visible:outline-offset-1"
            >
              Auto-Otimizar Aparelho
            </button>
            <span className="px-2 py-1 bg-[#121316] text-[#C5A059] text-[10px] font-extrabold uppercase tracking-wider">
              {activePreset === 'personalizado'
                ? 'Personalizado'
                : PRESET_OPTIONS.find((p) => p.id === activePreset)?.label || 'Alto'}
            </span>
          </div>
        </div>

        {autoDetectMsg && (
          <div className="px-2.5 py-1.5 bg-[#E6DCC8] border border-[#2D6A4F] text-[11px] font-bold text-[#121316]">
            {autoDetectMsg}
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
          {PRESET_OPTIONS.map((opt) => {
            const isSelected = activePreset === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => applyPreset(opt.id)}
                className={`woodblock-btn px-2.5 py-2 text-left cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[#C5A059] focus-visible:outline-offset-1 ${
                  isSelected
                    ? 'bg-[#8B1E24] text-[#E6DCC8]'
                    : opt.id === 'ultra_baixo'
                    ? 'bg-[#EAE2CE] text-[#121316] hover:bg-[#DDD1B8]'
                    : 'bg-[#F5EFE2] text-[#121316] hover:bg-[#E6DCC8]'
                }`}
              >
                <div className="text-xs font-black leading-tight">{opt.label}</div>
                <div
                  className={`text-[10px] font-bold mt-0.5 ${
                    isSelected ? 'text-[#E6DCC8]/85' : 'text-[#1B263B]'
                  }`}
                >
                  {opt.desc}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className={`grid grid-cols-1 ${compact ? 'md:grid-cols-2' : 'lg:grid-cols-2'} gap-3.5`}>
        {/* Card 1: Desempenho Mobile, FPS & Renderização */}
        <div className="washi-surface woodblock-panel-gold p-3.5 space-y-3">
          <div className="border-b-2 border-[#121316]/25 pb-1.5">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#8B1E24]">
              GPU, CPU & Memória
            </div>
            <div className="text-xs font-black text-[#121316]">
              Gráficos, FPS e Mundo 3D
            </div>
          </div>

          {/* FPS Cap */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-extrabold">
              <span>Limite de FPS (Estabilidade & Temperatura)</span>
              <span className="text-[#8B1E24] font-mono-tabular">{targetFps} FPS</span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {FPS_OPTIONS.map((opt) => {
                const active = targetFps === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => patchCustom({ targetFps: opt.value })}
                    className={`woodblock-btn py-1 text-[11px] font-extrabold cursor-pointer ${
                      active ? 'bg-[#8B1E24] text-[#E6DCC8]' : 'bg-[#F5EFE2] text-[#121316]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <div className="text-[10px] text-[#1B263B]">
              Travar em 30 FPS evita aquecimento, quedas bruscas e travamentos em celulares fracos.
            </div>
          </div>

          {/* Resolution Scale */}
          <div className="space-y-1.5 pt-2 border-t border-[#121316]/20">
            <div className="flex items-center justify-between text-xs font-extrabold">
              <span>Resolução 3D</span>
              <span className="text-[#8B1E24] font-mono-tabular">
                {Math.round(resolutionScale * 100)}%
              </span>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
              {RESOLUTION_OPTIONS.map((opt) => {
                const active = Math.abs(resolutionScale - opt.value) < 0.025;
                return (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => patchCustom({ resolutionScale: opt.value })}
                    className={`woodblock-btn py-1 text-[11px] font-extrabold cursor-pointer ${
                      active ? 'bg-[#8B1E24] text-[#E6DCC8]' : 'bg-[#F5EFE2] text-[#121316]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <div className="text-[10px] text-[#1B263B]">
              35% a 50% alivia muito GPUs integradas (Mali / Adreno / PowerVR).
            </div>
          </div>

          {/* View Distance */}
          <div className="space-y-1.5 pt-2 border-t border-[#121316]/20">
            <div className="text-xs font-extrabold">Distância de Renderização</div>
            <div className="grid grid-cols-4 gap-1.5">
              {VIEW_DISTANCE_OPTIONS.map((opt) => {
                const active = viewDistance === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => patchCustom({ viewDistance: opt.value })}
                    className={`woodblock-btn py-1 text-[11px] font-extrabold cursor-pointer ${
                      active ? 'bg-[#8B1E24] text-[#E6DCC8]' : 'bg-[#F5EFE2] text-[#121316]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <div className="text-[10px] text-[#1B263B]">
              &ldquo;M. Curta&rdquo; usa neblina próxima e reduz fortemente objetos desenhados ao fundo.
            </div>
          </div>

          {/* Tree Density & Ground Vegetation */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-[#121316]/20">
            <div className="space-y-1.5">
              <div className="text-xs font-extrabold">Densidade de Árvores</div>
              <div className="grid grid-cols-3 gap-1">
                {TREE_DENSITY_OPTIONS.map((opt) => {
                  const active = treeDensity === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => patchCustom({ treeDensity: opt.value })}
                      className={`woodblock-btn py-1 text-[10.5px] font-extrabold cursor-pointer ${
                        active ? 'bg-[#8B1E24] text-[#E6DCC8]' : 'bg-[#F5EFE2] text-[#121316]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-extrabold">Densidade de NPCs / Onis</div>
              <div className="grid grid-cols-3 gap-1">
                {NPC_DENSITY_OPTIONS.map((opt) => {
                  const active = npcDensity === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => patchCustom({ npcDensity: opt.value })}
                      className={`woodblock-btn py-1 text-[10.5px] font-extrabold cursor-pointer ${
                        active ? 'bg-[#8B1E24] text-[#E6DCC8]' : 'bg-[#F5EFE2] text-[#121316]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Vegetation Density */}
          <div className="space-y-1.5 pt-2 border-t border-[#121316]/20">
            <div className="text-xs font-extrabold">Grama, Capim e Arbustos</div>
            <div className="grid grid-cols-4 gap-1.5">
              {VEGETATION_OPTIONS.map((opt) => {
                const active = vegetationDensity === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => patchCustom({ vegetationDensity: opt.value })}
                    className={`woodblock-btn py-1 text-[11px] font-extrabold cursor-pointer ${
                      active ? 'bg-[#8B1E24] text-[#E6DCC8]' : 'bg-[#F5EFE2] text-[#121316]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Heavy GPU toggles */}
          <div className="pt-1 border-t border-[#121316]/20">
            {renderToggleRow(
              'Resolução Dinâmica (Auto-FPS)',
              'Reduz a resolução 3D automaticamente durante quedas de FPS para evitar engasgos.',
              dynamicResolutionEnabled,
              () => patchCustom({ dynamicResolutionEnabled: !dynamicResolutionEnabled })
            )}

            {renderToggleRow(
              'Iluminação Simplificada (Modo Leve)',
              'Desativa reflexos de ambiente (IBL), tone mapping pesado e luzes extras na GPU.',
              simplifiedLighting,
              () => patchCustom({ simplifiedLighting: !simplifiedLighting })
            )}

            {renderToggleRow(
              'Suavização de Bordas (Antialiasing)',
              'Desligar reduz em até 35% o peso na GPU e uso de memória em celulares fracos.',
              antialiasEnabled,
              () => patchCustom({ antialiasEnabled: !antialiasEnabled }),
              antialiasNeedsReentry ? 'Aplica ao reentrar no mundo' : undefined
            )}

            {renderToggleRow(
              'Texturas em Modo Leve',
              'Usa texturas compactas de menor memória no terreno, casas e árvores.',
              Boolean(settings.lowTextureQuality),
              () => patchCustom({ lowTextureQuality: !settings.lowTextureQuality })
            )}
          </div>
        </div>

        {/* Card 2: Partículas, Física & Funções */}
        <div className="washi-surface woodblock-panel-gold p-3.5 space-y-3">
          <div className="border-b-2 border-[#121316]/25 pb-1.5">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#8B1E24]">
              Efeitos, Física & Interface
            </div>
            <div className="text-xs font-black text-[#121316]">Partículas e Funções</div>
          </div>

          {/* Global Particle Quality */}
          <div className="space-y-1.5 pb-1.5 border-b border-[#121316]/20">
            <div className="text-xs font-extrabold">Intensidade Geral de Partículas</div>
            <div className="grid grid-cols-3 gap-1.5">
              {PARTICLE_QUALITY_OPTIONS.map((opt) => {
                const active = particleQuality === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => patchCustom({ particleQuality: opt.value })}
                    className={`woodblock-btn py-1 text-[11px] font-extrabold cursor-pointer ${
                      active ? 'bg-[#8B1E24] text-[#E6DCC8]' : 'bg-[#F5EFE2] text-[#121316]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <div className="text-[10px] text-[#1B263B]">
              Controla quantidade de cinzas de Onis, brasas, sangue e partículas gerais.
            </div>
          </div>

          <div>
            {renderToggleRow(
              'Partículas de Chuva e Névoa',
              'Desativa gotas de chuva, respingos no chão e nuvens de névoa 3D.',
              weatherParticlesEnabled,
              () => patchCustom({ weatherParticlesEnabled: !weatherParticlesEnabled }),
              particleQuality === 'desligada' ? 'Bloqueado: Partículas Off' : undefined
            )}

            {renderToggleRow(
              'Pétalas e Vagalumes',
              'Desativa pétalas flutuantes de dia e vagalumes na floresta à noite.',
              ambientParticlesEnabled,
              () => patchCustom({ ambientParticlesEnabled: !ambientParticlesEnabled }),
              particleQuality === 'desligada' ? 'Bloqueado: Partículas Off' : undefined
            )}

            {renderToggleRow(
              'Poeira, Passos e Impactos no Solo',
              'Desativa poeira de corrida, rolamento, grama cortada e ondas de impacto.',
              groundCombatVfxEnabled,
              () => patchCustom({ groundCombatVfxEnabled: !groundCombatVfxEnabled }),
              particleQuality === 'desligada' ? 'Bloqueado: Partículas Off' : undefined
            )}

            {renderToggleRow(
              'Vapor de Respiração 3D',
              'Desativa o rastro de vapor saindo da boca ao concentrar a respiração.',
              breathingVaporEnabled,
              () => patchCustom({ breathingVaporEnabled: !breathingVaporEnabled }),
              particleQuality === 'desligada' ? 'Bloqueado: Partículas Off' : undefined
            )}

            {renderToggleRow(
              'Nuvens 3D Volumétricas',
              'Remove as formações de nuvens 3D no céu (mantém sol, lua e estrelas).',
              volumetricCloudsEnabled,
              () => patchCustom({ volumetricCloudsEnabled: !volumetricCloudsEnabled })
            )}

            {renderToggleRow(
              'Animação de Vento na Vegetação',
              'Desativa o balanço animado das árvores, grama e arbustos.',
              foliageWindEnabled,
              () => patchCustom({ foliageWindEnabled: !foliageWindEnabled })
            )}

            {renderToggleRow(
              'Física de Cabelo e Roupas',
              'Desativa simulação física de cabelo, kimono e haori no jogador e NPCs.',
              clothHairPhysicsEnabled,
              () => patchCustom({ clothHairPhysicsEnabled: !clothHairPhysicsEnabled })
            )}

            {renderToggleRow(
              'Deixar NPCs Carecas',
              'Alterna se moradores, viajantes, mestres e guardas ficam carecas ou com cabelo.',
              npcBaldMode,
              () =>
                onUpdateSettings((prev) => ({
                  ...prev,
                  npcBaldMode: !Boolean(prev.npcBaldMode),
                }))
            )}

            {renderToggleRow(
              'Reflexo e Brilho Solar',
              'Desativa o brilho óptico da lente solar e reflexos intensos.',
              sunGlareEnabled,
              () => patchCustom({ sunGlareEnabled: !sunGlareEnabled })
            )}

            {renderToggleRow(
              'Reduzir Animações da Interface',
              'Diminui transições nos menus e reduz atualizações da HUD para menos travamentos.',
              reduceUiAnimations,
              () => patchCustom({ reduceUiAnimations: !reduceUiAnimations })
            )}

            {renderToggleRow(
              'Números Flutuantes (EXP / Ganhos)',
              'Mostra ou oculta avisos flutuantes de atributos e progresso.',
              settings.showFloatingNumbers,
              () =>
                onUpdateSettings((prev) => ({
                  ...prev,
                  showFloatingNumbers: !prev.showFloatingNumbers,
                }))
            )}
          </div>

          {/* Audio & Game Sound Controls */}
          <div className="pt-2 border-t border-[#121316]/25 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#8B1E24]">
                Áudio e Som do Jogo
              </div>
              <span className="text-xs font-black font-mono-tabular text-[#8B1E24]">
                {soundVolume <= 0 ? 'Mudo (0%)' : `${soundVolume}%`}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={soundVolume}
                onChange={(e) => {
                  const val = Math.max(0, Math.min(100, Number(e.target.value)));
                  if (val > 0) lastNonZeroVolumeRef.current = val;
                  soundEngine.setVolume(val / 100);
                  onUpdateSettings((prev) => ({ ...prev, soundVolume: val }));
                }}
                aria-label="Volume do som do jogo"
                className="flex-1 accent-[#8B1E24] cursor-pointer"
              />
              <button
                type="button"
                onClick={() => {
                  const nextVol = soundVolume > 0 ? 0 : lastNonZeroVolumeRef.current || 65;
                  soundEngine.setVolume(nextVol / 100);
                  onUpdateSettings((prev) => ({ ...prev, soundVolume: nextVol }));
                  onNotify?.(nextVol === 0 ? 'Som do jogo silenciado.' : `Som ajustado para ${nextVol}%.`);
                }}
                className={`woodblock-btn px-2.5 py-1 text-[10px] font-extrabold cursor-pointer shrink-0 ${
                  soundVolume <= 0
                    ? 'bg-[#2D6A4F] text-[#E6DCC8]'
                    : 'bg-[#121316]/85 text-[#E6DCC8]'
                }`}
              >
                {soundVolume <= 0 ? 'Reativar' : 'Silenciar'}
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  if (soundVolume <= 0) {
                    onNotify?.('O som está silenciado em 0%. Aumente o controle para ouvir.');
                    return;
                  }
                  soundEngine.setVolume(soundVolume / 100);
                  soundEngine.playVolumeTest();
                }}
                className="woodblock-btn px-2.5 py-1 bg-[#C5A059] text-[#121316] text-[10px] font-extrabold cursor-pointer shrink-0"
              >
                Testar
              </button>
            </div>
          </div>

          {/* Camera Sensitivity Controls (PC Mouse & Mobile Touch) */}
          <div className="pt-2 border-t border-[#121316]/25 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#8B1E24]">
                Sensibilidade da Câmera (Mouse &amp; Toque)
              </div>
              <span className="text-xs font-black font-mono-tabular text-[#8B1E24]">
                {cameraSensitivity.toFixed(1)} · {sensitivityLabel}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="range"
                min={1}
                max={15}
                step={0.5}
                value={cameraSensitivity}
                onChange={(e) => {
                  const val = Math.max(1, Math.min(15, Number(e.target.value)));
                  onUpdateSettings((prev) => ({ ...prev, cameraSensitivity: val }));
                }}
                aria-label="Sensibilidade da câmera do jogo"
                className="flex-1 accent-[#8B1E24] cursor-pointer"
              />
              <button
                type="button"
                onClick={() => {
                  onUpdateSettings((prev) => ({ ...prev, cameraSensitivity: 5 }));
                  onNotify?.('Sensibilidade restaurada para o padrão (5.0).');
                }}
                className="woodblock-btn px-2.5 py-1 bg-[#121316]/85 text-[#E6DCC8] text-[10px] font-extrabold cursor-pointer shrink-0"
              >
                Padrão
              </button>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {[
                { label: 'Baixa', value: 2.5 },
                { label: 'Padrão', value: 5 },
                { label: 'Alta', value: 8.5 },
                { label: 'Máxima', value: 12 },
              ].map((preset) => {
                const isSelected = Math.abs(cameraSensitivity - preset.value) < 0.01;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      onUpdateSettings((prev) => ({ ...prev, cameraSensitivity: preset.value }));
                      onNotify?.(
                        `Sensibilidade da câmera ajustada para ${preset.label} (${preset.value.toFixed(1)}).`
                      );
                    }}
                    className={`woodblock-btn py-1 text-[10px] font-extrabold cursor-pointer whitespace-nowrap ${
                      isSelected
                        ? 'bg-[#8B1E24] text-[#E6DCC8]'
                        : 'bg-[#F5EFE2] text-[#121316]'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
            <div className="text-[10px] text-[#1B263B]">
              Ajusta a velocidade de rotação da câmera no mouse (arrasto, câmera livre e Shift-Lock) e ao deslizar a tela no celular.
            </div>
          </div>

          {/* UI & Menu Scale Controls (accessible inside the world too) */}
          <div className="pt-2 border-t border-[#121316]/25 space-y-2.5">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#8B1E24]">
              Escala da Interface (HUD &amp; Tabelas)
            </div>
            <div>
              <div className="flex justify-between text-xs font-extrabold text-[#121316] mb-1">
                <span>Tamanho do HUD / Botões</span>
                <span className="text-[#8B1E24] font-mono-tabular">
                  {Math.round((settings.hudScale || 0.85) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.35}
                max={1.35}
                step={0.05}
                value={settings.hudScale ?? 0.85}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  onUpdateSettings((prev) => ({ ...prev, hudScale: val }));
                }}
                className="w-full accent-[#8B1E24] cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-extrabold text-[#121316] mb-1">
                <span>Tamanho de Menus / Tabelas / Prompts</span>
                <span className="text-[#8B1E24] font-mono-tabular">
                  {Math.round((settings.menuScale || 0.84) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.4}
                max={1.2}
                step={0.05}
                value={settings.menuScale ?? 0.84}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  onUpdateSettings((prev) => ({ ...prev, menuScale: val }));
                }}
                className="w-full accent-[#8B1E24] cursor-pointer"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});
