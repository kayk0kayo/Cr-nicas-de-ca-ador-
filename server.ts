import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import {
  GAME_VERSION,
  MAX_ONLINE_PLAYERS,
  MIN_ONLINE_PLAYERS,
  ONLINE_PROTOCOL_VERSION,
  ONLINE_SERVER_ID,
  ONLINE_SERVER_NAME,
  sanitizeOnlineProfile,
  sanitizeOnlineState,
  sanitizePlainText,
  WS_CLOSE_INVALID_HANDSHAKE,
  WS_CLOSE_SERVER_FULL,
  WS_CLOSE_VERSION_MISMATCH,
  type ClientToServerMessage,
  type OnlineChatMessage,
  type OnlinePlayerSnapshot,
  type ServerStatusResponse,
  type ServerToClientMessage,
} from './src/shared/onlineProtocol.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Authoritative latest version required by the single online server.
const REQUIRED_GAME_VERSION = GAME_VERSION;

// Single authoritative server world clock anchor so Day/Night aligns across online players.
const WORLD_CLOCK_BASE_MS = Date.now();
const MAX_CHAT_HISTORY = 40;
const MAX_WS_PAYLOAD_BYTES = 16 * 1024;
const HEARTBEAT_INTERVAL_MS = 15_000;
const CLIENT_STALE_TIMEOUT_MS = 35_000;
const MIN_STATE_INTERVAL_MS = 28; // ~35 Hz cap per socket
const MIN_PROFILE_INTERVAL_MS = 350;
const MIN_CHAT_INTERVAL_MS = 1_100;
const MAX_PENDING_HANDSHAKES = 48;

interface ConnectedClient {
  id: string;
  ws: WebSocket;
  snapshot: OnlinePlayerSnapshot;
  lastHeartbeatAt: number;
  lastStateAt: number;
  lastProfileAt: number;
  lastChatAt: number;
}

let pendingHandshakes = 0;

// Single authoritative room for the entire game (supports >= 10 concurrent players; capped at MAX_ONLINE_PLAYERS = 24)
const onlineClients = new Map<string, ConnectedClient>();
const recentChat: OnlineChatMessage[] = [];

function sendJson(ws: WebSocket, payload: ServerToClientMessage) {
  if (ws.readyState !== WebSocket.OPEN) return;
  try {
    ws.send(JSON.stringify(payload));
  } catch {
    // Ignore transient closed-socket write races
  }
}

function broadcast(payload: ServerToClientMessage, excludeId?: string) {
  const encoded = JSON.stringify(payload);
  for (const [id, client] of onlineClients.entries()) {
    if (excludeId && id === excludeId) continue;
    if (client.ws.readyState === WebSocket.OPEN) {
      try {
        client.ws.send(encoded);
      } catch {
        // Skip broken socket; heartbeat/close handler will prune it
      }
    }
  }
}

function pushChatMessage(msg: OnlineChatMessage) {
  recentChat.push(msg);
  if (recentChat.length > MAX_CHAT_HISTORY) {
    recentChat.splice(0, recentChat.length - MAX_CHAT_HISTORY);
  }
  broadcast({ type: 'chat:message', message: msg });
}

function removePlayer(playerId: string) {
  const existing = onlineClients.get(playerId);
  if (!existing) return;
  onlineClients.delete(playerId);
  broadcast({
    type: 'player:left',
    playerId,
    onlineCount: onlineClients.size,
  });
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  // Authoritative read-only status & latest-version gate endpoint
  app.get('/api/server/status', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    const clientVersion =
      typeof req.query.clientVersion === 'string' ? req.query.clientVersion.trim() : '';
    const protocolQuery =
      typeof req.query.protocolVersion === 'string' ? Number(req.query.protocolVersion) : null;

    const versionMatches =
      (!clientVersion || clientVersion === REQUIRED_GAME_VERSION) &&
      (protocolQuery === null || protocolQuery === ONLINE_PROTOCOL_VERSION);
    const hasCapacity = onlineClients.size < MAX_ONLINE_PLAYERS;

    const reason: ServerStatusResponse['reason'] = !versionMatches
      ? 'version_mismatch'
      : !hasCapacity
      ? 'server_full'
      : 'ok';

    const payload: ServerStatusResponse = {
      serverId: ONLINE_SERVER_ID,
      serverName: ONLINE_SERVER_NAME,
      latestVersion: REQUIRED_GAME_VERSION,
      protocolVersion: ONLINE_PROTOCOL_VERSION,
      onlineCount: onlineClients.size,
      maxPlayers: MAX_ONLINE_PLAYERS,
      minSupportedPlayers: MIN_ONLINE_PLAYERS,
      compatible: versionMatches && hasCapacity,
      reason,
      serverTimeMs: Date.now(),
    };
    res.json(payload);
  });

  // Mount Vite dev middleware in development, or built static bundle in production
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const httpServer = http.createServer(app);

  // Single authoritative WebSocket endpoint strictly on /ws/online
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: MAX_WS_PAYLOAD_BYTES,
  });

  httpServer.on('upgrade', (request, socket, head) => {
    try {
      const host = request.headers.host || 'localhost:3000';
      const parsedUrl = new URL(request.url || '/', `http://${host}`);
      if (parsedUrl.pathname !== '/ws/online') {
        socket.destroy();
        return;
      }
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } catch {
      socket.destroy();
    }
  });

  wss.on('connection', (ws) => {
    if (pendingHandshakes >= MAX_PENDING_HANDSHAKES) {
      ws.close(WS_CLOSE_SERVER_FULL, 'Too many pending connections');
      return;
    }
    pendingHandshakes += 1;
    let isPending = true;
    const releasePending = () => {
      if (isPending) {
        isPending = false;
        pendingHandshakes = Math.max(0, pendingHandshakes - 1);
      }
    };

    let joinedId: string | null = null;
    const handshakeDeadline = setTimeout(() => {
      if (!joinedId && ws.readyState === WebSocket.OPEN) {
        releasePending();
        sendJson(ws, {
          type: 'error',
          code: 'HANDSHAKE_TIMEOUT',
          message: 'Tempo limite de conexão ao servidor esgotado.',
        });
        ws.close(WS_CLOSE_INVALID_HANDSHAKE, 'Handshake timeout');
      }
    }, 8_000);

    ws.on('pong', () => {
      if (!joinedId) return;
      const client = onlineClients.get(joinedId);
      if (client) {
        client.lastHeartbeatAt = Date.now();
      }
    });

    ws.on('message', (rawData) => {
      let msg: ClientToServerMessage;
      try {
        const text = typeof rawData === 'string' ? rawData : rawData.toString('utf8');
        const parsed = JSON.parse(text);
        if (!parsed || typeof parsed !== 'object' || typeof parsed.type !== 'string') {
          return;
        }
        msg = parsed as ClientToServerMessage;
      } catch {
        return;
      }

      const now = Date.now();

      // 1. Mandatory initial JOIN handshake with strict latest-version validation
      if (!joinedId) {
        if (msg.type !== 'join') {
          sendJson(ws, {
            type: 'error',
            code: 'JOIN_REQUIRED',
            message: 'Autenticação inicial obrigatória antes de enviar dados.',
          });
          ws.close(WS_CLOSE_INVALID_HANDSHAKE, 'Join required');
          return;
        }

        clearTimeout(handshakeDeadline);
        releasePending();

        const clientVersion =
          typeof msg.clientVersion === 'string' ? msg.clientVersion.trim() : 'desconhecida';
        const clientProto =
          typeof msg.protocolVersion === 'number' ? msg.protocolVersion : -1;

        if (clientVersion !== REQUIRED_GAME_VERSION || clientProto !== ONLINE_PROTOCOL_VERSION) {
          sendJson(ws, {
            type: 'version_mismatch',
            requiredVersion: REQUIRED_GAME_VERSION,
            clientVersion,
            message: `O modo online exige a versão mais recente do jogo (v${REQUIRED_GAME_VERSION}). Sua versão atual é v${clientVersion}.`,
          });
          ws.close(WS_CLOSE_VERSION_MISMATCH, 'Outdated game version');
          return;
        }

        if (onlineClients.size >= MAX_ONLINE_PLAYERS) {
          sendJson(ws, {
            type: 'server_full',
            onlineCount: onlineClients.size,
            maxPlayers: MAX_ONLINE_PLAYERS,
            message: `O servidor único está lotado no momento (${onlineClients.size}/${MAX_ONLINE_PLAYERS} jogadores). Tente novamente em breve.`,
          });
          ws.close(WS_CLOSE_SERVER_FULL, 'Server full');
          return;
        }

        const playerId = crypto.randomUUID();
        const profile = sanitizeOnlineProfile(msg.profile);
        const state = sanitizeOnlineState(msg.state);
        const snapshot: OnlinePlayerSnapshot = {
          id: playerId,
          profile,
          ...state,
          joinedAt: now,
          lastSeenAt: now,
        };

        const record: ConnectedClient = {
          id: playerId,
          ws,
          snapshot,
          lastHeartbeatAt: now,
          lastStateAt: 0,
          lastProfileAt: 0,
          lastChatAt: 0,
        };

        onlineClients.set(playerId, record);
        joinedId = playerId;

        const existingPlayers: OnlinePlayerSnapshot[] = [];
        for (const c of onlineClients.values()) {
          existingPlayers.push(c.snapshot);
        }

        sendJson(ws, {
          type: 'init',
          selfId: playerId,
          serverId: ONLINE_SERVER_ID,
          serverName: ONLINE_SERVER_NAME,
          latestVersion: REQUIRED_GAME_VERSION,
          maxPlayers: MAX_ONLINE_PLAYERS,
          minSupportedPlayers: MIN_ONLINE_PLAYERS,
          serverTimeMs: now,
          worldClockBaseMs: WORLD_CLOCK_BASE_MS,
          players: existingPlayers,
          recentChat: recentChat.slice(-20),
        });

        broadcast(
          {
            type: 'player:joined',
            player: snapshot,
            onlineCount: onlineClients.size,
          },
          playerId
        );
        return;
      }

      const client = onlineClients.get(joinedId);
      if (!client) return;
      client.lastHeartbeatAt = now;

      if (msg.type === 'ping') {
        sendJson(ws, {
          type: 'pong',
          clientTimeMs: typeof msg.clientTimeMs === 'number' ? msg.clientTimeMs : now,
          serverTimeMs: now,
        });
        return;
      }

      if (msg.type === 'state') {
        if (now - client.lastStateAt < MIN_STATE_INTERVAL_MS) return;
        client.lastStateAt = now;
        const nextState = sanitizeOnlineState(msg.state);
        Object.assign(client.snapshot, nextState);
        client.snapshot.lastSeenAt = now;
        broadcast(
          {
            type: 'player:state',
            playerId: joinedId,
            state: nextState,
          },
          joinedId
        );
        return;
      }

      if (msg.type === 'profile') {
        if (now - client.lastProfileAt < MIN_PROFILE_INTERVAL_MS) return;
        client.lastProfileAt = now;
        const nextProfile = sanitizeOnlineProfile(msg.profile);
        client.snapshot.profile = nextProfile;
        client.snapshot.lastSeenAt = now;
        broadcast(
          {
            type: 'player:profile',
            playerId: joinedId,
            profile: nextProfile,
          },
          joinedId
        );
        return;
      }

      if (msg.type === 'chat') {
        if (now - client.lastChatAt < MIN_CHAT_INTERVAL_MS) return;
        const safeText = sanitizePlainText(msg.text, 160, '');
        if (!safeText) return;
        client.lastChatAt = now;
        const chatMsg: OnlineChatMessage = {
          id: crypto.randomUUID(),
          playerId: joinedId,
          senderName: client.snapshot.profile.name,
          text: safeText,
          timestamp: now,
        };
        pushChatMessage(chatMsg);
      }
    });

    ws.on('close', () => {
      clearTimeout(handshakeDeadline);
      releasePending();
      if (joinedId) {
        removePlayer(joinedId);
        joinedId = null;
      }
    });

    ws.on('error', () => {
      clearTimeout(handshakeDeadline);
      releasePending();
      if (joinedId) {
        removePlayer(joinedId);
        joinedId = null;
      }
    });
  });

  // Periodic heartbeat to evict stale/disconnected sockets cleanly
  const heartbeatTimer = setInterval(() => {
    const now = Date.now();
    for (const [id, client] of onlineClients.entries()) {
      if (
        client.ws.readyState !== WebSocket.OPEN ||
        now - client.lastHeartbeatAt > CLIENT_STALE_TIMEOUT_MS
      ) {
        try {
          client.ws.terminate();
        } catch {
          // ignore
        }
        removePlayer(id);
        continue;
      }
      try {
        client.ws.ping();
      } catch {
        removePlayer(id);
      }
    }
  }, HEARTBEAT_INTERVAL_MS);

  httpServer.on('close', () => {
    clearInterval(heartbeatTimer);
    wss.close();
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(
      `[Online Server] ${ONLINE_SERVER_NAME} (v${REQUIRED_GAME_VERSION}, capacidade ${MAX_ONLINE_PLAYERS} jogadores) ativo na porta ${PORT}`
    );
  });
}

startServer().catch((err) => {
  console.error('[Online Server] Falha ao iniciar servidor:', err);
  process.exit(1);
});
