import type { GamePhase } from '../game/types';

interface PauseModalProps {
  phase: Extract<GamePhase, 'paused' | 'wasted'>;
  cash: number;
  missionsCompleted: number;
  onResume: () => void;
  onRespawn: () => void;
  onReturnTitle: () => void;
  onResetSave: () => void;
}

export function PauseModal({
  phase,
  cash,
  missionsCompleted,
  onResume,
  onRespawn,
  onReturnTitle,
  onResetSave,
}: PauseModalProps) {
  const isWasted = phase === 'wasted';

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-6 bg-[#070a0f]/80 pointer-events-auto">
      <div className="w-full max-w-md bg-[#0f141e] border border-white/12 rounded-2xl p-7 shadow-2xl">
        <h2
          className={`font-display font-bold text-4xl tracking-wide ${
            isWasted ? 'text-red-500' : 'text-white'
          }`}
        >
          {isWasted ? 'WASTED' : 'PAUSED'}
        </h2>

        <p className="text-sm text-slate-300 mt-2">
          {isWasted
            ? 'Emergency services transported you to Pillbox Hill Medical Center ($100 treatment fee).'
            : `Cash $${cash.toLocaleString()} · Contracts Completed ${missionsCompleted}`}
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          {isWasted ? (
            <button
              onClick={onRespawn}
              className="w-full py-3 px-4 bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm rounded-lg cursor-pointer transition-colors"
            >
              Leave Hospital
            </button>
          ) : (
            <button
              onClick={onResume}
              className="w-full py-3 px-4 bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm rounded-lg cursor-pointer transition-colors"
            >
              Resume Simulation
            </button>
          )}

          <button
            onClick={onReturnTitle}
            className="w-full py-2.5 px-4 bg-slate-800 hover:bg-slate-700 text-slate-100 text-sm font-medium rounded-lg cursor-pointer transition-colors"
          >
            Return to Title Screen
          </button>

          {!isWasted && (
            <button
              onClick={onResetSave}
              className="w-full py-2.5 px-4 bg-transparent hover:bg-red-950/50 border border-red-500/30 text-red-300 text-xs font-medium rounded-lg cursor-pointer transition-colors mt-1"
            >
              Reset Saved Progress
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
