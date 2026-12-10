import type {
  CityLocation,
  FoodItem,
  TransitLineId,
  TransitStation,
  VehicleSpec,
  VehicleType,
} from './types';

export const WORLD_HALF_SIZE = 380;
export const BEACH_WEST_EDGE = -298;
export const OCEAN_WEST_EDGE = -336;
export const ROAD_COORDS = [-280, -210, -140, -70, 0, 70, 140, 210, 280];
export const ROAD_WIDTH = 14;
export const ROAD_SPAN = 588;

export const VEHICLE_SPECS: Record<VehicleType, VehicleSpec> = {
  sports: {
    type: 'sports',
    label: 'Banshee GT',
    maxSpeed: 50,
    accel: 31,
    turnSpeed: 2.55,
    mass: 1.1,
    length: 4.5,
    width: 2.0,
    height: 1.25,
  },
  muscle: {
    type: 'muscle',
    label: 'Dominator V8',
    maxSpeed: 45,
    accel: 28,
    turnSpeed: 2.3,
    mass: 1.35,
    length: 4.7,
    width: 2.05,
    height: 1.35,
  },
  suv: {
    type: 'suv',
    label: 'Granger XL',
    maxSpeed: 38,
    accel: 22,
    turnSpeed: 2.05,
    mass: 1.75,
    length: 4.9,
    width: 2.15,
    height: 1.75,
  },
  police: {
    type: 'police',
    label: 'LSPD Interceptor',
    maxSpeed: 48,
    accel: 30,
    turnSpeed: 2.45,
    mass: 1.3,
    length: 4.7,
    width: 2.05,
    height: 1.4,
  },
  taxi: {
    type: 'taxi',
    label: 'Downtown Cab',
    maxSpeed: 39,
    accel: 23,
    turnSpeed: 2.25,
    mass: 1.25,
    length: 4.6,
    width: 2.0,
    height: 1.45,
  },
  van: {
    type: 'van',
    label: 'Mule Express',
    maxSpeed: 34,
    accel: 19,
    turnSpeed: 1.85,
    mass: 2.1,
    length: 5.3,
    width: 2.2,
    height: 2.1,
  },
};

export const CAR_PALETTE = [
  0xd92b2b,
  0x1d4ed8,
  0xf59e0b,
  0x10b981,
  0xe2e8f0,
  0x1e293b,
  0xf97316,
  0x7c3aed,
];

export const FOOD_MENU: FoodItem[] = [
  {
    id: 'espresso',
    name: 'Sprunk & Double Espresso',
    price: 15,
    healthGain: 15,
    hungerGain: 20,
    staminaGain: 100,
    tagline: 'Instant sprint energy refill',
  },
  {
    id: 'tacos',
    name: 'Vinewood Street Tacos (3x)',
    price: 25,
    healthGain: 40,
    hungerGain: 55,
    staminaGain: 45,
    tagline: 'Quick street snack & health boost',
  },
  {
    id: 'burger',
    name: 'Heartstopper Bleeder Meal',
    price: 40,
    healthGain: 80,
    hungerGain: 90,
    staminaGain: 60,
    tagline: 'Signature Burger Shot combo',
  },
  {
    id: 'ramen',
    name: 'Little Seoul Tonkotsu Bowl',
    price: 55,
    healthGain: 100,
    hungerGain: 100,
    staminaGain: 100,
    tagline: 'Full vitals restoration',
  },
  {
    id: 'pizza',
    name: 'Harbor Whole Pepperoni Pie',
    price: 65,
    healthGain: 100,
    hungerGain: 100,
    staminaGain: 85,
    tagline: 'Hearty feast for long chases',
  },
];

export interface StuntRamp {
  x: number;
  z: number;
  width: number;
  length: number;
  height: number;
  dirX: number;
  dirZ: number;
}

export const STUNT_RAMPS: StuntRamp[] = [
  { x: 105, z: 162, width: 6.5, length: 12, height: 3.4, dirX: 0, dirZ: -1 },
  { x: -292, z: -35, width: 6.0, length: 10, height: 2.8, dirX: 1, dirZ: 0 },
  { x: 35, z: -105, width: 6.0, length: 10, height: 2.8, dirX: 0, dirZ: 1 },
  // LSIA Airport Mega Runway Ramp
  { x: 245, z: 245, width: 8.5, length: 15, height: 4.5, dirX: -1, dirZ: 0 },
  { x: -175, z: 175, width: 6.5, length: 12, height: 3.2, dirX: 1, dirZ: 0 },
];

// Transit Loops: Rectangular closed loops around the Giant City
export const METRO_LOOP_HALF = 175; // Elevated Skytrain (y = 8.4)
export const METRO_ELEVATION = 8.4;
export const TRAIN_LOOP_HALF = 245; // Surface Commuter Express Train (y = 0.25)

export const TRANSIT_STATIONS: TransitStation[] = [
  // Elevated Metro Stations
  { id: 'metro_central', name: 'Downtown Metro Hub', line: 'metro', x: 0, y: METRO_ELEVATION, z: -175, loopProgress: 0.125 },
  { id: 'metro_east', name: 'Mirror Park Metro', line: 'metro', x: 175, y: METRO_ELEVATION, z: 0, loopProgress: 0.375 },
  { id: 'metro_south', name: 'Cypress Docks Metro', line: 'metro', x: 0, y: METRO_ELEVATION, z: 175, loopProgress: 0.625 },
  { id: 'metro_west', name: 'Little Seoul Metro', line: 'metro', x: -175, y: METRO_ELEVATION, z: 0, loopProgress: 0.875 },
  // Surface Express Commuter Train Stations
  { id: 'train_north', name: 'Vinewood Union Station', line: 'train', x: 0, y: 0.25, z: -245, loopProgress: 0.125 },
  { id: 'train_airport', name: 'LSIA Airport Terminal', line: 'train', x: 245, y: 0.25, z: 0, loopProgress: 0.375 },
  { id: 'train_docks', name: 'South Harbor Rail', line: 'train', x: 0, y: 0.25, z: 245, loopProgress: 0.625 },
  { id: 'train_beach', name: 'Vespucci Rail Plaza', line: 'train', x: -245, y: 0.25, z: 0, loopProgress: 0.875 },
];

/**
 * Sample a rectangular rail loop where progress t in [0, 1) travels clockwise:
 * Top edge (-half .. +half, z = -half) -> Right edge -> Bottom edge -> Left edge.
 */
export function sampleRailLoop(
  half: number,
  tNorm: number,
): { x: number; z: number; yaw: number } {
  const t = ((tNorm % 1) + 1) % 1;
  const seg = t * 4;
  if (seg < 1) {
    // North edge: (-half, -half) -> (+half, -half), heading +X (yaw = -PI/2)
    return { x: -half + seg * 2 * half, z: -half, yaw: -Math.PI / 2 };
  }
  if (seg < 2) {
    // East edge: (+half, -half) -> (+half, +half), heading +Z (yaw = PI)
    const u = seg - 1;
    return { x: half, z: -half + u * 2 * half, yaw: Math.PI };
  }
  if (seg < 3) {
    // South edge: (+half, +half) -> (-half, +half), heading -X (yaw = +PI/2)
    const u = seg - 2;
    return { x: half - u * 2 * half, z: half, yaw: Math.PI / 2 };
  }
  // West edge: (-half, +half) -> (-half, -half), heading -Z (yaw = 0)
  const u = seg - 3;
  return { x: -half, z: half - u * 2 * half, yaw: 0 };
}

/**
 * Deterministic synchronized transit position with smooth station stops (6s dwell at each station).
 */
export function getTransitPose(line: TransitLineId, worldTimeSec: number): {
  x: number;
  y: number;
  z: number;
  yaw: number;
  isStopped: boolean;
  stationName: string | null;
  speed: number;
} {
  const cycleSeconds = line === 'metro' ? 56 : 72;
  const phaseShift = line === 'metro' ? 0 : 0.25;
  const rawPhase = ((worldTimeSec / cycleSeconds + phaseShift) % 1 + 1) % 1;

  // Divide loop into 4 quarters; each quarter has travel + station dwell at midpoint
  const quarterIdx = Math.floor(rawPhase * 4);
  const inQuarter = (rawPhase * 4) % 1; // 0..1

  // Dwell between 0.42 and 0.58 of each quarter (station sits at 0.50 of quarter!)
  let adjInQuarter = inQuarter;
  let isStopped = false;
  if (inQuarter >= 0.42 && inQuarter <= 0.58) {
    adjInQuarter = 0.5;
    isStopped = true;
  } else if (inQuarter < 0.42) {
    adjInQuarter = (inQuarter / 0.42) * 0.5;
  } else {
    adjInQuarter = 0.5 + ((inQuarter - 0.58) / 0.42) * 0.5;
  }

  const loopT = (quarterIdx + adjInQuarter) / 4;
  const half = line === 'metro' ? METRO_LOOP_HALF : TRAIN_LOOP_HALF;
  const y = line === 'metro' ? METRO_ELEVATION : 0.25;
  const pose = sampleRailLoop(half, loopT);

  const lineStations = TRANSIT_STATIONS.filter((s) => s.line === line);
  const stationName = isStopped ? lineStations[quarterIdx % lineStations.length]?.name ?? null : null;

  return {
    x: pose.x,
    y,
    z: pose.z,
    yaw: pose.yaw,
    isStopped,
    stationName,
    speed: isStopped ? 0 : line === 'metro' ? 28 : 34,
  };
}

export const CITY_LOCATIONS: CityLocation[] = [
  // Food Restaurants & Street Food Stands
  {
    id: 'burger_shot',
    name: 'Burger Shot Diner',
    category: 'food',
    x: -35,
    z: 35,
    radius: 6,
    color: '#f59e0b',
    description: 'Order hot burgers, meals & energy drinks',
  },
  {
    id: 'bean_machine',
    name: 'Vespucci Bean Cafe',
    category: 'food',
    x: -265,
    z: 28,
    radius: 6,
    color: '#f59e0b',
    description: 'Beachfront espresso, pastries & stamina boosts',
  },
  {
    id: 'vinewood_tacos',
    name: 'Vinewood Taco Truck',
    category: 'food',
    x: -35,
    z: -175,
    radius: 6,
    color: '#f59e0b',
    description: 'Authentic street tacos & fresh agua fresca',
  },
  {
    id: 'seoul_noodles',
    name: 'Little Seoul Noodle Bar',
    category: 'food',
    x: -175,
    z: 35,
    radius: 6,
    color: '#f59e0b',
    description: 'Hot ramen bowls & full health recovery',
  },
  {
    id: 'harbor_pizza',
    name: 'Harbor Slice Pizzeria',
    category: 'food',
    x: 105,
    z: 35,
    radius: 6,
    color: '#f59e0b',
    description: 'Wood-fired pepperoni pies & sodas',
  },
  {
    id: 'airport_bistro',
    name: 'LSIA Terminal Grill',
    category: 'food',
    x: 175,
    z: 175,
    radius: 6,
    color: '#f59e0b',
    description: 'Pre-flight burgers & espresso bar',
  },
  // Mod Garages
  {
    id: 'pay_n_spray',
    name: 'LS Customs & Respray',
    category: 'garage',
    x: 35,
    z: -35,
    radius: 6.5,
    color: '#06b6d4',
    price: 150,
    description: 'Repair vehicle, fresh metallic paint & clear Wanted ($150)',
  },
  {
    id: 'docks_garage',
    name: 'Cypress Mod Garage',
    category: 'garage',
    x: 105,
    z: 105,
    radius: 6.5,
    color: '#06b6d4',
    price: 150,
    description: 'Full vehicle tune-up & evade police heat ($150)',
  },
  {
    id: 'north_garage',
    name: 'Paleto Bay Customs',
    category: 'garage',
    x: 175,
    z: -175,
    radius: 6.5,
    color: '#06b6d4',
    price: 150,
    description: 'Northside respray bay & police heat wipe ($150)',
  },
  // Heist
  {
    id: 'pacific_bank',
    name: 'Pacific Standard Vault',
    category: 'heist',
    x: -18,
    z: -18,
    radius: 6,
    color: '#ef4444',
    description: 'High-risk Vault Heist ($2,500 payout · Triggers Police)',
  },
  // Real Estate Properties
  {
    id: 'prop_penthouse',
    name: 'Eclipse Penthouse',
    category: 'property',
    x: -105,
    z: -105,
    radius: 6,
    color: '#10b981',
    price: 1800,
    incomePerMin: 240,
    description: 'Luxury suite generating $240/min passive income',
  },
  {
    id: 'prop_beach_club',
    name: 'Del Perro Beach Club',
    category: 'property',
    x: -265,
    z: -105,
    radius: 6,
    color: '#10b981',
    price: 1200,
    incomePerMin: 160,
    description: 'Oceanfront club generating $160/min passive income',
  },
  {
    id: 'prop_auto_shop',
    name: 'Vinewood Auto Dealership',
    category: 'property',
    x: 105,
    z: -105,
    radius: 6,
    color: '#10b981',
    price: 2600,
    incomePerMin: 360,
    description: 'Flagship showroom generating $360/min passive income',
  },
  {
    id: 'prop_air_hangar',
    name: 'LSIA Private Hangar',
    category: 'property',
    x: 245,
    z: 175,
    radius: 6,
    color: '#10b981',
    price: 3400,
    incomePerMin: 480,
    description: 'Executive aviation hub generating $480/min passive income',
  },
];

export interface BuildingBlock {
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  style: 'skyscraper' | 'commercial' | 'residential' | 'warehouse' | 'park' | 'airport';
  accentColor: number;
}

export function generateCityBlocks(): BuildingBlock[] {
  const blocks: BuildingBlock[] = [];
  // 8x8 block centers between 9x9 ROAD_COORDS (-280..-210..-140..-70..0..70..140..210..280)
  const centers = [-245, -175, -105, -35, 35, 105, 175, 245];
  let seed = 1337;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  for (const bx of centers) {
    for (const bz of centers) {
      // Keep Metro & Train station pads clear!
      const nearStation = TRANSIT_STATIONS.some((s) => Math.hypot(s.x - bx, s.z - bz) < 28);
      if (nearStation) continue;

      // LSIA Airport Runway District (Southeast quadrant: x >= 175 && z >= 175)
      if (bx >= 175 && bz >= 175) {
        if (bx === 245 && bz === 245) {
          // Airport Hangar on north side of runway
          blocks.push({
            x: 245,
            z: 228,
            width: 28,
            depth: 14,
            height: 12,
            style: 'airport',
            accentColor: 0x38bdf8,
          });
        } else if (bx === 175 && bz === 245) {
          // Air Traffic Control Tower
          blocks.push({
            x: 165,
            z: 235,
            width: 10,
            depth: 10,
            height: 44,
            style: 'skyscraper',
            accentColor: 0x38bdf8,
          });
        }
        continue;
      }

      // Dedicated Interactive Plaza Slots
      if (bx === -35 && bz === 35) {
        blocks.push({
          x: bx + 10,
          z: bz - 10,
          width: 22,
          depth: 20,
          height: 9,
          style: 'commercial',
          accentColor: 0xf59e0b,
        });
        continue;
      }
      if (bx === 35 && bz === -35) {
        blocks.push({
          x: bx - 10,
          z: bz + 10,
          width: 24,
          depth: 18,
          height: 8.5,
          style: 'warehouse',
          accentColor: 0x06b6d4,
        });
        continue;
      }
      if (bx === 105 && bz === 105) {
        blocks.push({
          x: bx - 10,
          z: bz - 10,
          width: 22,
          depth: 22,
          height: 11,
          style: 'warehouse',
          accentColor: 0x3b82f6,
        });
        continue;
      }
      if (bx === 35 && bz === 35) {
        blocks.push({
          x: bx,
          z: bz,
          width: 44,
          depth: 44,
          height: 0.4,
          style: 'park',
          accentColor: 0x10b981,
        });
        continue;
      }
      if (bx === 245 && bz === -105) {
        // Mirror Park North Lake Plaza
        blocks.push({
          x: bx,
          z: bz,
          width: 44,
          depth: 44,
          height: 0.4,
          style: 'park',
          accentColor: 0x10b981,
        });
        continue;
      }

      const distCenter = Math.hypot(bx, bz);
      const subOffsets = [
        [-11, -11],
        [11, -11],
        [-11, 11],
        [11, 11],
      ];

      for (const [ox, oz] of subOffsets) {
        const px = bx + ox;
        const pz = bz + oz;
        if (Math.hypot(px - -18, pz - -18) < 13) continue;
        // Keep elevated metro viaduct columns & food lots clear
        if (CITY_LOCATIONS.some((l) => Math.hypot(l.x - px, l.z - pz) < 12)) continue;

        let style: BuildingBlock['style'] = 'commercial';
        let height = 11 + rand() * 14;
        if (distCenter < 75) {
          style = 'skyscraper';
          height = 32 + rand() * 44;
        } else if (distCenter < 135 && rand() > 0.4) {
          style = 'skyscraper';
          height = 22 + rand() * 24;
        } else if (bz > 120 && bx < 160) {
          style = 'warehouse';
          height = 9 + rand() * 10;
        } else if (bx > 130 && bz < 120) {
          style = 'residential';
          height = 9 + rand() * 11;
        } else if (bx < -140 && bz < 100 && bz > -120) {
          // Little Seoul neon mid-rise
          style = 'commercial';
          height = 14 + rand() * 16;
        }

        const palette = [0x38bdf8, 0xf59e0b, 0x10b981, 0xe11d48, 0x818cf8];
        blocks.push({
          x: px,
          z: pz,
          width: 15.5 + rand() * 4,
          depth: 15.5 + rand() * 4,
          height,
          style,
          accentColor: palette[Math.floor(rand() * palette.length)],
        });
      }
    }
  }

  return blocks;
}

export const CITY_BLOCKS = generateCityBlocks();

export function getDistrictName(x: number, z: number): string {
  if (x < OCEAN_WEST_EDGE) return 'Pacific Ocean';
  if (x < BEACH_WEST_EDGE + 26) return 'Vespucci Beach';
  if (x > 145 && z > 145) return 'LSIA Airport';
  if (Math.hypot(x, z) < 75) return 'Downtown Financial';
  if (z < -145 && x < 80) return 'Vinewood Boulevard';
  if (z < -145 && x >= 80) return 'Paleto Northside';
  if (x < -145 && z >= -145 && z <= 145) return 'Little Seoul';
  if (z > 145 && x <= 145) return 'Cypress Docks';
  if (x > 120 && z >= -145 && z <= 145) return 'Mirror Park';
  return 'Del Perro Heights';
}

export function groundHeightAt(x: number, z: number): number {
  // Del Perro Pier extending west over Pacific Ocean
  if (z >= -10 && z <= 10 && x <= -290 && x >= -375) {
    return 1.3;
  }

  // Stunt Ramps
  for (const r of STUNT_RAMPS) {
    const dx = x - r.x;
    const dz = z - r.z;
    const along = dx * r.dirX + dz * r.dirZ;
    const across = Math.abs(dx * -r.dirZ + dz * r.dirX);
    if (across <= r.width * 0.5 && Math.abs(along) <= r.length * 0.5) {
      const t = (along + r.length * 0.5) / r.length;
      return Math.max(0, t * r.height);
    }
  }

  // Beach slope into ocean
  if (x < BEACH_WEST_EDGE) {
    const t = Math.min(1, Math.max(0, (BEACH_WEST_EDGE - x) / 48));
    return -t * 1.4;
  }

  return 0;
}
