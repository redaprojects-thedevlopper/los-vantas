import { useCallback, useEffect, useRef, useState } from 'react';
import { FoodMenuModal } from './components/FoodMenuModal';
import { GameHUD } from './components/GameHUD';
import { PauseModal } from './components/PauseModal';
import { PhoneModal } from './components/PhoneModal';
import { TitleScreen } from './components/TitleScreen';
import { CityEngine } from './game/CityEngine';
import type { ChatMessage, CityLocation, GamePhase, PlayerHudState } from './game/types';

const INITIAL_HUD: PlayerHudState = {
  cash: 500,
  health: 100,
  stamina: 100,
  hunger: 92,
  wantedStars: 0,
  wantedCooldown: 0,
  inVehicle: false,
  ridingTransit: null,
  transitStationName: null,
  vehicleName: 'On Foot',
  speedKmh: 0,
  gear: 'FOOT',
  sirenOn: false,
  district: 'Downtown Financial',
  timeOfDay: 'golden',
  clockText: '05:40 PM',
  cameraMode: 'chase',
  radioStation: 'synth',
  muted: false,
  promptText: null,
  promptAction: null,
  nearbyFoodVenue: null,
  nearbyTransitStation: null,
  activeMission: null,
  ownedProperties: [],
  missionsCompleted: 0,
  stuntMessage: null,
  toastMessage: null,
  onlineStatus: 'offline',
  onlinePlayerCount: 1,
  playerName: 'Citizen',
};

export function App() {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<CityEngine | null>(null);

  const [phase, setPhase] = useState<GamePhase>('title');
  const [hud, setHud] = useState<PlayerHudState>(INITIAL_HUD);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [foodVenue, setFoodVenue] = useState<CityLocation | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [hasSave, setHasSave] = useState(false);

  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const engine = new CityEngine(
      host,
      (nextHud) => setHud(nextHud),
      (nextPhase) => {
        setPhase(nextPhase);
        if (nextPhase !== 'playing') {
          setPhoneOpen(false);
          setFoodVenue(null);
          setChatOpen(false);
        }
      },
      (venue) => {
        setPhoneOpen(false);
        setChatOpen(false);
        setFoodVenue(venue);
      },
      (messages) => {
        setChatMessages(messages);
      },
    );
    engineRef.current = engine;
    setHasSave(engine.hasSaveData());

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setInputBlocked(phoneOpen || !!foodVenue || chatOpen);
  }, [phoneOpen, foodVenue, chatOpen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phase !== 'playing') return;

      const target = e.target as HTMLElement | null;
      const inTextInput =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');

      if (e.code === 'Escape') {
        if (foodVenue) {
          e.preventDefault();
          setFoodVenue(null);
          return;
        }
        if (chatOpen) {
          e.preventDefault();
          setChatOpen(false);
          return;
        }
        if (phoneOpen) {
          e.preventDefault();
          setPhoneOpen(false);
          return;
        }
      }

      if (inTextInput) return;

      if (e.code === 'Tab' || e.code === 'KeyM') {
        e.preventDefault();
        setFoodVenue(null);
        setChatOpen(false);
        setPhoneOpen((open) => !open);
      } else if (e.code === 'KeyT' && !phoneOpen && !foodVenue) {
        e.preventDefault();
        setChatOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, foodVenue, chatOpen, phoneOpen]);

  const handleMountMinimap = useCallback((canvas: HTMLCanvasElement | null) => {
    engineRef.current?.setMinimapCanvas(canvas);
  }, []);

  return (
    <div className="relative w-full h-screen overflow-hidden bg-[#0b0e14]">
      {/* Isolated WebGL canvas mount — never re-renders on React HUD updates */}
      <div ref={canvasHostRef} className="absolute inset-0 w-full h-full" />

      {phase === 'title' && (
        <TitleScreen
          hasSave={hasSave}
          defaultName={hud.playerName}
          onStart={(online, callsign) => engineRef.current?.startGame(online, callsign)}
          onResetSave={() => {
            engineRef.current?.resetSave();
            setHasSave(false);
          }}
        />
      )}

      {phase === 'playing' && (
        <GameHUD
          hud={hud}
          chatMessages={chatMessages}
          chatOpen={chatOpen}
          onToggleChat={() => {
            setPhoneOpen(false);
            setFoodVenue(null);
            setChatOpen((o) => !o);
          }}
          onSendChat={(text) => engineRef.current?.sendServerChat(text)}
          onOpenFoodVenue={() => {
            if (hud.nearbyFoodVenue) {
              setPhoneOpen(false);
              setChatOpen(false);
              setFoodVenue(hud.nearbyFoodVenue);
            }
          }}
          onMountMinimap={handleMountMinimap}
          onTogglePhone={() => {
            setFoodVenue(null);
            setChatOpen(false);
            setPhoneOpen((o) => !o);
          }}
          onCycleCamera={() => engineRef.current?.cycleCameraMode()}
          onCycleRadio={() => engineRef.current?.cycleRadioStation()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onCycleTime={(tod) => engineRef.current?.setTimeOfDay(tod)}
        />
      )}

      {phase === 'playing' && foodVenue && (
        <FoodMenuModal
          venue={foodVenue}
          hud={hud}
          onBuyFood={(itemId) => engineRef.current?.buyFoodItem(itemId)}
          onClose={() => setFoodVenue(null)}
        />
      )}

      {phase === 'playing' && phoneOpen && (
        <PhoneModal
          hud={hud}
          onClose={() => setPhoneOpen(false)}
          onStartMission={(t) => engineRef.current?.startMission(t)}
          onCancelMission={() => engineRef.current?.cancelMission()}
          onSpawnVehicle={(t) => engineRef.current?.spawnFavoriteVehicle(t)}
          onFastTravelTransit={(stationId) => engineRef.current?.fastTravelTransit(stationId)}
          onConnectOnline={(name) => engineRef.current?.connectOnlineServer(name)}
          onDisconnectOnline={() => engineRef.current?.disconnectOnlineServer()}
          onSetTime={(tod) => engineRef.current?.setTimeOfDay(tod)}
          onClearWanted={() => engineRef.current?.clearWantedCheat()}
        />
      )}

      {(phase === 'paused' || phase === 'wasted') && (
        <PauseModal
          phase={phase}
          cash={hud.cash}
          missionsCompleted={hud.missionsCompleted}
          onResume={() => engineRef.current?.setPhase('playing')}
          onRespawn={() => engineRef.current?.respawnFromHospital()}
          onReturnTitle={() => engineRef.current?.setPhase('title')}
          onResetSave={() => {
            engineRef.current?.resetSave();
            engineRef.current?.setPhase('playing');
          }}
        />
      )}
    </div>
  );
}

export default App;
