import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { WebSocket, WebSocketServer } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface ServerPlayer {
  id: string;
  name: string;
  shirtColor: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  inVehicle: boolean;
  vehicleType: string;
  vehicleColor: number;
  district: string;
  wantedStars: number;
  updatedAt: number;
}

interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: number;
  system?: boolean;
}

const PORT = 3000;
const serverStartMs = Date.now();
const players = new Map<string, ServerPlayer>();
const chatHistory: ChatMessage[] = [];

const SHIRT_COLORS = [0x0ea5e9, 0xf43f5e, 0x10b981, 0xf59e0b, 0xa855f7, 0xec4899];

function sanitizeText(input: unknown, maxLen: number): string {
  if (typeof input !== 'string') return '';
  return input.trim().slice(0, maxLen);
}

function clampNum(val: unknown, min: number, max: number, fallback = 0): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? val : fallback;
  return Math.max(min, Math.min(max, n));
}

async function bootstrap() {
  const app = express();
  app.use(express.json());

  app.get('/api/server-status', (_req, res) => {
    res.json({
      serverName: 'Los Vista Official #1',
      onlinePlayers: players.size,
      maxPlayers: 32,
      worldTimeSec: (Date.now() - serverStartMs) / 1000,
    });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  const broadcast = (payload: unknown, excludeSocket?: WebSocket) => {
    const raw = JSON.stringify(payload);
    for (const client of wss.clients) {
      if (client !== excludeSocket && client.readyState === WebSocket.OPEN) {
        client.send(raw);
      }
    }
  };

  wss.on('connection', (ws) => {
    const playerId = `p_${Math.random().toString(36).slice(2, 10)}`;
    const shirtColor = SHIRT_COLORS[Math.floor(Math.random() * SHIRT_COLORS.length)];

    // Send authoritative initial world snapshot
    ws.send(
      JSON.stringify({
        type: 'world:init',
        playerId,
        serverTimeSec: (Date.now() - serverStartMs) / 1000,
        players: Array.from(players.values()),
        chatHistory,
      }),
    );

    ws.on('message', (rawBuf) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(rawBuf.toString()) as Record<string, unknown>;
      } catch {
        return;
      }

      const eventType = msg.type;

      if (eventType === 'player:join') {
        const name = sanitizeText(msg.name, 18) || `Citizen_${playerId.slice(2, 6)}`;
        const player: ServerPlayer = {
          id: playerId,
          name,
          shirtColor,
          x: clampNum(msg.x, -450, 450, -26),
          y: clampNum(msg.y, -10, 100, 0),
          z: clampNum(msg.z, -450, 450, 6),
          yaw: clampNum(msg.yaw, -10, 10, 0),
          speed: 0,
          inVehicle: Boolean(msg.inVehicle),
          vehicleType: sanitizeText(msg.vehicleType, 16) || 'sports',
          vehicleColor: typeof msg.vehicleColor === 'number' ? msg.vehicleColor : 0xd92b2b,
          district: sanitizeText(msg.district, 32) || 'Downtown Financial',
          wantedStars: 0,
          updatedAt: Date.now(),
        };
        players.set(playerId, player);

        const joinNote: ChatMessage = {
          id: `sys_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          senderId: 'system',
          senderName: 'Server',
          text: `${name} connected to Los Vista Online`,
          timestamp: Date.now(),
          system: true,
        };
        chatHistory.push(joinNote);
        if (chatHistory.length > 30) chatHistory.shift();

        broadcast({ type: 'player:joined', player }, ws);
        broadcast({ type: 'chat:message', message: joinNote });
        return;
      }

      if (eventType === 'player:state') {
        const existing = players.get(playerId);
        if (!existing) return;
        existing.x = clampNum(msg.x, -450, 450, existing.x);
        existing.y = clampNum(msg.y, -10, 120, existing.y);
        existing.z = clampNum(msg.z, -450, 450, existing.z);
        existing.yaw = clampNum(msg.yaw, -20, 20, existing.yaw);
        existing.speed = clampNum(msg.speed, -80, 120, 0);
        existing.inVehicle = Boolean(msg.inVehicle);
        existing.vehicleType = sanitizeText(msg.vehicleType, 16) || 'sports';
        existing.vehicleColor =
          typeof msg.vehicleColor === 'number' ? msg.vehicleColor : existing.vehicleColor;
        existing.district = sanitizeText(msg.district, 32) || existing.district;
        existing.wantedStars = Math.round(clampNum(msg.wantedStars, 0, 5, 0));
        existing.updatedAt = Date.now();
        return;
      }

      if (eventType === 'chat:send') {
        const existing = players.get(playerId);
        const text = sanitizeText(msg.text, 160);
        if (!existing || !text) return;
        const chatMsg: ChatMessage = {
          id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          senderId: playerId,
          senderName: existing.name,
          text,
          timestamp: Date.now(),
        };
        chatHistory.push(chatMsg);
        if (chatHistory.length > 30) chatHistory.shift();
        broadcast({ type: 'chat:message', message: chatMsg });
        return;
      }

      if (eventType === 'world:event') {
        const existing = players.get(playerId);
        const text = sanitizeText(msg.text, 100);
        if (!existing || !text) return;
        const sysMsg: ChatMessage = {
          id: `ev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          senderId: 'system',
          senderName: 'Dispatch',
          text: `${existing.name}: ${text}`,
          timestamp: Date.now(),
          system: true,
        };
        chatHistory.push(sysMsg);
        if (chatHistory.length > 30) chatHistory.shift();
        broadcast({ type: 'chat:message', message: sysMsg });
      }
    });

    ws.on('close', () => {
      const removed = players.get(playerId);
      if (removed) {
        players.delete(playerId);
        const leaveNote: ChatMessage = {
          id: `sys_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          senderId: 'system',
          senderName: 'Server',
          text: `${removed.name} left the server`,
          timestamp: Date.now(),
          system: true,
        };
        chatHistory.push(leaveNote);
        if (chatHistory.length > 30) chatHistory.shift();

        broadcast({ type: 'player:left', playerId });
        broadcast({ type: 'chat:message', message: leaveNote });
      }
    });
  });

  // Authoritative 20Hz player snapshot + world clock sync
  setInterval(() => {
    if (players.size === 0 || wss.clients.size === 0) return;
    broadcast({
      type: 'world:players',
      serverTimeSec: (Date.now() - serverStartMs) / 1000,
      players: Array.from(players.values()),
    });
  }, 50);

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Los Vista server running on http://0.0.0.0:${PORT}`);
  });
}

bootstrap();
