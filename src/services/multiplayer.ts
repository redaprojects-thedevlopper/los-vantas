import type { ChatMessage, OnlineStatus, RemotePlayerState, VehicleType } from '../game/types';

export interface LocalBroadcastState {
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  inVehicle: boolean;
  vehicleType: VehicleType;
  vehicleColor: number;
  district: string;
  wantedStars: number;
}

interface MultiplayerCallbacks {
  onStatusChange: (status: OnlineStatus, playerCount: number) => void;
  onServerClockSync: (serverTimeSec: number) => void;
  onPlayersSnapshot: (localPlayerId: string, players: RemotePlayerState[]) => void;
  onPlayerJoined: (player: RemotePlayerState) => void;
  onPlayerLeft: (playerId: string) => void;
  onChatHistory: (messages: ChatMessage[]) => void;
  onChatMessage: (message: ChatMessage) => void;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private localPlayerId: string | null = null;
  private playerName = 'Citizen';
  private wantedOnline = false;
  private reconnectTimer: number | null = null;
  private callbacks: MultiplayerCallbacks;

  constructor(callbacks: MultiplayerCallbacks) {
    this.callbacks = callbacks;
  }

  public connect(playerName: string, initialState: LocalBroadcastState) {
    this.playerName = playerName.trim() || 'Citizen';
    this.wantedOnline = true;
    this.openSocket(initialState);
  }

  private openSocket(initialState: LocalBroadcastState) {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    this.callbacks.onStatusChange('connecting', 0);
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws`;
    const ws = new WebSocket(wsUrl);
    this.ws = ws;

    ws.onopen = () => {
      if (this.reconnectTimer !== null) {
        clearTimeout(this.reconnectTimer);
        this.reconnectTimer = null;
      }
      ws.send(
        JSON.stringify({
          type: 'player:join',
          name: this.playerName,
          ...initialState,
        }),
      );
    };

    ws.onmessage = (event) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(event.data)) as Record<string, unknown>;
      } catch {
        return;
      }

      if (msg.type === 'world:init') {
        this.localPlayerId = String(msg.playerId ?? '');
        if (typeof msg.serverTimeSec === 'number') {
          this.callbacks.onServerClockSync(msg.serverTimeSec);
        }
        const list = Array.isArray(msg.players) ? (msg.players as RemotePlayerState[]) : [];
        this.callbacks.onStatusChange('online', list.length + 1);
        this.callbacks.onPlayersSnapshot(this.localPlayerId, list);
        if (Array.isArray(msg.chatHistory)) {
          this.callbacks.onChatHistory(msg.chatHistory as ChatMessage[]);
        }
        return;
      }

      if (msg.type === 'world:players' && this.localPlayerId) {
        if (typeof msg.serverTimeSec === 'number') {
          this.callbacks.onServerClockSync(msg.serverTimeSec);
        }
        const list = Array.isArray(msg.players) ? (msg.players as RemotePlayerState[]) : [];
        this.callbacks.onStatusChange('online', list.length);
        this.callbacks.onPlayersSnapshot(this.localPlayerId, list);
        return;
      }

      if (msg.type === 'player:joined' && msg.player) {
        this.callbacks.onPlayerJoined(msg.player as RemotePlayerState);
        return;
      }

      if (msg.type === 'player:left' && typeof msg.playerId === 'string') {
        this.callbacks.onPlayerLeft(msg.playerId);
        return;
      }

      if (msg.type === 'chat:message' && msg.message) {
        this.callbacks.onChatMessage(msg.message as ChatMessage);
      }
    };

    ws.onclose = () => {
      this.ws = null;
      this.localPlayerId = null;
      this.callbacks.onStatusChange('offline', 0);
      if (this.wantedOnline && this.reconnectTimer === null) {
        this.reconnectTimer = window.setTimeout(() => {
          this.reconnectTimer = null;
          if (this.wantedOnline) this.openSocket(initialState);
        }, 2500);
      }
    };

    ws.onerror = () => {
      // Handled by onclose reconnect
    };
  }

  public sendState(state: LocalBroadcastState) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'player:state', ...state }));
    }
  }

  public sendChat(text: string) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN && text.trim()) {
      this.ws.send(JSON.stringify({ type: 'chat:send', text: text.trim() }));
    }
  }

  public sendWorldEvent(text: string) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN && text.trim()) {
      this.ws.send(JSON.stringify({ type: 'world:event', text: text.trim() }));
    }
  }

  public disconnect() {
    this.wantedOnline = false;
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.localPlayerId = null;
    this.callbacks.onStatusChange('offline', 0);
  }
}
