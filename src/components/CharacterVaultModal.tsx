import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  History,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { computeOverallPowerSummary } from '../types/game';
import {
  CacheLayerHealth,
  CharacterBackupSnapshot,
  CharacterSaveData,
  DeletedCharacterRecord,
  encodeCharacterRecoveryCode,
  exportCharacterAsJson,
  exportVaultAsJson,
  MAX_CHARACTER_SLOTS,
  parseImportedSaveText,
  SaveVaultV3,
  triggerJsonDownload,
} from '../utils/saveCacheManager';
import { TaishoProtagonistPortrait } from './TaishoArt';
import { ManagedWindowPortal, useManagedWindow } from '../utils/windowManager';

export type VaultModalTab = 'characters' | 'backups' | 'transfer';

interface CharacterVaultModalProps {
  isOpen: boolean;
  initialTab?: VaultModalTab;
  vault: SaveVaultV3;
  activeCharacterId: string | null;
  cacheHealth: CacheLayerHealth;
  onClose: () => void;
  onSelectCharacter: (characterId: string) => void;
  onStartCreateNewCharacter: () => void;
  onDuplicateCharacter: (characterId: string) => void;
  onDeleteCharacter: (characterId: string) => void;
  onRestoreDeletedCharacter: (deletedAt: number, characterId: string) => void;
  onPurgeDeletedCharacter: (deletedAt: number, characterId: string) => void;
  onSaveAllCachesNow: () => void;
  onCreateManualBackup: () => void;
  onRestoreBackupSnapshot: (snapshot: CharacterBackupSnapshot) => void;
  onImportCharacter: (character: CharacterSaveData) => { ok: boolean; message: string };
  onImportVault: (importedVault: SaveVaultV3) => { ok: boolean; message: string };
}

function formatTimeShort(ts: number | null): string {
  if (!ts) return 'Nunca';
  try {
    return new Date(ts).toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Salvo';
  }
}

export const CharacterVaultModal: React.FC<CharacterVaultModalProps> = React.memo(({
  isOpen,
  initialTab = 'characters',
  vault,
  activeCharacterId,
  cacheHealth,
  onClose,
  onSelectCharacter,
  onStartCreateNewCharacter,
  onDuplicateCharacter,
  onDeleteCharacter,
  onRestoreDeletedCharacter,
  onPurgeDeletedCharacter,
  onSaveAllCachesNow,
  onCreateManualBackup,
  onRestoreBackupSnapshot,
  onImportCharacter,
  onImportVault,
}) => {
  const [tab, setTab] = useState<VaultModalTab>(initialTab);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmRestoreSnapId, setConfirmRestoreSnapId] = useState<string | null>(null);
  const [importText, setImportText] = useState<string>('');
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
      setConfirmDeleteId(null);
      setConfirmRestoreSnapId(null);
      setFeedback(null);
      setCopiedCode(false);
    }
  }, [isOpen, initialTab]);

  const windowState = useManagedWindow({
    id: 'vault',
    title: 'Cofre de Saves & Personagens',
    preferredWidth: 860,
    preferredHeight: 680,
    onClose,
    isOpen,
  });

  const characterSummaries = useMemo(
    () =>
      new Map(
        vault.characters.map((char) => [
          char.id,
          computeOverallPowerSummary(char.attributes, char.learnedBreathingStyle),
        ])
      ),
    [vault.characters]
  );

  if (!isOpen) return null;

  const activeCharacter =
    vault.characters.find((c) => c.id === activeCharacterId) || vault.characters[0] || null;
  const activeBackups: CharacterBackupSnapshot[] = activeCharacter
    ? vault.backups[activeCharacter.id] || []
    : [];
  const deletedList: DeletedCharacterRecord[] = vault.deletedCharacters || [];
  const canAddMore = vault.characters.length < MAX_CHARACTER_SLOTS;

  const showFeedback = (kind: 'ok' | 'err', text: string) => {
    setFeedback({ kind, text });
  };

  const handleCopyRecoveryCode = async () => {
    if (!activeCharacter) return;
    try {
      const code = encodeCharacterRecoveryCode(activeCharacter);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(code);
        setCopiedCode(true);
        showFeedback(
          'ok',
          `Código de recuperação de "${activeCharacter.playerName}" copiado para a área de transferência!`
        );
        window.setTimeout(() => setCopiedCode(false), 2600);
      } else {
        setImportText(code);
        showFeedback(
          'ok',
          'Código gerado abaixo — selecione e copie para guardar com segurança.'
        );
      }
    } catch {
      showFeedback('err', 'Não foi possível copiar automaticamente. Use o download em arquivo .json.');
    }
  };

  const handleRunImport = (rawText: string) => {
    const parsed = parseImportedSaveText(rawText);
    if (parsed.kind === 'error') {
      showFeedback('err', parsed.message);
      return;
    }
    if (parsed.kind === 'character') {
      const res = onImportCharacter(parsed.character);
      showFeedback(res.ok ? 'ok' : 'err', res.message);
      if (res.ok) {
        setImportText('');
        setTab('characters');
      }
      return;
    }
    const res = onImportVault(parsed.vault);
    showFeedback(res.ok ? 'ok' : 'err', res.message);
    if (res.ok) {
      setImportText('');
      setTab('characters');
    }
  };

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      handleRunImport(content);
    };
    reader.onerror = () => {
      showFeedback('err', 'Falha ao ler o arquivo selecionado.');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const activeCacheCount = [
    cacheHealth.localStoragePrimary,
    cacheHealth.localStorageMirror,
    cacheHealth.indexedDb,
    cacheHealth.cacheApi,
  ].filter(Boolean).length;

  return (
    <ManagedWindowPortal isOpen={isOpen} windowState={windowState}>
      <div
        className="relative w-full h-full flex flex-col bg-[#121316] border-2 border-[#C5A059] shadow-[6px_6px_0_#000] text-[#E6DCC8] overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 py-3 bg-[#1B263B] border-b-2 border-[#C5A059] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="hanko-seal px-1.5 py-0.5 text-[10px] font-black shrink-0">記録</span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-sm sm:text-base font-black text-[#E6DCC8] truncate">
                  Salão de Personagens & Cofre de Saves
                </h2>
                {windowState.openCount >= 2 && (
                  <span className="px-1.5 py-0.5 bg-[#121316] border border-[#C5A059]/60 text-[9px] font-mono-tabular font-black text-[#C5A059] shrink-0">
                    Z:{windowState.zIndex}
                  </span>
                )}
              </div>
              <p className="text-[10px] sm:text-[11px] text-[#C5A059] font-bold truncate">
                {vault.characters.length}/{MAX_CHARACTER_SLOTS} personagens · {activeCacheCount}{' '}
                camadas de cache ativas · Último save: {formatTimeShort(cacheHealth.lastSavedAt)}
              </p>
            </div>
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

        {/* Sub-Tabs */}
        <div className="px-3 py-2 bg-[#121316] border-b-2 border-[#C5A059]/40 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => {
                setTab('characters');
                setFeedback(null);
              }}
              className={`woodblock-btn px-3 py-1.5 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer ${
                tab === 'characters'
                  ? 'bg-[#8B1E24] text-[#E6DCC8]'
                  : 'bg-[#1B263B] text-[#E6DCC8]/85 hover:bg-[#24324D]'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>
                Personagens ({vault.characters.length}/{MAX_CHARACTER_SLOTS})
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('backups');
                setFeedback(null);
              }}
              className={`woodblock-btn px-3 py-1.5 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer ${
                tab === 'backups'
                  ? 'bg-[#8B1E24] text-[#E6DCC8]'
                  : 'bg-[#1B263B] text-[#E6DCC8]/85 hover:bg-[#24324D]'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>
                Cache & Backups ({activeBackups.length}
                {deletedList.length > 0 ? ` + ${deletedList.length}` : ''})
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('transfer');
                setFeedback(null);
              }}
              className={`woodblock-btn px-3 py-1.5 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer ${
                tab === 'transfer'
                  ? 'bg-[#8B1E24] text-[#E6DCC8]'
                  : 'bg-[#1B263B] text-[#E6DCC8]/85 hover:bg-[#24324D]'
              }`}
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportar / Importar</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              onSaveAllCachesNow();
              showFeedback('ok', 'Todos os personagens foram gravados nas camadas de cache agora!');
            }}
            className="woodblock-btn px-2.5 py-1.5 bg-[#C5A059] hover:bg-[#d8b46b] text-[#121316] text-xs font-black flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Salvar Agora</span>
          </button>
        </div>

        {/* Inline Feedback Banner */}
        {feedback && (
          <div
            className={`px-4 py-2 text-xs font-extrabold border-b-2 border-[#121316] flex items-center justify-between gap-2 shrink-0 ${
              feedback.kind === 'ok'
                ? 'bg-[#2D6A4F] text-[#F5EFE2]'
                : 'bg-[#8B1E24] text-[#F5EFE2]'
            }`}
          >
            <span>{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-[10px] underline cursor-pointer shrink-0"
            >
              Fechar
            </button>
          </div>
        )}

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 washi-surface text-[#121316] space-y-4">
          {/* TAB 1: CHARACTERS */}
          {tab === 'characters' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#121316]/30 pb-2">
                <div>
                  <h3 className="font-display text-sm font-black text-[#121316]">
                    Seus Caçadores Salvos
                  </h3>
                  <p className="text-[11px] text-[#1B263B] font-medium">
                    Cada personagem mantém atributos, inventário, moedas, respiração e ponto de
                    spawn próprios.
                  </p>
                </div>
                {canAddMore && (
                  <button
                    type="button"
                    onClick={onStartCreateNewCharacter}
                    className="woodblock-btn px-3 py-1.5 bg-[#8B1E24] hover:bg-[#a6262d] text-[#E6DCC8] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Novo Personagem</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {vault.characters.map((char, idx) => {
                  const isActive = char.id === activeCharacter?.id;
                  const summary =
                    characterSummaries.get(char.id) ||
                    computeOverallPowerSummary(char.attributes, char.learnedBreathingStyle);
                  const charBackups = vault.backups[char.id]?.length || 0;
                  const weaponsCount = Math.max(0, char.ownedWeapons.filter((w) => w !== 'none').length);
                  const isConfirmingDel = confirmDeleteId === char.id;

                  return (
                    <div
                      key={char.id}
                      className={`p-3 border-2 shadow-[3px_3px_0_#121316] flex flex-col justify-between gap-2.5 ${
                        isActive
                          ? 'bg-[#FAF3E0] border-[#8B1E24] ring-1 ring-[#8B1E24]'
                          : 'bg-[#F5EFE2] border-[#121316]'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <TaishoProtagonistPortrait
                          appearance={char.appearance}
                          sizeClass="w-12 h-12 shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-[10px] font-black uppercase text-[#1B263B]">
                              Slot {idx + 1}
                            </span>
                            {isActive ? (
                              <span className="px-1.5 py-0.5 bg-[#8B1E24] text-[#E6DCC8] text-[9px] font-black uppercase">
                                Em Uso
                              </span>
                            ) : (
                              <span className="text-[10px] font-mono-tabular text-[#1B263B]/80">
                                {formatTimeShort(char.updatedAt)}
                              </span>
                            )}
                          </div>
                          <h4 className="font-display text-sm font-black text-[#121316] truncate">
                            {char.playerName || 'Jovem da Vila'}
                          </h4>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                            <span className="px-1.5 py-0.5 bg-[#121316] text-[#C5A059] font-mono-tabular">
                              {summary.rankKanji} Geral {summary.geralPower.toLocaleString('pt-BR')} ·
                              Nv.{summary.totalLevel}
                            </span>
                            <span className="px-1.5 py-0.5 bg-[#E6DCC8] border border-[#121316]/40 text-[#8B1E24] font-mono-tabular">
                              {char.coins} Mon
                            </span>
                          </div>
                          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10px] text-[#1B263B] font-semibold">
                            <span>
                              {char.learnedBreathingStyle
                                ? `Respiração: ${char.learnedBreathingStyle}`
                                : 'Sem Estilo'}
                            </span>
                            <span>· {weaponsCount} katana(s)</span>
                            <span>· {charBackups} backup(s)</span>
                          </div>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-[#121316]/25 flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5">
                          {!isActive ? (
                            <button
                              type="button"
                              onClick={() => {
                                onSelectCharacter(char.id);
                                showFeedback(
                                  'ok',
                                  `Personagem "${char.playerName}" carregado com segurança!`
                                );
                              }}
                              className="woodblock-btn px-2.5 py-1 bg-[#8B1E24] hover:bg-[#a6262d] text-[#E6DCC8] text-[11px] font-extrabold cursor-pointer"
                            >
                              Selecionar
                            </button>
                          ) : (
                            <span className="text-[10px] font-extrabold text-[#2D6A4F] flex items-center gap-1">
                              <ShieldCheck className="w-3.5 h-3.5" />
                              Ativo & Protegido
                            </span>
                          )}

                          {canAddMore && (
                            <button
                              type="button"
                              onClick={() => {
                                onDuplicateCharacter(char.id);
                                showFeedback(
                                  'ok',
                                  `Cópia de segurança de "${char.playerName}" criada em um novo slot!`
                                );
                              }}
                              title="Criar cópia deste personagem em outro slot"
                              className="woodblock-btn px-2 py-1 bg-[#E6DCC8] hover:bg-[#D5C7AC] text-[#121316] text-[10px] font-extrabold cursor-pointer"
                            >
                              Duplicar
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              const safeName = (char.playerName || 'cacador')
                                .toLowerCase()
                                .replace(/[^a-z0-9]+/g, '_');
                              triggerJsonDownload(
                                `lamina_save_${safeName}.json`,
                                exportCharacterAsJson(char)
                              );
                              showFeedback(
                                'ok',
                                `Arquivo de backup de "${char.playerName}" baixado!`
                              );
                            }}
                            title="Baixar arquivo .json deste personagem"
                            className="woodblock-btn px-2 py-1 bg-[#1B263B] hover:bg-[#24324D] text-[#E6DCC8] text-[10px] font-bold cursor-pointer"
                          >
                            .JSON
                          </button>
                        </div>

                        {!isConfirmingDel ? (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(char.id)}
                            title="Mover personagem para a Lixeira de Segurança"
                            className="woodblock-btn px-2 py-1 bg-[#E6DCC8] hover:bg-[#8B1E24] hover:text-[#E6DCC8] text-[#8B1E24] text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Excluir</span>
                          </button>
                        ) : (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteCharacter(char.id);
                                setConfirmDeleteId(null);
                                showFeedback(
                                  'ok',
                                  `"${char.playerName}" movido para a Lixeira de Segurança (recuperável em Cache & Backups).`
                                );
                              }}
                              className="woodblock-btn px-2 py-1 bg-[#8B1E24] text-[#E6DCC8] text-[10px] font-black cursor-pointer"
                            >
                              Confirmar
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="woodblock-btn px-2 py-1 bg-[#E6DCC8] text-[#121316] text-[10px] font-bold cursor-pointer"
                            >
                              Cancelar
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {canAddMore && (
                  <button
                    type="button"
                    onClick={onStartCreateNewCharacter}
                    className="p-4 border-2 border-dashed border-[#121316]/60 bg-[#E6DCC8]/55 hover:bg-[#FAF3E0] hover:border-[#8B1E24] flex flex-col items-center justify-center gap-1.5 text-center min-h-[128px] cursor-pointer transition-colors"
                  >
                    <div className="w-9 h-9 bg-[#1B263B] text-[#C5A059] border-2 border-[#121316] flex items-center justify-center">
                      <Plus className="w-5 h-5" />
                    </div>
                    <span className="font-display text-xs font-black text-[#121316]">
                      Criar Novo Personagem (Slot {vault.characters.length + 1})
                    </span>
                    <span className="text-[10px] text-[#1B263B] font-semibold">
                      Seu personagem atual permanece intacto e salvo.
                    </span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: CACHE & ROLLING BACKUPS */}
          {tab === 'backups' && (
            <div className="space-y-4">
              {/* Multi-layer cache summary */}
              <div className="bg-[#F5EFE2] border-2 border-[#121316] p-3 shadow-[3px_3px_0_#121316] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-xs sm:text-sm font-black text-[#121316] flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-[#2D6A4F]" />
                      Proteção Multi-Cache Anti-Perda
                    </h3>
                    <p className="text-[11px] text-[#1B263B]">
                      Seus saves são replicados com verificação de integridade (checksum) em
                      múltiplas camadas independentes do navegador.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onCreateManualBackup();
                      showFeedback('ok', 'Novo ponto manual de restauração criado e gravado!');
                    }}
                    disabled={!activeCharacter}
                    className="woodblock-btn px-3 py-1.5 bg-[#1B263B] hover:bg-[#8B1E24] disabled:opacity-50 text-[#E6DCC8] text-xs font-extrabold cursor-pointer"
                  >
                    + Criar Ponto de Backup
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10px]">
                  {[
                    { label: 'Cache Principal', ok: cacheHealth.localStoragePrimary },
                    { label: 'Espelho Atômico', ok: cacheHealth.localStorageMirror },
                    { label: 'Banco IndexedDB', ok: cacheHealth.indexedDb },
                    { label: 'Cache API', ok: cacheHealth.cacheApi },
                  ].map((layer) => (
                    <div
                      key={layer.label}
                      className="bg-[#E6DCC8] border border-[#121316] px-2.5 py-1.5 flex items-center justify-between gap-1"
                    >
                      <span className="font-extrabold text-[#121316] truncate">{layer.label}</span>
                      <span
                        className={`px-1.5 py-0.5 text-[9px] font-black uppercase ${
                          layer.ok
                            ? 'bg-[#2D6A4F] text-[#F5EFE2]'
                            : 'bg-[#121316]/20 text-[#121316]/70'
                        }`}
                      >
                        {layer.ok ? 'Ativo' : 'Indisp.'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Rolling Checkpoints for active character */}
              <div className="space-y-2">
                <h3 className="font-display text-xs sm:text-sm font-black text-[#121316]">
                  Pontos de Restauração{' '}
                  {activeCharacter ? `— ${activeCharacter.playerName}` : ''}
                </h3>
                {activeBackups.length === 0 ? (
                  <div className="bg-[#F5EFE2] border-2 border-[#121316] p-3 text-xs text-[#1B263B]">
                    Nenhum ponto de restauração ainda. Clique em &ldquo;+ Criar Ponto de
                    Backup&rdquo; ou jogue para gerar snapshots automáticos.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {activeBackups.map((snap) => {
                      const snapSummary = computeOverallPowerSummary(
                        snap.data.attributes,
                        snap.data.learnedBreathingStyle
                      );
                      const isConfirming = confirmRestoreSnapId === snap.snapshotId;
                      return (
                        <div
                          key={snap.snapshotId}
                          className="bg-[#F5EFE2] border-2 border-[#121316] p-2.5 shadow-[2px_2px_0_#121316] flex flex-wrap items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-black text-[#121316]">{snap.label}</span>
                              <span className="text-[10px] font-mono-tabular text-[#1B263B] font-bold">
                                {formatTimeShort(snap.savedAt)}
                              </span>
                            </div>
                            <div className="text-[10px] font-bold text-[#1B263B] mt-0.5">
                              Geral {snapSummary.geralPower.toLocaleString('pt-BR')} (Nv.
                              {snapSummary.totalLevel}) · {snap.data.coins} Mon ·{' '}
                              {snap.data.statistics.onisDefeated} Onis
                            </div>
                          </div>

                          {!isConfirming ? (
                            <button
                              type="button"
                              onClick={() => setConfirmRestoreSnapId(snap.snapshotId)}
                              className="woodblock-btn px-2.5 py-1 bg-[#1B263B] hover:bg-[#8B1E24] text-[#E6DCC8] text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>Restaurar</span>
                            </button>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  onRestoreBackupSnapshot(snap);
                                  setConfirmRestoreSnapId(null);
                                  showFeedback(
                                    'ok',
                                    `Backup "${snap.label}" restaurado! Seu estado anterior também foi salvo como ponto de segurança.`
                                  );
                                }}
                                className="woodblock-btn px-2.5 py-1 bg-[#8B1E24] text-[#E6DCC8] text-[11px] font-black cursor-pointer"
                              >
                                Confirmar Restauração
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmRestoreSnapId(null)}
                                className="woodblock-btn px-2 py-1 bg-[#E6DCC8] text-[#121316] text-[10px] font-bold cursor-pointer"
                              >
                                Cancelar
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Recycle Bin for accidentally deleted characters */}
              {deletedList.length > 0 && (
                <div className="space-y-2 pt-2 border-t-2 border-[#121316]/30">
                  <h3 className="font-display text-xs sm:text-sm font-black text-[#8B1E24]">
                    Lixeira de Segurança (Personagens Excluídos Recentemente)
                  </h3>
                  <div className="space-y-2">
                    {deletedList.map((rec) => {
                      const dSummary = computeOverallPowerSummary(
                        rec.data.attributes,
                        rec.data.learnedBreathingStyle
                      );
                      return (
                        <div
                          key={`${rec.data.id}_${rec.deletedAt}`}
                          className="bg-[#EFE6D2] border-2 border-[#8B1E24]/70 p-2.5 flex flex-wrap items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <TaishoProtagonistPortrait
                              appearance={rec.data.appearance}
                              sizeClass="w-9 h-9 shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-black text-[#121316] truncate">
                                {rec.data.playerName}
                              </div>
                              <div className="text-[10px] text-[#1B263B] font-bold">
                                Geral {dSummary.geralPower.toLocaleString('pt-BR')} ·{' '}
                                {rec.data.coins} Mon · Excluído em {formatTimeShort(rec.deletedAt)}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={!canAddMore}
                              onClick={() => {
                                onRestoreDeletedCharacter(rec.deletedAt, rec.data.id);
                                showFeedback(
                                  'ok',
                                  `Personagem "${rec.data.playerName}" recuperado da lixeira!`
                                );
                              }}
                              className="woodblock-btn px-2.5 py-1 bg-[#2D6A4F] hover:bg-[#23553e] disabled:opacity-50 text-[#F5EFE2] text-[11px] font-extrabold cursor-pointer"
                            >
                              Recuperar
                            </button>
                            <button
                              type="button"
                              onClick={() => onPurgeDeletedCharacter(rec.deletedAt, rec.data.id)}
                              className="woodblock-btn px-2 py-1 bg-[#E6DCC8] text-[#8B1E24] text-[10px] font-bold cursor-pointer"
                            >
                              Remover
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: PORTABLE EXPORT & IMPORT */}
          {tab === 'transfer' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Export Column */}
              <div className="bg-[#F5EFE2] border-2 border-[#121316] p-3.5 shadow-[3px_3px_0_#121316] space-y-3">
                <div>
                  <h3 className="font-display text-sm font-black text-[#121316]">
                    Exportar & Guardar Fora do Navegador
                  </h3>
                  <p className="text-[11px] text-[#1B263B] mt-0.5">
                    Baixe seus saves em arquivo .json ou copie um código de recuperação para nunca
                    perder o progresso mesmo trocando de celular ou limpando o navegador.
                  </p>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={vault.characters.length === 0}
                    onClick={() => {
                      const stamp = new Date().toISOString().slice(0, 10);
                      triggerJsonDownload(
                        `lamina_cofre_completo_${stamp}.json`,
                        exportVaultAsJson(vault)
                      );
                      showFeedback(
                        'ok',
                        `Cofre completo (${vault.characters.length} personagem(ns)) baixado em .json!`
                      );
                    }}
                    className="w-full woodblock-btn px-3 py-2 bg-[#8B1E24] hover:bg-[#a6262d] disabled:opacity-50 text-[#E6DCC8] text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Baixar Cofre Completo ({vault.characters.length} Personagens)</span>
                  </button>

                  {activeCharacter && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          const safeName = (activeCharacter.playerName || 'cacador')
                            .toLowerCase()
                            .replace(/[^a-z0-9]+/g, '_');
                          triggerJsonDownload(
                            `lamina_personagem_${safeName}.json`,
                            exportCharacterAsJson(activeCharacter)
                          );
                          showFeedback(
                            'ok',
                            `Save de "${activeCharacter.playerName}" baixado com sucesso!`
                          );
                        }}
                        className="w-full woodblock-btn px-3 py-2 bg-[#1B263B] hover:bg-[#24324D] text-[#E6DCC8] text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Download className="w-4 h-4" />
                        <span>Baixar Só &ldquo;{activeCharacter.playerName}&rdquo; (.JSON)</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleCopyRecoveryCode}
                        className="w-full woodblock-btn px-3 py-2 bg-[#C5A059] hover:bg-[#d8b46b] text-[#121316] text-xs font-black flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {copiedCode ? (
                          <Check className="w-4 h-4" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                        <span>
                          {copiedCode
                            ? 'Código Copiado!'
                            : 'Copiar Código de Recuperação (LDC1)'}
                        </span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Import Column */}
              <div className="bg-[#F5EFE2] border-2 border-[#121316] p-3.5 shadow-[3px_3px_0_#121316] space-y-3">
                <div>
                  <h3 className="font-display text-sm font-black text-[#121316]">
                    Importar Save ou Código
                  </h3>
                  <p className="text-[11px] text-[#1B263B] mt-0.5">
                    Importar adiciona o personagem em um slot livre sem apagar os personagens que
                    você já possui.
                  </p>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json,text/plain"
                  onChange={handleFileSelected}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full woodblock-btn px-3 py-2 bg-[#1B263B] hover:bg-[#8B1E24] text-[#E6DCC8] text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  <span>Selecionar Arquivo de Save (.JSON)</span>
                </button>

                <div className="space-y-1.5">
                  <label
                    htmlFor="save-import-code"
                    className="block text-[11px] font-extrabold text-[#121316]"
                  >
                    Ou cole um Código de Recuperação (LDC1:...) / JSON:
                  </label>
                  <textarea
                    id="save-import-code"
                    rows={3}
                    value={importText}
                    onChange={(e) => setImportText(e.target.value)}
                    placeholder="LDC1:a1b2c3d4:eyJpZCI6..."
                    className="w-full bg-[#FAF5E8] border-2 border-[#121316] p-2 text-[11px] font-mono text-[#121316] outline-none focus:border-[#8B1E24] resize-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleRunImport(importText)}
                    className="w-full woodblock-btn px-3 py-1.5 bg-[#2D6A4F] hover:bg-[#23553e] text-[#F5EFE2] text-xs font-extrabold cursor-pointer"
                  >
                    Importar & Adicionar ao Cofre
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </ManagedWindowPortal>
  );
});
