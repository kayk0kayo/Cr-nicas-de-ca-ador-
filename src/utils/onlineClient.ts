import {
  GAME_VERSION,
  ONLINE_PROTOCOL_VERSION,
  WS_CLOSE_SERVER_FULL,
  WS_CLOSE_VERSION_MISMATCH,
  type ClientToServerMessage,
  type OnlineChatMessage,
  type OnlinePlayerProfile,
  type OnlinePlayerSnapshot,
  type OnlinePlayerStateUpdate,
  type ServerStatusResponse,
  type ServerToClientMessage,
} from '../shared/onlineProtocol';

export type OnlineConnectionStatus =
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'version_mismatch'
  | 'server_full'
  | 'disconnected';

export interface OnlineClientCallbacks {
  onStatusChange?: (status: OnlineConnectionStatus, detail?: string) => void;
  onInit?: (payload: {
    selfId: string;
    serverName: string;
    latestVersion: string;
    maxPlayers: number;
    worldClockBaseMs: number;
    players: OnlinePlayerSnapshot[];
    recentChat: OnlineChatMessage[];
  }) => void;
  onPlayerJoined?: (player: OnlinePlayerSnapshot, onlineCount: number) => void;
  onPlayerLeft?: (playerId: string, onlineCount: number) => void;
  onPlayerState?: (playerId: string, state: OnlinePlayerStateUpdate) => void;
  onPlayerProfile?: (playerId: string, profile: OnlinePlayerProfile) => void;
  onChatMessage?: (message: OnlineChatMessage) => void;
  onVersionMismatch?: (requiredVersion: string, message: string) => void;
  onServerFull?: (onlineCount: number, maxPlayers: number, message: string) => void;
}

export async function fetchOnlineServerStatus(): Promise<ServerStatusResponse> {
  const params = new URLSearchParams({
    clientVersion: GAME_VERSION,
    protocolVersion: String(ONLINE_PROTOCOL_VERSION),
  });
  const response = await fetch(`/api/server/status?${params.toString()}`, {
    method: 'GET',
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`Status HTTP ${response.status}`);
  }
  return (await response.json()) as ServerStatusResponse;
}

function buildWebSocketUrl(): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws/online`;
}

export class OnlineMultiplayerClient {
  private ws: WebSocket | null = null;
  private disposed = false;
  private reconnectAttempts = 0;
  private reconnectTimer: number | null = null;
  private pingTimer: number | null = null;
  private lastStateSentAt = 0;
  private lastSentAction: string = 'idle';
  private lastSentX = NaN;
  private lastSentY = NaN;
  private lastSentZ = NaN;
  private lastSentYaw = NaN;

  private currentProfile: OnlinePlayerProfile;
  private currentState: OnlinePlayerStateUpdate;
  private readonly callbacks: OnlineClientCallbacks;

  public selfId: string | null = null;

  constructor(
    initialProfile: OnlinePlayerProfile,
    initialState: OnlinePlayerStateUpdate,
    callbacks: OnlineClientCallbacks
  ) {
    this.currentProfile = initialProfile;
    this.currentState = initialState;
    this.callbacks = callbacks;
  }

  public connect() {
    if (this.disposed) return;
    this.clearTimers();
    this.callbacks.onStatusChange?.(
      this.reconnectAttempts > 0 ? 'reconnecting' : 'connecting'
    );

    let ws: WebSocket;
    try {
      ws = new WebSocket(buildWebSocketUrl());
    } catch {
      this.scheduleReconnect();
      return;
    }

    this.ws = ws;

    ws.addEventListener('open', () => {
      if (this.disposed || this.ws !== ws) {
        ws.close();
        return;
      }
      this.reconnectAttempts = 0;
      this.sendRaw({
        type: 'join',
        clientVersion: GAME_VERSION,
        protocolVersion: ONLINE_PROTOCOL_VERSION,
        profile: this.currentProfile,
        state: this.currentState,
      });

      this.pingTimer = window.setInterval(() => {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
          this.sendRaw({ type: 'ping', clientTimeMs: Date.now() });
        }
      }, 12_000);
    });

    ws.addEventListener('message', (event) => {
      if (this.disposed || this.ws !== ws) return;
      let msg: ServerToClientMessage;
      try {
        msg = JSON.parse(String(event.data)) as ServerToClientMessage;
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;

      switch (msg.type) {
        case 'init':
          this.selfId = msg.selfId;
          this.callbacks.onStatusChange?.('connected');
          this.callbacks.onInit?.({
            selfId: msg.selfId,
            serverName: msg.serverName,
            latestVersion: msg.latestVersion,
            maxPlayers: msg.maxPlayers,
            worldClockBaseMs: msg.worldClockBaseMs,
            players: msg.players,
            recentChat: msg.recentChat,
          });
          break;
        case 'player:joined':
          this.callbacks.onPlayerJoined?.(msg.player, msg.onlineCount);
          break;
        case 'player:left':
          this.callbacks.onPlayerLeft?.(msg.playerId, msg.onlineCount);
          break;
        case 'player:state':
          this.callbacks.onPlayerState?.(msg.playerId, msg.state);
          break;
        case 'player:profile':
          this.callbacks.onPlayerProfile?.(msg.playerId, msg.profile);
          break;
        case 'chat:message':
          this.callbacks.onChatMessage?.(msg.message);
          break;
        case 'version_mismatch':
          this.callbacks.onStatusChange?.('version_mismatch', msg.message);
          this.callbacks.onVersionMismatch?.(msg.requiredVersion, msg.message);
          break;
        case 'server_full':
          this.callbacks.onStatusChange?.('server_full', msg.message);
          this.callbacks.onServerFull?.(msg.onlineCount, msg.maxPlayers, msg.message);
          break;
        default:
          break;
      }
    });

    ws.addEventListener('close', (event) => {
      if (this.ws === ws) {
        this.ws = null;
      }
      if (this.pingTimer !== null) {
        window.clearInterval(this.pingTimer);
        this.pingTimer = null;
      }
      if (this.disposed) return;

      if (event.code === WS_CLOSE_VERSION_MISMATCH) {
        this.callbacks.onStatusChange?.(
          'version_mismatch',
          'O modo online exige a versão mais recente do jogo.'
        );
        return;
      }
      if (event.code === WS_CLOSE_SERVER_FULL) {
        this.callbacks.onStatusChange?.(
          'server_full',
          'O servidor único está lotado no momento.'
        );
        return;
      }
      this.scheduleReconnect();
    });

    ws.addEventListener('error', () => {
      // Browser fires 'close' immediately after 'error', which handles reconnection cleanly
    });
  }

  public sendState(state: OnlinePlayerStateUpdate, force = false) {
    this.currentState = state;
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.selfId) return;

    const now = performance.now();
    const actionChanged = state.actionState !== this.lastSentAction;
    const moved =
      Number.isNaN(this.lastSentX) ||
      Math.abs(state.x - this.lastSentX) > 0.025 ||
      Math.abs(state.y - this.lastSentY) > 0.025 ||
      Math.abs(state.z - this.lastSentZ) > 0.025 ||
      Math.abs(state.yaw - this.lastSentYaw) > 0.03;

    const minInterval = actionChanged ? 28 : moved ? 55 : 450;
    if (!force && now - this.lastStateSentAt < minInterval) return;

    this.lastStateSentAt = now;
    this.lastSentAction = state.actionState;
    this.lastSentX = state.x;
    this.lastSentY = state.y;
    this.lastSentZ = state.z;
    this.lastSentYaw = state.yaw;

    this.sendRaw({ type: 'state', state });
  }

  public sendProfile(profile: OnlinePlayerProfile) {
    this.currentProfile = profile;
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.selfId) return;
    this.sendRaw({ type: 'profile', profile });
  }

  public sendChat(text: string): boolean {
    const trimmed = text.trim();
    if (!trimmed || !this.ws || this.ws.readyState !== WebSocket.OPEN || !this.selfId) {
      return false;
    }
    this.sendRaw({ type: 'chat', text: trimmed.slice(0, 160) });
    return true;
  }

  public disconnect() {
    this.disposed = true;
    this.clearTimers();
    if (this.ws) {
      try {
        this.ws.close(1000, 'Client left online world');
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.selfId = null;
    this.callbacks.onStatusChange?.('disconnected');
  }

  private sendRaw(msg: ClientToServerMessage) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    try {
      this.ws.send(JSON.stringify(msg));
    } catch {
      // ignore
    }
  }

  private scheduleReconnect() {
    if (this.disposed) return;
    this.reconnectAttempts += 1;
    const delayMs = Math.min(8_000, 1_500 * Math.pow(1.45, this.reconnectAttempts - 1));
    this.callbacks.onStatusChange?.('reconnecting');
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, delayMs);
  }

  private clearTimers() {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }
}
