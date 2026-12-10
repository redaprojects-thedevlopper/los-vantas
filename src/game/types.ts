export type GamePhase = 'title' | 'playing' | 'paused' | 'wasted';

export type CameraMode = 'chase' | 'hood' | 'topdown';

export type TimeOfDay = 'morning' | 'golden' | 'sunset' | 'night';

export type VehicleType = 'sports' | 'muscle' | 'suv' | 'police' | 'taxi' | 'van';

export type RadioStationId = 'off' | 'synth' | 'funk' | 'lofi';

export type MissionType = 'taxi' | 'delivery' | 'race' | 'heist';

export type TransitLineId = 'metro' | 'train';

export type OnlineStatus = 'offline' | 'connecting' | 'online';

export interface VehicleSpec {
  type: VehicleType;
  label: string;
  maxSpeed: number;
  accel: number;
  turnSpeed: number;
  mass: number;
  length: number;
  width: number;
  height: number;
}

export interface FoodItem {
  id: string;
  name: string;
  price: number;
  healthGain: number;
  hungerGain: number;
  staminaGain: number;
  tagline: string;
}

export interface CityLocation {
  id: string;
  name: string;
  category: 'food' | 'garage' | 'property' | 'heist' | 'transit';
  x: number;
  z: number;
  y?: number;
  radius: number;
  color: string;
  price?: number;
  incomePerMin?: number;
  transitLine?: TransitLineId;
  description: string;
}

export interface TransitStation {
  id: string;
  name: string;
  line: TransitLineId;
  x: number;
  y: number;
  z: number;
  loopProgress: number; // 0..1 along loop
}

export interface ActiveMission {
  type: MissionType;
  title: string;
  objective: string;
  targetX: number;
  targetZ: number;
  checkpointIndex: number;
  totalCheckpoints: number;
  timeLeft: number;
  reward: number;
  stage: 'pickup' | 'dropoff' | 'checkpoint' | 'escape';
}

export interface RemotePlayerState {
  id: string;
  name: string;
  shirtColor: number;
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

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: number;
  system?: boolean;
}

export interface PlayerHudState {
  cash: number;
  health: number;
  stamina: number;
  hunger: number;
  wantedStars: number;
  wantedCooldown: number;
  inVehicle: boolean;
  ridingTransit: TransitLineId | null;
  transitStationName: string | null;
  vehicleName: string;
  speedKmh: number;
  gear: string;
  sirenOn: boolean;
  district: string;
  timeOfDay: TimeOfDay;
  clockText: string;
  cameraMode: CameraMode;
  radioStation: RadioStationId;
  muted: boolean;
  promptText: string | null;
  promptAction: string | null;
  nearbyFoodVenue: CityLocation | null;
  nearbyTransitStation: TransitStation | null;
  activeMission: ActiveMission | null;
  ownedProperties: string[];
  missionsCompleted: number;
  stuntMessage: string | null;
  toastMessage: string | null;
  onlineStatus: OnlineStatus;
  onlinePlayerCount: number;
  playerName: string;
}

export interface SaveData {
  cash: number;
  ownedProperties: string[];
  missionsCompleted: number;
  timeOfDay: TimeOfDay;
  playerName?: string;
}
