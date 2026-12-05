import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Crown,
  Globe,
  LogOut,
  Maximize2,
  MessageSquare,
  Minimize2,
  Move,
  RefreshCw,
  Search,
  Send,
  Shield,
  Swords,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  OnlineChatMessage,
  OnlinePartyInvite,
  OnlinePartySnapshot,
} from '../shared/onlineProtocol';
import type { OnlineConnectionStatus } from '../utils/onlineClient';

export interface OnlinePlayerHudEntry {
  id: string;
  name: string;
  geralPower: number;
  slayerRankLabel: string;
  distanceMeters: number;
  isSelf: boolean;
  partyId: string | null;
  inSafeZone: boolean;
  isKnockedOut: boolean;
}

export interface OnlineServerPanelProps {
  status: OnlineConnectionStatus;
  statusDetail: string | null;
  serverName: string;
  gameVersion: string;
  onlineCount: number;
  maxPlayers: number;
  selfId: string | null;
  players: OnlinePlayerHudEntry[];
  parties: OnlinePartySnapshot[];
  pendingInvite: OnlinePartyInvite | null;
  inSafeZone: boolean;
  knockoutRemainingSec: number;
  messages: OnlineChatMessage[];
  onSendChat: (text: string) => void;
  onCreateParty: () => void;
  onInviteParty: (targetPlayerId: string) => void;
  onRespondPartyInvite: (inviteId: string, accept: boolean) => void;
  onLeaveParty: () => void;
  onKickPartyMember: (targetPlayerId: string) => void;
  onReconnect?: () => void;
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

export const OnlineServerPanel: React.FC<OnlineServerPanelProps> = React.memo(({
  status,
  statusDetail,
  serverName,
  gameVersion,
  onlineCount,
  maxPlayers,
  selfId,
  players,
  parties,
  pendingInvite,
  inSafeZone,
  knockoutRemainingSec,
  messages,
  onSendChat,
  onCreateParty,
  onInviteParty,
  onRespondPartyInvite,
  onLeaveParty,
  onKickPartyMember,
  onReconnect,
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
  const [activeTab, setActiveTab] = useState<'players' | 'party' | 'chat'>('players');
  const [playerQuery, setPlayerQuery] = useState('');
  const [recentlyInvitedIds, setRecentlyInvitedIds] = useState<Record<string, boolean>>({});
  const [draft, setDraft] = useState('');
  const [unreadCount, setUnreadCount] = useState(0);
  const lastSeenMsgIdRef = useRef<string | null>(null);
  const hydratedChatRef = useRef(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const inviteTimersRef = useRef<Map<string, number>>(new Map());

  const myParty = useMemo(
    () => (selfId ? parties.find((pt) => pt.memberIds.includes(selfId)) ?? null : null),
    [parties, selfId]
  );
  const amPartyLeader = Boolean(myParty && selfId && myParty.leaderId === selfId);

  const partyMemberEntries = useMemo(() => {
    if (!myParty) return [];
    const byId = new Map(players.map((p) => [p.id, p]));
    return myParty.memberIds
      .map((mid) => byId.get(mid))
      .filter((p): p is OnlinePlayerHudEntry => Boolean(p));
  }, [myParty, players]);

  const filteredPlayers = useMemo(() => {
    const q = playerQuery.trim().toLowerCase();
    if (!q) return players;
    return players.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.slayerRankLabel.toLowerCase().includes(q)
    );
  }, [players, playerQuery]);

  const toggleBarMinimized = useCallback((nextMin: boolean) => {
    setIsBarMinimized(nextMin);
    if (nextMin) {
      setDrawerOpen(false);
    }
    try {
      localStorage.setItem(ONLINE_MINIMIZED_STORAGE_KEY, nextMin ? '1' : '0');
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleInvitePlayer = useCallback(
    (targetPlayerId: string) => {
      onInviteParty(targetPlayerId);
      setRecentlyInvitedIds((prev) => ({ ...prev, [targetPlayerId]: true }));
      const existingTimer = inviteTimersRef.current.get(targetPlayerId);
      if (existingTimer !== undefined) {
        window.clearTimeout(existingTimer);
      }
      const timerId = window.setTimeout(() => {
        inviteTimersRef.current.delete(targetPlayerId);
        setRecentlyInvitedIds((prev) => {
          if (!prev[targetPlayerId]) return prev;
          const next = { ...prev };
          delete next[targetPlayerId];
          return next;
        });
      }, 4000);
      inviteTimersRef.current.set(targetPlayerId, timerId);
    },
    [onInviteParty]
  );

  useEffect(() => {
    const timers = inviteTimersRef.current;
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      timers.clear();
    };
  }, []);

  useEffect(() => {
    if (!drawerOpen || isBarMinimized || isEditingHud) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [drawerOpen, isBarMinimized, isEditingHud]);

  useEffect(() => {
    if (messages.length === 0) {
      lastSeenMsgIdRef.current = null;
      return;
    }
    const latestId = messages[messages.length - 1].id;
    // Skip counting initial chat history received on join as unread
    if (!hydratedChatRef.current) {
      hydratedChatRef.current = true;
      lastSeenMsgIdRef.current = latestId;
      return;
    }
    if (latestId === lastSeenMsgIdRef.current) return;

    let newlyArrived = 0;
    const prevIdx = lastSeenMsgIdRef.current
      ? messages.findIndex((m) => m.id === lastSeenMsgIdRef.current)
      : -1;
    if (prevIdx >= 0) {
      newlyArrived = messages.length - 1 - prevIdx;
    } else {
      newlyArrived = 1;
    }
    lastSeenMsgIdRef.current = latestId;

    if (newlyArrived > 0 && (isBarMinimized || !drawerOpen || activeTab !== 'chat')) {
      setUnreadCount((c) => Math.min(99, c + newlyArrived));
    }
  }, [messages, isBarMinimized, drawerOpen, activeTab]);

  useEffect(() => {
    if (!isBarMinimized && drawerOpen && activeTab === 'chat') {
      setUnreadCount(0);
      if (messages.length > 0) {
        lastSeenMsgIdRef.current = messages[messages.length - 1].id;
      }
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isBarMinimized, drawerOpen, activeTab, messages]);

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
            {isVersion ? (
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="woodblock-btn px-3.5 py-1.5 bg-[#8B1E24] hover:bg-[#a6262d] text-[#E6DCC8] outline outline-1 outline-[#C5A059] -outline-offset-2 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Atualizar Jogo</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onReconnect}
                className="woodblock-btn px-3.5 py-1.5 bg-[#8B1E24] hover:bg-[#a6262d] text-[#E6DCC8] outline outline-1 outline-[#C5A059] -outline-offset-2 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Tentar Novamente</span>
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

  const openUpward = yPercent > 62;
  const drawerHorizAlign =
    xPercent > 65 ? 'right-0' : xPercent < 35 ? 'left-0' : 'left-1/2 -translate-x-1/2';
  const drawerVertClass = openUpward ? 'bottom-full mb-1.5' : 'top-full mt-1.5';

  return (
    <>
      {/* Non-intrusive Party Invite Banner */}
      {pendingInvite && !isEditingHud && (
        <div
          data-ui-modal="true"
          onPointerDown={(e) => e.stopPropagation()}
          className="fixed top-16 left-1/2 -translate-x-1/2 z-[65] w-[min(92vw,340px)] bg-[#141822]/96 border-2 border-[#121316] outline outline-1 outline-[#C5A059] -outline-offset-2 px-3 py-2.5 text-[#E6DCC8] shadow-2xl"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[10px] font-bold text-[#C5A059]">Convite de Party</p>
              <p className="text-xs font-semibold text-[#E6DCC8] leading-snug mt-0.5">
                <span className="font-extrabold text-[#F5D78E]">
                  {pendingInvite.fromPlayerName}
                </span>{' '}
                convidou você para formar grupo.
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
              <button
                type="button"
                onClick={() => onRespondPartyInvite(pendingInvite.inviteId, true)}
                className="px-2 py-1 bg-[#1e5c3b] hover:bg-[#27754c] border border-[#7fd99a]/60 text-[#E6DCC8] text-[10px] font-extrabold flex items-center gap-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C5A059] focus-visible:outline-offset-1"
              >
                <Check className="w-3 h-3" />
                <span>Aceitar</span>
              </button>
              <button
                type="button"
                onClick={() => onRespondPartyInvite(pendingInvite.inviteId, false)}
                className="px-2 py-1 bg-[#8B1E24] hover:bg-[#a6262d] border border-[#121316] text-[#E6DCC8] text-[10px] font-bold flex items-center gap-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C5A059] focus-visible:outline-offset-1"
              >
                <X className="w-3 h-3" />
                <span>Recusar</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PvP Knockdown Recovery Bar (stands back up in place after ~6s) */}
      {knockoutRemainingSec > 0 && (
        <div
          data-ui-modal="true"
          className="fixed inset-x-0 bottom-24 z-[64] flex justify-center pointer-events-none px-4"
        >
          <div className="w-full max-w-xs bg-[#141822]/94 border-2 border-[#121316] outline outline-1 outline-[#8B1E24] -outline-offset-2 px-4 py-2.5 text-center shadow-2xl">
            <p className="font-display text-sm font-black text-[#f08b8b] tracking-wide">
              NOCAUTEADO EM DUELO PVP
            </p>
            <p className="text-[11px] text-[#E6DCC8]/85 mt-0.5">
              Levantando no local em{' '}
              <span className="font-mono-tabular font-extrabold text-[#C5A059]">
                {knockoutRemainingSec.toFixed(1)}s
              </span>
            </p>
            <div className="mt-2 h-1.5 w-full bg-[#0c0f16] border border-[#C5A059]/30 overflow-hidden">
              <div
                className="h-full bg-[#C5A059] transition-[width] duration-100"
                style={{
                  width: `${Math.max(0, Math.min(100, ((6 - knockoutRemainingSec) / 6) * 100))}%`,
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Draggable / Minimizable Online Server HUD Panel */}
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
                title="Expandir painel do Servidor Online, Party e Chat"
                className="flex items-center gap-1.5 cursor-pointer hover:text-[#C5A059] focus-visible:outline-2 focus-visible:outline-[#C5A059] focus-visible:outline-offset-1"
              >
                <Globe className={`w-3 h-3 shrink-0 ${statusColor}`} />
                <span className="font-mono-tabular font-extrabold text-[#C5A059] whitespace-nowrap">
                  {onlineCount}/{maxPlayers}
                </span>
                {myParty && (
                  <span className="font-mono-tabular text-[9px] font-bold text-[#7fd99a]">
                    P:{myParty.memberIds.length}
                  </span>
                )}
                {inSafeZone ? (
                  <Shield className="w-3 h-3 text-[#7fd99a]" aria-label="Zona Segura" />
                ) : (
                  <Swords className="w-3 h-3 text-[#f08b8b]" aria-label="Zona PvP" />
                )}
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
                  className="pl-1 border-l border-[#C5A059]/30 text-[#E6DCC8]/75 hover:text-[#C5A059] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C5A059] focus-visible:outline-offset-1"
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
              <span
                title={
                  inSafeZone
                    ? 'Dentro de Vila (Zona Segura · PvP desativado)'
                    : 'Fora das Vilas (Zona PvP Livre)'
                }
                className={`hidden sm:inline-flex items-center gap-1 pl-1 border-l border-[#C5A059]/30 text-[9.5px] font-bold whitespace-nowrap ${
                  inSafeZone ? 'text-[#7fd99a]' : 'text-[#f08b8b]'
                }`}
              >
                {inSafeZone ? (
                  <>
                    <Shield className="w-3 h-3" />
                    <span>Vila</span>
                  </>
                ) : (
                  <>
                    <Swords className="w-3 h-3" />
                    <span>PvP</span>
                  </>
                )}
              </span>

              {isEditingHud ? (
                <span className="ml-1 px-1.5 py-0.5 bg-[#C5A059] text-[#121316] text-[9px] font-black whitespace-nowrap">
                  Arraste · HUD
                </span>
              ) : (
                <>
                  {status === 'disconnected' && onReconnect && (
                    <button
                      type="button"
                      onClick={onReconnect}
                      title="Reconectar ao servidor online"
                      className="ml-0.5 px-1.5 py-0.5 bg-[#8B1E24] hover:bg-[#a6262d] border border-[#C5A059]/70 text-[#E6DCC8] text-[9.5px] font-extrabold flex items-center gap-1 cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#C5A059] focus-visible:outline-offset-1"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Reconectar</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setDrawerOpen((prev) => !prev)}
                    className={`ml-0.5 px-1.5 py-0.5 border border-[#C5A059]/55 text-[9.5px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#C5A059] focus-visible:outline-offset-1 ${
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
                        <span>{myParty ? `Party (${myParty.memberIds.length})` : 'Sala'}</span>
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
                      className="p-0.5 bg-[#1B263B] hover:bg-[#2a3954] border border-[#C5A059]/45 text-[#C5A059] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C5A059] focus-visible:outline-offset-1"
                    >
                      <Move className="w-3 h-3" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => toggleBarMinimized(true)}
                    title="Minimizar barra de jogadores, party e chat"
                    aria-label="Minimizar painel online"
                    className="p-0.5 bg-[#1B263B] hover:bg-[#2a3954] border border-[#C5A059]/45 text-[#E6DCC8] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C5A059] focus-visible:outline-offset-1"
                  >
                    <Minimize2 className="w-3 h-3" />
                  </button>
                </>
              )}
            </div>
          )}

          {/* Collapsible Online Players, Party & Live Chat Drawer */}
          {!isBarMinimized && !isEditingHud && drawerOpen && (
            <div
              className={`absolute ${drawerHorizAlign} ${drawerVertClass} w-[min(92vw,340px)] bg-[#141822]/97 border-2 border-[#121316] outline outline-1 outline-[#C5A059]/75 -outline-offset-2 text-[#E6DCC8] shadow-2xl`}
              onKeyDown={(e) => e.stopPropagation()}
              onKeyUp={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-2.5 py-1.5 bg-[#10131c] border-b border-[#C5A059]/30 text-[10px]">
                <span className="font-bold text-[#C5A059] truncate">
                  {serverName} · v{gameVersion}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleBarMinimized(true)}
                    title="Minimizar barra online"
                    aria-label="Minimizar barra online"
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
                  className={`flex-1 py-1.5 text-[10.5px] font-bold flex items-center justify-center gap-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C5A059] focus-visible:-outline-offset-2 ${
                    activeTab === 'players'
                      ? 'bg-[#8B1E24] text-[#E6DCC8]'
                      : 'bg-[#181d2a] text-[#E6DCC8]/75 hover:text-[#E6DCC8]'
                  }`}
                >
                  <Users className="w-3 h-3" />
                  <span className="font-mono-tabular">Sala ({players.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('party')}
                  className={`flex-1 py-1.5 text-[10.5px] font-bold flex items-center justify-center gap-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C5A059] focus-visible:-outline-offset-2 ${
                    activeTab === 'party'
                      ? 'bg-[#8B1E24] text-[#E6DCC8]'
                      : 'bg-[#181d2a] text-[#E6DCC8]/75 hover:text-[#E6DCC8]'
                  }`}
                >
                  <Shield className="w-3 h-3" />
                  <span className="font-mono-tabular">
                    Party{myParty ? ` (${myParty.memberIds.length})` : ''}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('chat')}
                  className={`flex-1 py-1.5 text-[10.5px] font-bold flex items-center justify-center gap-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C5A059] focus-visible:-outline-offset-2 ${
                    activeTab === 'chat'
                      ? 'bg-[#8B1E24] text-[#E6DCC8]'
                      : 'bg-[#181d2a] text-[#E6DCC8]/75 hover:text-[#E6DCC8]'
                  }`}
                >
                  <MessageSquare className="w-3 h-3" />
                  <span>Chat</span>
                </button>
              </div>

              {activeTab === 'players' ? (
                <div className="flex flex-col">
                  {players.length >= 4 && (
                    <div className="px-2.5 pt-2 pb-1 bg-[#10131c] border-b border-[#C5A059]/15 flex items-center gap-1.5">
                      <Search className="w-3 h-3 text-[#C5A059]/75 shrink-0" />
                      <input
                        type="text"
                        value={playerQuery}
                        onChange={(e) => setPlayerQuery(e.target.value)}
                        placeholder="Buscar caçador na sala..."
                        aria-label="Buscar caçador na sala"
                        className="flex-1 min-w-0 bg-transparent text-[11px] text-[#E6DCC8] placeholder:text-[#E6DCC8]/40 focus:outline-none"
                      />
                      {playerQuery && (
                        <button
                          type="button"
                          onClick={() => setPlayerQuery('')}
                          aria-label="Limpar busca"
                          className="text-[#E6DCC8]/60 hover:text-[#E6DCC8] cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  )}
                  <div className="max-h-52 overflow-y-auto divide-y divide-[#C5A059]/15 px-3 py-1.5">
                    {filteredPlayers.length === 0 ? (
                      <p className="py-4 text-center text-[11px] text-[#E6DCC8]/60">
                        Nenhum caçador encontrado para &ldquo;{playerQuery}&rdquo;.
                      </p>
                    ) : (
                      filteredPlayers.map((p) => {
                        const isSameParty = Boolean(myParty && p.partyId === myParty.id);
                        const canInvite =
                          !p.isSelf && !isSameParty && (!myParty || amPartyLeader);
                        const wasJustInvited = Boolean(recentlyInvitedIds[p.id]);
                        return (
                          <div
                            key={p.id}
                            className="py-1.5 flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-bold text-[#E6DCC8] truncate flex items-center gap-1">
                                <span className="truncate">{p.name}</span>
                                {p.isSelf && (
                                  <span className="text-[10px] text-[#C5A059] font-semibold shrink-0">
                                    (Você)
                                  </span>
                                )}
                                {isSameParty && !p.isSelf && (
                                  <span className="text-[9.5px] text-[#7fd99a] font-bold shrink-0">
                                    · Party
                                  </span>
                                )}
                                {p.isKnockedOut && (
                                  <span className="text-[9.5px] text-[#f08b8b] font-bold shrink-0">
                                    · Nocaute
                                  </span>
                                )}
                              </p>
                              <p className="text-[10px] text-[#E6DCC8]/65 truncate">
                                {p.slayerRankLabel} · Poder{' '}
                                <span className="font-mono-tabular">
                                  {p.geralPower.toLocaleString('pt-BR')}
                                </span>{' '}
                                · {p.inSafeZone ? 'Vila Segura' : 'Área PvP'}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="font-mono-tabular text-[10px] text-[#C5A059]">
                                {p.isSelf ? 'Aqui' : `${Math.round(p.distanceMeters)}m`}
                              </span>
                              {canInvite && (
                                <button
                                  type="button"
                                  disabled={wasJustInvited}
                                  onClick={() => handleInvitePlayer(p.id)}
                                  title={
                                    wasJustInvited
                                      ? `Convite enviado para ${p.name}`
                                      : `Convidar ${p.name} para Party`
                                  }
                                  className={`px-1.5 py-0.5 border text-[9.5px] font-bold flex items-center gap-0.5 focus-visible:outline-2 focus-visible:outline-[#C5A059] focus-visible:outline-offset-1 ${
                                    wasJustInvited
                                      ? 'bg-[#1e5c3b] border-[#7fd99a]/60 text-[#E6DCC8] cursor-default'
                                      : 'bg-[#1B263B] hover:bg-[#2a3d5e] border-[#C5A059]/50 text-[#C5A059] cursor-pointer'
                                  }`}
                                >
                                  {wasJustInvited ? (
                                    <>
                                      <Check className="w-3 h-3" />
                                      <span>Enviado</span>
                                    </>
                                  ) : (
                                    <UserPlus className="w-3 h-3" />
                                  )}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              ) : activeTab === 'party' ? (
                <div className="p-3 space-y-2.5 text-xs">
                  {!myParty ? (
                    <div className="space-y-2.5 text-center py-2">
                      <p className="text-[11px] text-[#E6DCC8]/80 leading-relaxed">
                        Forme uma Party sem limite de caçadores para invadir Ruínas juntos sem fogo
                        amigo e compartilhar XP com quem participar do combate.
                      </p>
                      <button
                        type="button"
                        onClick={onCreateParty}
                        disabled={status !== 'connected'}
                        className="w-full py-1.5 bg-[#8B1E24] hover:bg-[#a6262d] disabled:opacity-45 border border-[#C5A059]/70 text-[#E6DCC8] text-xs font-extrabold cursor-pointer"
                      >
                        Criar Party
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#C5A059]/25">
                        <div>
                          <p className="text-[11px] font-extrabold text-[#7fd99a]">
                            Party Ativa · {partyMemberEntries.length} caçador
                            {partyMemberEntries.length > 1 ? 'es' : ''}
                          </p>
                          <p className="text-[9.5px] text-[#E6DCC8]/65">
                            Fogo amigo desativado · Sem limite de membros
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={onLeaveParty}
                          className="px-2 py-1 bg-[#1B263B] hover:bg-[#8B1E24] border border-[#C5A059]/45 text-[#E6DCC8] text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <LogOut className="w-3 h-3" />
                          <span>Sair</span>
                        </button>
                      </div>

                      <div className="max-h-36 overflow-y-auto divide-y divide-[#C5A059]/15">
                        {partyMemberEntries.map((m) => {
                          const isLeader = m.id === myParty.leaderId;
                          return (
                            <div
                              key={m.id}
                              className="py-1.5 flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <p className="font-bold text-[#E6DCC8] truncate flex items-center gap-1">
                                  {isLeader && (
                                    <Crown className="w-3 h-3 text-[#FACC15] shrink-0" />
                                  )}
                                  <span className="truncate">{m.name}</span>
                                  {m.isSelf && (
                                    <span className="text-[9.5px] text-[#C5A059]">(Você)</span>
                                  )}
                                </p>
                                <p className="text-[9.5px] text-[#E6DCC8]/65">
                                  {m.isSelf ? 'Você' : `${Math.round(m.distanceMeters)}m`} · Poder{' '}
                                  {m.geralPower.toLocaleString('pt-BR')}
                                </p>
                              </div>
                              {amPartyLeader && !m.isSelf && (
                                <button
                                  type="button"
                                  onClick={() => onKickPartyMember(m.id)}
                                  title={`Remover ${m.name} da Party`}
                                  className="p-1 bg-[#1B263B] hover:bg-[#8B1E24] border border-[#C5A059]/35 text-[#E6DCC8] cursor-pointer"
                                >
                                  <UserMinus className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {amPartyLeader && (
                        <p className="text-[10px] text-[#C5A059]/85 pt-1 border-t border-[#C5A059]/20">
                          Use a aba <strong>Sala</strong> para convidar qualquer jogador online.
                        </p>
                      )}
                    </>
                  )}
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
    </>
  );
});
