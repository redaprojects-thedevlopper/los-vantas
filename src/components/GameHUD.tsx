import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  MessageSquare,
  Radio,
  Send,
  Smartphone,
  Sun,
  TrainFront,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ChatMessage, PlayerHudState, TimeOfDay } from '../game/types';

interface GameHUDProps {
  hud: PlayerHudState;
  chatMessages: ChatMessage[];
  chatOpen: boolean;
  onToggleChat: () => void;
  onSendChat: (text: string) => void;
  onOpenFoodVenue: () => void;
  onMountMinimap: (canvas: HTMLCanvasElement | null) => void;
  onTogglePhone: () => void;
  onCycleCamera: () => void;
  onCycleRadio: () => void;
  onToggleMute: () => void;
  onCycleTime: (next: TimeOfDay) => void;
}

const RADIO_LABELS: Record<PlayerHudState['radioStation'], string> = {
  synth: 'Coast 101',
  funk: 'Sunset 94.5',
  lofi: 'Midnight FM',
  off: 'Radio Off',
};

const TIME_ORDER: TimeOfDay[] = ['morning', 'golden', 'sunset', 'night'];

export function GameHUD({
  hud,
  chatMessages,
  chatOpen,
  onToggleChat,
  onSendChat,
  onOpenFoodVenue,
  onMountMinimap,
  onTogglePhone,
  onCycleCamera,
  onCycleRadio,
  onToggleMute,
  onCycleTime,
}: GameHUDProps) {
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [chatDraft, setChatDraft] = useState('');

  useEffect(() => {
    onMountMinimap(minimapRef.current);
    return () => onMountMinimap(null);
  }, [onMountMinimap]);

  useEffect(() => {
    if (chatOpen) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatOpen, chatMessages]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.code === 'KeyH') {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const nextTime = TIME_ORDER[(TIME_ORDER.indexOf(hud.timeOfDay) + 1) % TIME_ORDER.length];

  const onlineLabel =
    hud.onlineStatus === 'online'
      ? `Online · ${hud.onlinePlayerCount} ${hud.onlinePlayerCount === 1 ? 'Citizen' : 'Citizens'}`
      : hud.onlineStatus === 'connecting'
        ? 'Connecting Server...'
        : 'Solo Offline';

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatDraft.trim();
    if (!text) return;
    onSendChat(text);
    setChatDraft('');
  };

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none flex flex-col justify-between p-4 md:p-5">
      {/* Top Row: Left District/Mission/Prompt + Right GTA Stats Cluster */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left: District, Online Server State, Active Mission, Interaction Prompt */}
        <div className="flex flex-col gap-2 max-w-xs">
          <div className="bg-[#0b0e14]/85 border border-white/10 rounded-lg px-3.5 py-2.5">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-amber-400 font-semibold tracking-wide">
                {hud.district}
              </span>
              <span
                className={`text-[11px] font-medium tabular-nums ${
                  hud.onlineStatus === 'online' ? 'text-sky-300' : 'text-slate-400'
                }`}
              >
                {onlineLabel}
              </span>
            </div>
            <div className="text-xs text-slate-300 tabular-nums mt-0.5 flex items-center gap-1.5">
              {hud.ridingTransit && <TrainFront className="w-3.5 h-3.5 text-sky-400 shrink-0" />}
              <span>
                {hud.clockText} · {hud.vehicleName}
              </span>
            </div>
          </div>

          {hud.activeMission && (
            <div className="bg-[#0b0e14]/88 border border-amber-500/40 rounded-lg px-3.5 py-2.5">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-display font-bold text-amber-400">
                  {hud.activeMission.title}
                </span>
                <span className="text-xs font-mono-num text-white">
                  {Math.ceil(hud.activeMission.timeLeft)}s
                </span>
              </div>
              <p className="text-xs text-slate-200 mt-1 leading-snug">
                {hud.activeMission.objective}
              </p>
              <div className="text-[11px] text-emerald-400 font-mono-num mt-1">
                Reward ${hud.activeMission.reward.toLocaleString()}
              </div>
            </div>
          )}

          {hud.promptText && (
            <button
              type="button"
              onClick={() => {
                if (hud.nearbyFoodVenue) onOpenFoodVenue();
              }}
              className="pointer-events-auto text-left bg-[#0b0e14]/92 border border-white/15 hover:border-amber-400/60 rounded-lg px-3.5 py-2 flex items-center gap-2.5 cursor-pointer"
            >
              {hud.promptAction && (
                <span className="px-2 py-0.5 bg-amber-500 text-slate-950 font-display font-bold text-xs rounded">
                  {hud.promptAction}
                </span>
              )}
              <span className="text-xs text-slate-100 font-medium">{hud.promptText}</span>
            </button>
          )}
        </div>

        {/* Top-Right: Wanted Stars, Cash, Vitals, Speedometer */}
        <div className="flex flex-col items-end gap-2">
          {hud.wantedStars > 0 && (
            <div className="flex items-center gap-2 bg-[#0b0e14]/88 border border-red-500/40 rounded-lg px-3 py-1.5">
              <div className="flex items-center gap-1" aria-label={`Wanted level ${hud.wantedStars} of 5`}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <svg
                    key={star}
                    viewBox="0 0 20 20"
                    className={`w-4 h-4 ${star <= hud.wantedStars ? 'fill-amber-400' : 'fill-slate-700'}`}
                  >
                    <path d="M10 1.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8L10 14.7l-5.2 2.8 1-5.8L1.6 7.6l5.8-.8z" />
                  </svg>
                ))}
              </div>
              <span className="text-[11px] font-mono-num text-red-300">
                Evade {hud.wantedCooldown}s
              </span>
            </div>
          )}

          <div className="bg-[#0b0e14]/85 border border-white/10 rounded-lg px-3.5 py-2.5 min-w-[184px]">
            <div className="text-right font-display font-bold text-2xl text-emerald-400 tabular-nums leading-none">
              ${hud.cash.toLocaleString()}
            </div>

            <div className="mt-2.5 flex flex-col gap-1.5">
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-400 w-10">Health</span>
                <div className="flex-1 h-1.5 bg-slate-800 rounded-sm overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 transition-all duration-150"
                    style={{ width: `${hud.health}%` }}
                  />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-400 w-10">Energy</span>
                <div className="flex-1 h-1.5 bg-slate-800 rounded-sm overflow-hidden">
                  <div
                    className="h-full bg-sky-400 transition-all duration-150"
                    style={{ width: `${hud.stamina}%` }}
                  />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-400 w-10">Food</span>
                <div className="flex-1 h-1.5 bg-slate-800 rounded-sm overflow-hidden">
                  <div
                    className="h-full bg-amber-400 transition-all duration-150"
                    style={{ width: `${hud.hunger}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {(hud.inVehicle || hud.ridingTransit) && (
            <div className="bg-[#0b0e14]/88 border border-white/10 rounded-lg px-3.5 py-2 flex items-baseline gap-2.5">
              <span className="font-mono-num font-bold text-2xl text-white">
                {hud.speedKmh}
              </span>
              <span className="text-xs text-slate-400">KM/H</span>
              <span className="text-xs font-mono-num text-amber-400 font-bold">
                {hud.ridingTransit ? 'RAIL' : `G${hud.gear}`}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Center-Top Floating Toast / Stunt Callout */}
      <div className="fixed top-5 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 pointer-events-none">
        {hud.stuntMessage && (
          <div className="bg-amber-500 text-slate-950 font-display font-bold text-sm px-4 py-1.5 rounded-md shadow-lg">
            {hud.stuntMessage}
          </div>
        )}
        {hud.toastMessage && (
          <div className="bg-[#0b0e14]/92 border border-white/15 text-slate-100 text-xs font-medium px-4 py-1.5 rounded-md">
            {hud.toastMessage}
          </div>
        )}
      </div>

      {/* Collapsible Online Server Chat Drawer */}
      {chatOpen && (
        <div className="pointer-events-auto fixed bottom-24 left-4 md:left-5 w-80 bg-[#0b0e14]/95 border border-white/15 rounded-xl shadow-2xl overflow-hidden flex flex-col">
          <div className="px-3.5 py-2 border-b border-white/10 flex items-center justify-between">
            <span className="text-xs font-display font-bold text-sky-300">
              Server Chat ({hud.onlineStatus === 'online' ? `${hud.onlinePlayerCount} online` : 'Offline'})
            </span>
            <button
              onClick={onToggleChat}
              aria-label="Close chat"
              className="p-1 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="h-44 overflow-y-auto px-3 py-2 flex flex-col gap-1.5 text-xs">
            {chatMessages.length === 0 ? (
              <div className="text-slate-500 my-auto text-center">
                {hud.onlineStatus === 'online'
                  ? 'No messages yet. Say hello to Los Vista!'
                  : 'Connect to the Online Server via Phone -> World to chat live.'}
              </div>
            ) : (
              chatMessages.map((msg) => (
                <div key={msg.id} className="leading-snug break-words">
                  {msg.system ? (
                    <span className="text-amber-300/90 italic">{msg.text}</span>
                  ) : (
                    <>
                      <span className="font-semibold text-sky-300">{msg.senderName}: </span>
                      <span className="text-slate-100">{msg.text}</span>
                    </>
                  )}
                </div>
              ))
            )}
            <div ref={chatEndRef} />
          </div>
          <form onSubmit={handleChatSubmit} className="p-2 border-t border-white/10 flex gap-1.5">
            <input
              type="text"
              value={chatDraft}
              onChange={(e) => setChatDraft(e.target.value)}
              maxLength={140}
              autoFocus
              disabled={hud.onlineStatus !== 'online'}
              placeholder={hud.onlineStatus === 'online' ? 'Send message...' : 'Join Online Server to chat'}
              className="flex-1 px-2.5 py-1.5 bg-[#151c2c] border border-white/10 focus:border-sky-400 rounded-lg text-xs text-white placeholder-slate-500 outline-none disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={hud.onlineStatus !== 'online' || !chatDraft.trim()}
              aria-label="Send message"
              className="px-2.5 py-1.5 bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-slate-950 rounded-lg cursor-pointer flex items-center"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* Bottom Row: Left Radar + Center Collapsible Dock */}
      <div className="flex items-end justify-between gap-4">
        {/* Bottom-Left: Live Radar Minimap */}
        <div className="bg-[#0b0e14]/90 border-2 border-slate-700/80 rounded-xl overflow-hidden shadow-xl">
          <canvas ref={minimapRef} width={164} height={124} className="block" />
        </div>

        {/* Bottom-Center Collapsible Control Dock */}
        <div className="pointer-events-auto mx-auto flex flex-col items-center">
          <button
            onClick={() => setDockCollapsed((c) => !c)}
            className="mb-1 px-3 py-1 bg-[#0b0e14]/88 hover:bg-[#171d2a] border border-white/10 rounded-t-lg text-[11px] text-slate-300 flex items-center gap-1.5 cursor-pointer transition-colors"
            title="Toggle HUD Dock (H)"
          >
            {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            <span>{dockCollapsed ? 'Show Controls' : 'Hide Controls'}</span>
          </button>

          {!dockCollapsed && (
            <div className="bg-[#0b0e14]/90 border border-white/12 rounded-xl px-2.5 py-2 flex flex-wrap items-center gap-1.5 shadow-xl">
              <button
                onClick={onTogglePhone}
                className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs rounded-lg flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Phone (Tab)</span>
              </button>

              <button
                onClick={onToggleChat}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  chatOpen
                    ? 'bg-sky-500 text-slate-950 font-semibold'
                    : 'bg-slate-800/90 hover:bg-slate-700 text-slate-100'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Chat (T)</span>
              </button>

              <button
                onClick={onCycleRadio}
                className="px-3 py-1.5 bg-slate-800/90 hover:bg-slate-700 text-slate-100 text-xs font-medium rounded-lg flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
              >
                <Radio className="w-3.5 h-3.5 text-sky-400" />
                <span>{RADIO_LABELS[hud.radioStation]}</span>
              </button>

              <button
                onClick={onCycleCamera}
                className="px-3 py-1.5 bg-slate-800/90 hover:bg-slate-700 text-slate-100 text-xs font-medium rounded-lg flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
              >
                <Camera className="w-3.5 h-3.5 text-emerald-400" />
                <span>Cam: {hud.cameraMode}</span>
              </button>

              <button
                onClick={() => onCycleTime(nextTime)}
                className="px-3 py-1.5 bg-slate-800/90 hover:bg-slate-700 text-slate-100 text-xs font-medium rounded-lg flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
              >
                <Sun className="w-3.5 h-3.5 text-amber-400" />
                <span className="capitalize">{hud.timeOfDay}</span>
              </button>

              <button
                onClick={onToggleMute}
                aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
                className="px-2.5 py-1.5 bg-slate-800/90 hover:bg-slate-700 text-slate-100 text-xs rounded-lg flex items-center cursor-pointer transition-colors"
              >
                {hud.muted ? <VolumeX className="w-3.5 h-3.5 text-red-400" /> : <Volume2 className="w-3.5 h-3.5 text-slate-200" />}
              </button>
            </div>
          )}
        </div>

        {/* Spacer for clean bottom symmetry */}
        <div className="hidden md:block w-[164px]" />
      </div>
    </div>
  );
}
