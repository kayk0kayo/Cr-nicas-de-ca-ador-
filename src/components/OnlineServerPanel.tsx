import React, { useEffect, useRef, useState } from 'react';
import {
  Globe,
  Maximize2,
  MessageSquare,
  Minimize2,
  Move,
  RefreshCw,
  Send,
  Users,
  X,
} from 'lucide-react';
import type { OnlineChatMessage } from '../shared/onlineProtocol';
import type { OnlineConnectionStatus } from '../utils/onlineClient';

export interface OnlinePlayerHudEntry {
  id: string;
  name: string;
  geralPower: number;
  slayerRankLabel: string;
  distanceMeters: number;
  isSelf: boolean;
}

export interface OnlineServerPanelProps {
  status: OnlineConnectionStatus;
  statusDetail: string | null;
  serverName: string;
  gameVersion: string;
  onlineCount: number;
  maxPlayers: number;
  players: OnlinePlayerHudEntry[];
  messages: OnlineChatMessage[];
  onSendChat: (text: string) => void;
  onReturnToHub: () => void;
  hudStyle?: React.CSSProperties;
  xPercent?: number;
  yPercent?: number;
  isHiddenByModal?: boolean;
  isEditingHud?: boolean;
  isSelectedInEdit?: boolean;
  onStartHudDrag?: (e: React.PointerEvent) => void;
  onEnterHudEdit?: () => void;
}

const ONLINE_MINIMIZED_STORAGE_KEY = 'lamina_crepusculo_online_bar_minimized_v1';

export const OnlineServerPanel: React.FC<OnlineServerPanelProps> = ({
  status,
  statusDetail,
  serverName,
  gameVersion,
  onlineCount,
  maxPlayers,
  players,
  messages,
  onSendChat,
  onReturnToHub,
  hudStyle,
  xPercent = 65,
  yPercent = 14,
  isHiddenByModal = false,
  isEditingHud = false,
  isSelectedInEdit = false,
  onStartHudDrag,
  onEnterHudEdit,
}) => {
  const [isBarMinimized, setIsBarMinimized] = useState<boolean>(() => {
    try {
      return localStorage.getItem(ONLINE_MINIMIZED_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'chat' | 'players'>('players');
  const [draft, setDraft] = useState('');
  const [unreadCount, setUnreadCount] = useState(0);
  const prevMsgCountRef = useRef(messages.length);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const toggleBarMinimized = (nextMin: boolean) => {
    setIsBarMinimized(nextMin);
    if (nextMin) {
      setDrawerOpen(false);
    }
    try {
      localStorage.setItem(ONLINE_MINIMIZED_STORAGE_KEY, nextMin ? '1' : '0');
    } catch {
      // Ignore storage errors
    }
  };

  useEffect(() => {
    if (messages.length > prevMsgCountRef.current) {
      if (isBarMinimized || !drawerOpen || activeTab !== 'chat') {
        setUnreadCount((c) => Math.min(99, c + (messages.length - prevMsgCountRef.current)));
      }
    }
    prevMsgCountRef.current = messages.length;
  }, [messages.length, isBarMinimized, drawerOpen, activeTab]);

  useEffect(() => {
    if (!isBarMinimized && drawerOpen && activeTab === 'chat') {
      setUnreadCount(0);
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isBarMinimized, drawerOpen, activeTab, messages.length]);

  useEffect(() => {
    if (isEditingHud && drawerOpen) {
      setDrawerOpen(false);
    }
  }, [isEditingHud, drawerOpen]);

  const handleSubmitChat = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draft.trim();
    if (!cleaned) return;
    onSendChat(cleaned);
    setDraft('');
  };

  const statusLabel =
    status === 'connected'
      ? 'Online'
      : status === 'connecting'
      ? 'Conectando...'
      : status === 'reconnecting'
      ? 'Reconectando...'
      : status === 'version_mismatch'
      ? 'Versão Desatualizada'
      : status === 'server_full'
      ? 'Servidor Lotado'
      : 'Desconectado';

  const statusColor =
    status === 'connected'
      ? 'text-[#7fd99a]'
      : status === 'connecting' || status === 'reconnecting'
      ? 'text-[#f2c97d]'
      : 'text-[#f08b8b]';

  // Blocking overlay if server rejects the session due to outdated game version or full capacity
  if (status === 'version_mismatch' || status === 'server_full') {
    const isVersion = status === 'version_mismatch';
    return (
      <div className="fixed inset-0 z-[115] flex items-center justify-center bg-[#0d1018]/92 px-4">
        <div className="w-full max-w-md bg-[#151924] woodblock-panel-gold p-6 text-[#E6DCC8] space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 hanko-seal flex items-center justify-center font-display text-sm font-black shrink-0">
              {isVersion ? '版' : '満'}
            </div>
            <div>
              <p className="text-[11px] text-[#C5A059] font-bold">
                {serverName} · v{gameVersion}
              </p>
              <h3 className="font-display text-lg font-extrabold text-[#E6DCC8]">
                {isVersion ? 'Atualização Necessária' : 'Servidor Único Lotado'}
              </h3>
            </div>
          </div>

          <p className="text-xs leading-relaxed text-[#E6DCC8]/85">
            {statusDetail ||
              (isVersion
                ? 'O modo online funciona apenas na versão mais recente do jogo. Atualize a página para carregar a versão mais nova.'
                : `O servidor único atingiu o limite máximo de ${maxPlayers} jogadores simultâneos.`)}
          </p>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#C5A059]/25">
            <button
              type="button"
              onClick={onReturnToHub}
              className="woodblock-btn px-3 py-1.5 bg-[#1B263B] hover:bg-[#263550] text-[#E6DCC8] text-xs font-bold cursor-pointer"
            >
              Voltar ao Menu
            </button>
            {isVersion && (
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="woodblock-btn px-3.5 py-1.5 bg-[#8B1E24] hover:bg-[#a6262d] text-[#E6DCC8] outline outline-1 outline-[#C5A059] -outline-offset-2 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Atualizar Jogo</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Yield cleanly whenever tables, menus, fitting room, or wake-up cutscene are open
  if (isHiddenByModal) {
    return null;
  }

  // Smart drawer anchoring so open Sala/Chat never clips off edges or covers bottom controls
  const openUpward = yPercent > 62;
  const drawerHorizAlign =
    xPercent > 65 ? 'right-0' : xPercent < 35 ? 'left-0' : 'left-1/2 -translate-x-1/2';
  const drawerVertClass = openUpward ? 'bottom-full mb-1.5' : 'top-full mt-1.5';

  return (
    <div
      data-ui-modal="true"
      style={
        hudStyle ?? {
          left: '65%',
          top: '14%',
          transform: 'translate(-50%, -50%)',
        }
      }
      onPointerDown={(e) => {
        if (isEditingHud && onStartHudDrag) {
          onStartHudDrag(e);
          return;
        }
        e.stopPropagation();
      }}
      className={`fixed pointer-events-auto select-none ${
        drawerOpen ? 'z-30' : 'z-20'
      } ${
        isEditingHud
          ? isSelectedInEdit
            ? 'ring-2 ring-[#FACC15] shadow-[0_0_14px_rgba(250,204,21,0.55)] cursor-grab active:cursor-grabbing'
            : 'ring-2 ring-[#C5A059] cursor-grab active:cursor-grabbing'
          : ''
      }`}
    >
      <div className="relative flex flex-col items-center">
        {isBarMinimized && !isEditingHud ? (
          /* Minimized Compact Woodblock Seal */
          <div className="flex items-center gap-1.5 bg-[#141822]/94 border-2 border-[#121316] outline outline-1 outline-[#C5A059]/75 -outline-offset-2 px-2 py-1 text-[10px] text-[#E6DCC8] shadow-[2px_2px_0_#121316]">
            <button
              type="button"
              onClick={() => toggleBarMinimized(false)}
              title="Expandir painel do Servidor Online e Chat"
              className="flex items-center gap-1.5 cursor-pointer hover:text-[#C5A059]"
            >
              <Globe className={`w-3 h-3 shrink-0 ${statusColor}`} />
              <span className="font-mono-tabular font-extrabold text-[#C5A059] whitespace-nowrap">
                {onlineCount}/{maxPlayers}
              </span>
              {unreadCount > 0 && (
                <span className="px-1 bg-[#8B1E24] text-[#E6DCC8] font-mono-tabular text-[9px] font-black leading-tight">
                  {unreadCount}
                </span>
              )}
              <Maximize2 className="w-3 h-3 text-[#C5A059]" />
            </button>
            {onEnterHudEdit && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onEnterHudEdit();
                }}
                title="Mover e editar tamanho deste painel"
                aria-label="Editar posição do servidor"
                className="pl-1 border-l border-[#C5A059]/30 text-[#E6DCC8]/75 hover:text-[#C5A059] cursor-pointer"
              >
                <Move className="w-3 h-3" />
              </button>
            )}
          </div>
        ) : (
          /* Standard Compact Online Server Bar */
          <div className="flex items-center gap-1.5 bg-[#141822]/95 border-2 border-[#121316] outline outline-1 outline-[#C5A059]/70 -outline-offset-2 px-2.5 py-1 text-[10px] text-[#E6DCC8] shadow-[2px_2px_0_#121316]">
            <Globe className={`w-3.5 h-3.5 shrink-0 ${statusColor}`} />
            <span className="font-bold whitespace-nowrap">{statusLabel}</span>
            <span aria-hidden="true" className="text-[#C5A059]/45">
              ·
            </span>
            <span className="font-mono-tabular text-[#C5A059] font-extrabold whitespace-nowrap">
              {onlineCount}/{maxPlayers}
            </span>
            <span className="hidden md:inline font-mono-tabular text-[9px] text-[#E6DCC8]/65">
              v{gameVersion}
            </span>

            {isEditingHud ? (
              <span className="ml-1 px-1.5 py-0.5 bg-[#C5A059] text-[#121316] text-[9px] font-black whitespace-nowrap">
                Arraste · HUD
              </span>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setDrawerOpen((prev) => !prev)}
                  className={`ml-0.5 px-1.5 py-0.5 border border-[#C5A059]/55 text-[9.5px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                    drawerOpen
                      ? 'bg-[#8B1E24] text-[#E6DCC8]'
                      : 'bg-[#1B263B] hover:bg-[#2a3954] text-[#E6DCC8]'
                  }`}
                >
                  {drawerOpen ? (
                    <>
                      <X className="w-3 h-3" />
                      <span>Fechar</span>
                    </>
                  ) : (
                    <>
                      <Users className="w-3 h-3 text-[#C5A059]" />
                      <span>Sala</span>
                      {unreadCount > 0 && (
                        <span className="ml-0.5 px-1 bg-[#8B1E24] text-[#E6DCC8] font-mono-tabular text-[9px] font-black">
                          {unreadCount}
                        </span>
                      )}
                    </>
                  )}
                </button>

                {onEnterHudEdit && (
                  <button
                    type="button"
                    onClick={onEnterHudEdit}
                    title="Mover e editar tamanho do painel online"
                    aria-label="Editar posição do painel online"
                    className="p-0.5 bg-[#1B263B] hover:bg-[#2a3954] border border-[#C5A059]/45 text-[#C5A059] cursor-pointer"
                  >
                    <Move className="w-3 h-3" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => toggleBarMinimized(true)}
                  title="Minimizar barra de jogadores e chat"
                  aria-label="Minimizar painel online"
                  className="p-0.5 bg-[#1B263B] hover:bg-[#2a3954] border border-[#C5A059]/45 text-[#E6DCC8] cursor-pointer"
                >
                  <Minimize2 className="w-3 h-3" />
                </button>
              </>
            )}
          </div>
        )}

        {/* Collapsible Online Players & Live Chat Drawer */}
        {!isBarMinimized && !isEditingHud && drawerOpen && (
          <div
            className={`absolute ${drawerHorizAlign} ${drawerVertClass} w-[min(90vw,320px)] bg-[#141822]/97 border-2 border-[#121316] outline outline-1 outline-[#C5A059]/75 -outline-offset-2 text-[#E6DCC8] shadow-2xl`}
            onKeyDown={(e) => e.stopPropagation()}
            onKeyUp={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-2 py-1 bg-[#10131c] border-b border-[#C5A059]/30 text-[10px]">
              <span className="font-bold text-[#C5A059] truncate">
                {serverName} · {onlineCount}/{maxPlayers}
              </span>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  title="Minimizar sala e chat"
                  aria-label="Minimizar sala e chat"
                  className="px-1.5 py-0.5 bg-[#1B263B] hover:bg-[#2a3954] border border-[#C5A059]/40 text-[#E6DCC8] cursor-pointer"
                >
                  <Minimize2 className="w-2.5 h-2.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  title="Fechar sala"
                  aria-label="Fechar sala"
                  className="px-1.5 py-0.5 bg-[#8B1E24] hover:bg-[#a6262d] border border-[#121316] text-[#E6DCC8] cursor-pointer"
                >
                  <X className="w-2.5 h-2.5" />
                </button>
              </div>
            </div>

            <div className="flex items-center border-b border-[#C5A059]/25">
              <button
                type="button"
                onClick={() => setActiveTab('players')}
                className={`flex-1 py-1.5 text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                  activeTab === 'players'
                    ? 'bg-[#8B1E24] text-[#E6DCC8]'
                    : 'bg-[#181d2a] text-[#E6DCC8]/75 hover:text-[#E6DCC8]'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Jogadores ({players.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('chat')}
                className={`flex-1 py-1.5 text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                  activeTab === 'chat'
                    ? 'bg-[#8B1E24] text-[#E6DCC8]'
                    : 'bg-[#181d2a] text-[#E6DCC8]/75 hover:text-[#E6DCC8]'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Chat do Servidor</span>
              </button>
            </div>

            {activeTab === 'players' ? (
              <div className="max-h-48 overflow-y-auto divide-y divide-[#C5A059]/15 px-3 py-1.5">
                {players.map((p) => (
                  <div key={p.id} className="py-1.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-bold text-[#E6DCC8] truncate">
                        {p.name}
                        {p.isSelf && (
                          <span className="ml-1.5 text-[10px] text-[#C5A059] font-semibold">
                            (Você)
                          </span>
                        )}
                      </p>
                      <p className="text-[10px] text-[#E6DCC8]/65 truncate">
                        {p.slayerRankLabel} · Poder {p.geralPower.toLocaleString('pt-BR')}
                      </p>
                    </div>
                    <span className="font-mono-tabular text-[10px] text-[#C5A059] shrink-0">
                      {p.isSelf ? 'Aqui' : `${Math.round(p.distanceMeters)}m`}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col">
                <div className="h-40 overflow-y-auto px-3 py-2 space-y-1.5 text-xs">
                  {messages.length === 0 ? (
                    <p className="text-[11px] text-[#E6DCC8]/55 italic text-center py-5">
                      Nenhuma mensagem ainda. Cumprimente os caçadores do servidor!
                    </p>
                  ) : (
                    messages.map((m) => (
                      <div key={m.id} className="leading-snug break-words">
                        <span className="font-bold text-[#C5A059]">{m.senderName}: </span>
                        <span className="text-[#E6DCC8]/90">{m.text}</span>
                      </div>
                    ))
                  )}
                  <div ref={chatEndRef} />
                </div>

                <form
                  onSubmit={handleSubmitChat}
                  className="flex items-center gap-1.5 border-t border-[#C5A059]/25 p-2 bg-[#10131c]"
                >
                  <input
                    type="text"
                    value={draft}
                    maxLength={160}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Enviar mensagem..."
                    className="flex-1 min-w-0 bg-[#191f2d] border border-[#C5A059]/40 px-2 py-1 text-xs text-[#E6DCC8] placeholder:text-[#E6DCC8]/40 focus:outline-none focus:border-[#C5A059]"
                  />
                  <button
                    type="submit"
                    disabled={!draft.trim() || status !== 'connected'}
                    aria-label="Enviar mensagem"
                    className="px-2.5 py-1 bg-[#8B1E24] hover:bg-[#a6262d] disabled:opacity-45 text-[#E6DCC8] text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Send className="w-3 h-3" />
                  </button>
                </form>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
