import { useState } from 'react';
import { Briefcase, Building2, Car, Globe, TrainFront, Utensils, X } from 'lucide-react';
import { CITY_LOCATIONS, TRANSIT_STATIONS, VEHICLE_SPECS } from '../game/cityLayout';
import type { MissionType, PlayerHudState, TimeOfDay, VehicleType } from '../game/types';

interface PhoneModalProps {
  hud: PlayerHudState;
  onClose: () => void;
  onStartMission: (type: MissionType) => void;
  onCancelMission: () => void;
  onSpawnVehicle: (type: VehicleType) => void;
  onFastTravelTransit: (stationId: string) => void;
  onConnectOnline: (callsign: string) => void;
  onDisconnectOnline: () => void;
  onSetTime: (tod: TimeOfDay) => void;
  onClearWanted: () => void;
}

type PhoneTab = 'jobs' | 'transit' | 'food' | 'properties' | 'garage' | 'world';

const JOBS: { type: MissionType; title: string; pay: string; desc: string }[] = [
  {
    type: 'taxi',
    title: 'Downtown Cab Fare',
    pay: '$350',
    desc: 'Pick up a passenger and drop them off before the timer expires.',
  },
  {
    type: 'delivery',
    title: 'Express Freight Run',
    pay: '$450',
    desc: 'Haul priority cargo across town to Cypress Docks.',
  },
  {
    type: 'race',
    title: 'Sunset Street Circuit',
    pay: '$750',
    desc: 'Four-checkpoint city street race through Downtown & Vinewood.',
  },
  {
    type: 'heist',
    title: 'Pacific Bank Heist',
    pay: '$2,500',
    desc: 'Hit the downtown vault and evade LSPD cruisers to Cypress Docks.',
  },
];

export function PhoneModal({
  hud,
  onClose,
  onStartMission,
  onCancelMission,
  onSpawnVehicle,
  onFastTravelTransit,
  onConnectOnline,
  onDisconnectOnline,
  onSetTime,
  onClearWanted,
}: PhoneModalProps) {
  const [tab, setTab] = useState<PhoneTab>('jobs');
  const [callsignDraft, setCallsignDraft] = useState(hud.playerName || 'Citizen');
  const properties = CITY_LOCATIONS.filter((l) => l.category === 'property');
  const foodVenues = CITY_LOCATIONS.filter((l) => l.category === 'food');

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-end p-5 md:p-8 pointer-events-auto bg-black/35">
      <div className="w-full max-w-sm bg-[#0e131d] border border-white/15 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        {/* Phone Top Bar */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div>
            <h2 className="font-display font-bold text-lg text-white">iFruit City Network</h2>
            <p className="text-xs text-slate-400 tabular-nums">
              Cash ${hud.cash.toLocaleString()} · Jobs Done {hud.missionsCompleted}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close phone"
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="grid grid-cols-6 gap-1 p-2 bg-[#090c12] border-b border-white/10">
          {(
            [
              ['jobs', 'Jobs', Briefcase],
              ['transit', 'Rail', TrainFront],
              ['food', 'Food', Utensils],
              ['properties', 'Realty', Building2],
              ['garage', 'Rides', Car],
              ['world', 'Server', Globe],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`py-2 px-1 rounded-lg text-[11px] font-medium flex flex-col items-center gap-1 cursor-pointer transition-colors ${
                tab === id
                  ? 'bg-amber-500 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* Content Body */}
        <div className="p-4 overflow-y-auto flex-1 flex flex-col gap-3">
          {tab === 'jobs' && (
            <>
              {hud.activeMission && (
                <div className="p-3.5 rounded-xl bg-amber-500/12 border border-amber-500/40 flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-400">Active Job</span>
                    <span className="text-xs font-mono-num text-white">
                      {Math.ceil(hud.activeMission.timeLeft)}s
                    </span>
                  </div>
                  <p className="text-xs text-slate-200">{hud.activeMission.objective}</p>
                  <button
                    onClick={onCancelMission}
                    className="py-1.5 px-3 bg-red-600 hover:bg-red-500 text-white text-xs font-semibold rounded-lg cursor-pointer self-start"
                  >
                    Abort Job
                  </button>
                </div>
              )}

              {JOBS.map((job) => (
                <div
                  key={job.type}
                  className="p-3.5 rounded-xl bg-[#151b28] border border-white/8 flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-sm text-white">{job.title}</span>
                    <span className="font-mono-num text-xs font-bold text-emerald-400">
                      {job.pay}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">{job.desc}</p>
                  <button
                    disabled={!!hud.activeMission}
                    onClick={() => {
                      onStartMission(job.type);
                      onClose();
                    }}
                    className="py-2 px-3 bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 text-xs font-bold rounded-lg cursor-pointer transition-colors"
                  >
                    Accept Contract
                  </button>
                </div>
              ))}
            </>
          )}

          {tab === 'transit' && (
            <>
              <p className="text-xs text-slate-400 leading-relaxed">
                Wait at any platform to board the live Elevated Metro or Express Train with <strong className="text-slate-200">F</strong>, or purchase a <strong className="text-amber-400">$10 Express Ticket</strong> below.
              </p>
              {(['metro', 'train'] as const).map((line) => (
                <div key={line} className="flex flex-col gap-2">
                  <div className="text-xs font-display font-bold uppercase tracking-wider text-sky-400 mt-1">
                    {line === 'metro' ? 'Elevated Metro Skytrain' : 'Surface Express Commuter Rail'}
                  </div>
                  {TRANSIT_STATIONS.filter((s) => s.line === line).map((st) => (
                    <div
                      key={st.id}
                      className="p-3 rounded-xl bg-[#151b28] border border-white/8 flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="text-xs font-semibold text-white">{st.name}</div>
                        <div className="text-[11px] text-slate-400 font-mono-num">
                          Coords: ({st.x}, {st.z})
                        </div>
                      </div>
                      <button
                        disabled={hud.cash < 10}
                        onClick={() => {
                          onFastTravelTransit(st.id);
                          onClose();
                        }}
                        className="shrink-0 px-2.5 py-1.5 bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-slate-950 font-bold text-[11px] rounded-lg cursor-pointer"
                      >
                        Go $10
                      </button>
                    </div>
                  ))}
                </div>
              ))}
            </>
          )}

          {tab === 'food' && (
            <>
              <p className="text-xs text-slate-400 leading-relaxed">
                Visit any orange dining beacon across Los Vista and press <strong className="text-amber-400">E</strong> to order burgers, tacos, ramen, pizza, or espresso.
              </p>
              {foodVenues.map((venue) => (
                <div
                  key={venue.id}
                  className="p-3.5 rounded-xl bg-[#151b28] border border-white/8 flex flex-col gap-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-sm text-white">{venue.name}</span>
                    <span className="text-[11px] text-amber-400 font-mono-num">
                      ({venue.x}, {venue.z})
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">{venue.description}</p>
                </div>
              ))}
            </>
          )}

          {tab === 'properties' && (
            <>
              <p className="text-xs text-slate-400">
                Drive or walk to any green real estate marker in the city to purchase properties for automatic passive income.
              </p>
              {properties.map((prop) => {
                const owned = hud.ownedProperties.includes(prop.id);
                return (
                  <div
                    key={prop.id}
                    className="p-3.5 rounded-xl bg-[#151b28] border border-white/8 flex flex-col gap-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-sm text-white">{prop.name}</span>
                      <span className={`text-xs font-mono-num font-bold ${owned ? 'text-emerald-400' : 'text-amber-400'}`}>
                        {owned ? 'OWNED' : `$${prop.price?.toLocaleString()}`}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400">{prop.description}</p>
                    <span className="text-[11px] text-slate-500 font-mono-num">
                      Coords: ({prop.x}, {prop.z})
                    </span>
                  </div>
                );
              })}
            </>
          )}

          {tab === 'garage' && (
            <>
              <p className="text-xs text-slate-400">
                Request instant valet delivery of any vehicle class near your current location.
              </p>
              <div className="grid grid-cols-1 gap-2">
                {(Object.keys(VEHICLE_SPECS) as VehicleType[]).map((type) => {
                  const spec = VEHICLE_SPECS[type];
                  return (
                    <button
                      key={type}
                      onClick={() => {
                        onSpawnVehicle(type);
                        onClose();
                      }}
                      className="p-3 rounded-xl bg-[#151b28] hover:bg-[#1d2536] border border-white/8 flex items-center justify-between text-left cursor-pointer transition-colors"
                    >
                      <div>
                        <div className="text-sm font-semibold text-white">{spec.label}</div>
                        <div className="text-xs text-slate-400">
                          Top Speed {Math.round(spec.maxSpeed * 3.6)} km/h
                        </div>
                      </div>
                      <span className="text-xs font-semibold text-amber-400">Deliver</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {tab === 'world' && (
            <div className="flex flex-col gap-4">
              {/* Online Mode Controls */}
              <div className="p-3.5 rounded-xl bg-[#151b28] border border-white/10 flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white">Online Server</span>
                  <span className="text-xs text-sky-300 font-medium">
                    {hud.onlineStatus === 'online'
                      ? `${hud.onlinePlayerCount} Online`
                      : hud.onlineStatus === 'connecting'
                        ? 'Connecting...'
                        : 'Offline'}
                  </span>
                </div>
                <input
                  type="text"
                  maxLength={16}
                  value={callsignDraft}
                  onChange={(e) => setCallsignDraft(e.target.value)}
                  placeholder="Callsign"
                  className="px-3 py-2 bg-[#0d121c] border border-white/10 focus:border-sky-400 rounded-lg text-xs text-white outline-none"
                />
                {hud.onlineStatus === 'offline' ? (
                  <button
                    onClick={() => onConnectOnline(callsignDraft.trim() || 'Citizen')}
                    className="py-2 px-3 bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold rounded-lg cursor-pointer"
                  >
                    Join Online Server
                  </button>
                ) : (
                  <div className="flex gap-2">
                    <button
                      onClick={() => onConnectOnline(callsignDraft.trim() || 'Citizen')}
                      className="flex-1 py-2 px-3 bg-slate-700 hover:bg-slate-600 text-white text-xs font-semibold rounded-lg cursor-pointer"
                    >
                      Update Name
                    </button>
                    <button
                      onClick={onDisconnectOnline}
                      className="flex-1 py-2 px-3 bg-red-600/85 hover:bg-red-500 text-white text-xs font-semibold rounded-lg cursor-pointer"
                    >
                      Go Offline
                    </button>
                  </div>
                )}
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-300 mb-2">Time of Day</div>
                <div className="grid grid-cols-2 gap-2">
                  {(['morning', 'golden', 'sunset', 'night'] as TimeOfDay[]).map((tod) => (
                    <button
                      key={tod}
                      onClick={() => onSetTime(tod)}
                      className={`py-2 px-3 rounded-lg text-xs font-semibold capitalize cursor-pointer border ${
                        hud.timeOfDay === tod
                          ? 'bg-amber-500 text-slate-950 border-amber-400'
                          : 'bg-[#151b28] text-slate-200 border-white/10 hover:bg-[#1e2638]'
                      }`}
                    >
                      {tod}
                    </button>
                  ))}
                </div>
              </div>

              {hud.wantedStars > 0 && (
                <button
                  onClick={onClearWanted}
                  className="py-2.5 px-4 bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  Bribe Police Dispatch (Clear Wanted)
                </button>
              )}

              <div className="p-3 rounded-xl bg-[#151b28] border border-white/8 text-xs text-slate-300 space-y-1">
                <div className="font-semibold text-white mb-1">City Landmarks</div>
                <div>LSIA Airport & Runway: (245, 245)</div>
                <div>Pacific Bank Vault: (-18, -18)</div>
                <div>LS Customs Respray: (35, -35)</div>
                <div>Paleto Bay Customs: (175, -175)</div>
                <div>Docks Stunt Ramp: (105, 162)</div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
