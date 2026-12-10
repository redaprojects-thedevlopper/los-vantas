import { useState } from 'react';

interface TitleScreenProps {
  hasSave: boolean;
  defaultName: string;
  onStart: (online: boolean, callsign: string) => void;
  onResetSave: () => void;
}

export function TitleScreen({ hasSave, defaultName, onStart, onResetSave }: TitleScreenProps) {
  const [callsign, setCallsign] = useState(defaultName || 'Citizen');

  const trimmedName = callsign.trim() || 'Citizen';

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-8 md:p-14 bg-gradient-to-r from-[#090d14]/90 via-[#090d14]/50 to-transparent pointer-events-auto">
      {/* Top quiet brand marker */}
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium tracking-widest text-amber-300/90 uppercase">
          Southern Coast Open World
        </span>
        <span className="text-xs text-slate-300 tabular-nums">
          Giant Metropolis · Metro & Express Rail · Online Server
        </span>
      </div>

      {/* Main Title Lockup over calm negative space */}
      <div className="max-w-xl my-auto">
        <svg
          viewBox="0 0 460 118"
          className="w-full max-w-[420px] h-auto mb-4"
          role="img"
          aria-label="Los Vista Open World Simulator"
        >
          <defs>
            <linearGradient id="lvSunsetGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fde68a" />
              <stop offset="55%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#ef4444" />
            </linearGradient>
          </defs>
          <rect x="2" y="10" width="6" height="84" fill="url(#lvSunsetGrad)" rx="2" />
          <text
            x="22"
            y="72"
            fill="#ffffff"
            fontFamily="Chakra Petch, sans-serif"
            fontWeight="700"
            fontSize="66"
            letterSpacing="2"
          >
            LOS VISTA
          </text>
          <text
            x="24"
            y="102"
            fill="url(#lvSunsetGrad)"
            fontFamily="Plus Jakarta Sans, sans-serif"
            fontWeight="600"
            fontSize="16"
            letterSpacing="5"
          >
            OPEN WORLD LIFE SIMULATOR
          </text>
        </svg>

        <p className="text-base text-slate-200 leading-relaxed max-w-md mb-6">
          Explore ten sprawling districts from Vespucci Beach to LSIA Airport, dine at city restaurants, ride the elevated Metro or Express Train, and share the streets live on the Online Server.
        </p>

        {/* Citizen Callsign Input */}
        <div className="mb-5 max-w-xs">
          <label
            htmlFor="lv-callsign"
            className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300 mb-1.5"
          >
            Citizen Callsign
          </label>
          <input
            id="lv-callsign"
            type="text"
            maxLength={16}
            value={callsign}
            onChange={(e) => setCallsign(e.target.value)}
            placeholder="Enter callsign..."
            className="w-full px-3.5 py-2.5 bg-[#0f1522] border border-white/15 focus:border-amber-400 rounded-lg text-sm text-white placeholder-slate-500 outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => onStart(true, trimmedName)}
            className="px-6 py-3.5 bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-display font-bold text-base tracking-wide rounded-lg transition-all cursor-pointer shadow-lg"
          >
            {hasSave ? 'Join Online Server' : 'Play Online Server'}
          </button>

          <button
            onClick={() => onStart(false, trimmedName)}
            className="px-5 py-3.5 bg-[#151c2c] hover:bg-[#1e273d] border border-white/15 text-slate-100 font-semibold text-sm rounded-lg transition-colors cursor-pointer"
          >
            Play Solo Offline
          </button>

          {hasSave && (
            <button
              onClick={() => {
                onResetSave();
                onStart(false, trimmedName);
              }}
              className="px-4 py-3.5 bg-[#121722]/90 hover:bg-[#1c2333] border border-white/10 text-slate-300 font-medium text-sm rounded-lg transition-colors cursor-pointer"
            >
              Start Fresh Life
            </button>
          )}
        </div>
      </div>

      {/* Single flat control-hint line */}
      <div className="text-xs md:text-sm text-slate-300/90 font-medium tracking-wide">
        WASD Move / Drive · F Enter Vehicle / Train · E Order Food / Interact · T Chat · C Camera · Tab Phone · Esc Pause
      </div>
    </div>
  );
}
