import { Utensils, X } from 'lucide-react';
import { FOOD_MENU } from '../game/cityLayout';
import type { CityLocation, PlayerHudState } from '../game/types';

interface FoodMenuModalProps {
  venue: CityLocation;
  hud: PlayerHudState;
  onBuyFood: (itemId: string) => void;
  onClose: () => void;
}

export function FoodMenuModal({ venue, hud, onBuyFood, onClose }: FoodMenuModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 pointer-events-auto bg-black/50">
      <div className="w-full max-w-md bg-[#0e131d] border border-white/15 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-white/10">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400">
              <Utensils className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display font-bold text-lg text-white leading-tight">
                {venue.name}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">{venue.description}</p>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Close menu"
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Vitals & Cash Bar */}
        <div className="px-5 py-3 bg-[#090c12] border-b border-white/10 flex items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-3">
            <span className="text-slate-300">
              Health <strong className="text-emerald-400 font-mono-num">{Math.round(hud.health)}%</strong>
            </span>
            <span className="text-slate-300">
              Food <strong className="text-amber-400 font-mono-num">{Math.round(hud.hunger)}%</strong>
            </span>
            <span className="text-slate-300">
              Energy <strong className="text-sky-400 font-mono-num">{Math.round(hud.stamina)}%</strong>
            </span>
          </div>
          <div className="font-display font-bold text-base text-emerald-400 tabular-nums">
            ${hud.cash.toLocaleString()}
          </div>
        </div>

        {/* Menu Items */}
        <div className="p-4 overflow-y-auto flex flex-col gap-2.5">
          {FOOD_MENU.map((item) => {
            const canAfford = hud.cash >= item.price;
            return (
              <div
                key={item.id}
                className="p-3.5 rounded-xl bg-[#151b28] border border-white/8 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-sm text-white">{item.name}</div>
                  <div className="text-xs text-slate-400 mt-0.5">{item.tagline}</div>
                  <div className="flex flex-wrap items-center gap-2.5 mt-2 text-[11px] font-mono-num">
                    <span className="text-emerald-400">+{item.healthGain} HP</span>
                    <span className="text-amber-400">+{item.hungerGain} Food</span>
                    <span className="text-sky-400">+{item.staminaGain} Energy</span>
                  </div>
                </div>

                <button
                  disabled={!canAfford}
                  onClick={() => onBuyFood(item.id)}
                  className="shrink-0 px-3.5 py-2 bg-amber-500 hover:bg-amber-400 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-display font-bold text-xs rounded-lg cursor-pointer transition-colors"
                >
                  Buy ${item.price}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
