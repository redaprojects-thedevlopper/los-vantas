import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MultiplayerClient } from '../services/multiplayer';
import { CityAudioEngine } from './audio';
import {
  BEACH_WEST_EDGE,
  CAR_PALETTE,
  CITY_BLOCKS,
  CITY_LOCATIONS,
  FOOD_MENU,
  getDistrictName,
  getTransitPose,
  groundHeightAt,
  METRO_ELEVATION,
  METRO_LOOP_HALF,
  OCEAN_WEST_EDGE,
  ROAD_COORDS,
  ROAD_SPAN,
  ROAD_WIDTH,
  STUNT_RAMPS,
  TRAIN_LOOP_HALF,
  TRANSIT_STATIONS,
  VEHICLE_SPECS,
  WORLD_HALF_SIZE,
} from './cityLayout';
import {
  type CharacterRig,
  createBuildingGroup,
  createCharacterModel,
  createFoodStandModel,
  createStuntRampMesh,
  createTransitStationStructure,
  createTransitTrainModel,
  createVehicleModel,
  type VehicleRig,
} from './models';
import {
  createBuildingFacadeTexture,
  createContactShadowTexture,
  createRoadTexture,
  createRunwayTexture,
  createSandTexture,
  createSidewalkTexture,
} from './textures';
import type {
  ActiveMission,
  CameraMode,
  ChatMessage,
  CityLocation,
  GamePhase,
  MissionType,
  OnlineStatus,
  PlayerHudState,
  RadioStationId,
  RemotePlayerState,
  SaveData,
  TimeOfDay,
  TransitLineId,
  TransitStation,
  VehicleType,
} from './types';

const SAVE_KEY = 'los_vista_save_v1';

const _camTarget = new THREE.Vector3();
const _camPos = new THREE.Vector3();
const _skyTarget = new THREE.Color();
const _sunColorTarget = new THREE.Color();
const _dummy = new THREE.Object3D();

interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

interface VehicleEntity {
  id: string;
  type: VehicleType;
  colorHex: number;
  rig: VehicleRig;
  x: number;
  y: number;
  z: number;
  vy: number;
  yaw: number;
  speed: number;
  steerAngle: number;
  isAI: boolean;
  isPolice: boolean;
  aiAxis: 'x' | 'z';
  aiDir: 1 | -1;
  aiRoadCoord: number;
  aiTurnCooldown: number;
  aiPanicTimer: number;
  sirenOn: boolean;
  hp: number;
  airTime: number;
}

interface PedestrianEntity {
  rig: CharacterRig;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  walkPhase: number;
  panicTimer: number;
  pauseTimer: number;
  socialTimer: number;
}

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface RemoteActor {
  state: RemotePlayerState;
  charRig: CharacterRig;
  vehicleRig: VehicleRig | null;
  vehicleType: VehicleType | null;
  nameSprite: THREE.Sprite;
  renderX: number;
  renderY: number;
  renderZ: number;
  renderYaw: number;
}

const TIME_PRESETS: Record<
  TimeOfDay,
  { sky: number; sunColor: number; sunIntensity: number; hemiIntensity: number; sunPos: [number, number, number]; clock: string }
> = {
  morning: {
    sky: 0x7dd3fc,
    sunColor: 0xfff3d6,
    sunIntensity: 1.55,
    hemiIntensity: 0.75,
    sunPos: [125, 130, 85],
    clock: '09:15 AM',
  },
  golden: {
    sky: 0xfdba74,
    sunColor: 0xffd199,
    sunIntensity: 1.65,
    hemiIntensity: 0.68,
    sunPos: [-150, 72, 85],
    clock: '05:40 PM',
  },
  sunset: {
    sky: 0xc084fc,
    sunColor: 0xff8a65,
    sunIntensity: 1.3,
    hemiIntensity: 0.55,
    sunPos: [-170, 38, -55],
    clock: '07:25 PM',
  },
  night: {
    sky: 0x0b1120,
    sunColor: 0x93c5fd,
    sunIntensity: 0.55,
    hemiIntensity: 0.36,
    sunPos: [80, 140, -90],
    clock: '11:45 PM',
  },
};

function createNameTagSprite(name: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'rgba(11, 14, 20, 0.82)';
  ctx.roundRect(16, 12, 224, 40, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.7)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 24px Plus Jakarta Sans, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name.slice(0, 16), 128, 33);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(3.4, 0.85, 1);
  return sprite;
}

export class CityEngine {
  private container: HTMLElement;
  private minimapCanvas: HTMLCanvasElement | null = null;
  private onHudUpdate: (hud: PlayerHudState) => void;
  private onPhaseChange: (phase: GamePhase) => void;
  private onOpenFoodMenu: (venue: CityLocation) => void;
  private onChatUpdate: (messages: ChatMessage[]) => void;

  private isSoftwareGl: boolean;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private oceanMesh!: THREE.Mesh;

  public audio = new CityAudioEngine();
  private multiplayer: MultiplayerClient;

  private colliders: ColliderBox[] = [];
  private vehicles: VehicleEntity[] = [];
  private pedestrians: PedestrianEntity[] = [];
  private particles: Particle[] = [];
  private remoteActors = new Map<string, RemoteActor>();
  private contactShadowTex!: THREE.Texture;

  // Transit trains
  private metroMesh!: THREE.Group;
  private trainMesh!: THREE.Group;
  private metroPose = getTransitPose('metro', 0);
  private trainPose = getTransitPose('train', 0);
  private ridingTransit: TransitLineId | null = null;
  private serverClockOffset = 0;

  // Waypoint & location visual beacons
  private locationBeacons: { id: string; ring: THREE.Mesh; x: number; z: number }[] = [];
  private missionBeacon!: THREE.Group;
  private missionRingMat!: THREE.MeshBasicMaterial;

  // Player state
  private phase: GamePhase = 'title';
  private playerRig!: CharacterRig;
  private playerName = 'Citizen';
  private playerX = -26;
  private playerY = 0;
  private playerZ = 6;
  private playerVy = 0;
  private playerYaw = Math.PI;
  private playerWalkPhase = 0;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private activeVehicle: VehicleEntity | null = null;

  // Camera state
  private cameraMode: CameraMode = 'chase';
  private camOrbitYaw = 0;
  private camOrbitPitch = 0.28;
  private isPointerDown = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private cameraShake = 0;
  private hitstopTimer = 0;

  // RPG / Real-life simulation state
  private cash = 650;
  private health = 100;
  private stamina = 100;
  private hunger = 92;
  private wantedStars = 0;
  private wantedCooldown = 0;
  private ownedProperties: string[] = [];
  private missionsCompleted = 0;
  private timeOfDay: TimeOfDay = 'golden';
  private radioStation: RadioStationId = 'synth';
  private muted = false;
  private activeMission: ActiveMission | null = null;
  private stuntMessage: string | null = null;
  private stuntMsgTimer = 0;
  private toastMessage: string | null = null;
  private toastTimer = 0;
  private incomeTimer = 0;
  private crimeCooldown = 0;

  // Online server state
  private onlineStatus: OnlineStatus = 'offline';
  private onlinePlayerCount = 0;
  private netSyncTimer = 0;
  private chatMessages: ChatMessage[] = [];

  // Input state
  private heldKeys = new Set<string>();
  private frameId = 0;
  private disposed = false;
  private lastTime = performance.now();
  private elapsed = 0;
  private hudSyncTimer = 0;
  private contextLost = false;
  private inputBlocked = false;

  private disposables: { dispose: () => void }[] = [];

  constructor(
    container: HTMLElement,
    onHudUpdate: (hud: PlayerHudState) => void,
    onPhaseChange: (phase: GamePhase) => void,
    onOpenFoodMenu: (venue: CityLocation) => void,
    onChatUpdate: (messages: ChatMessage[]) => void,
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onPhaseChange = onPhaseChange;
    this.onOpenFoodMenu = onOpenFoodMenu;
    this.onChatUpdate = onChatUpdate;

    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.multiplayer = new MultiplayerClient({
      onStatusChange: (status, count) => {
        this.onlineStatus = status;
        this.onlinePlayerCount = count;
        this.emitHud();
      },
      onServerClockSync: (serverTimeSec) => {
        this.serverClockOffset = serverTimeSec - this.elapsed;
      },
      onPlayersSnapshot: (localId, list) => {
        const activeIds = new Set<string>();
        for (const p of list) {
          if (p.id === localId) continue;
          activeIds.add(p.id);
          this.upsertRemoteActor(p);
        }
        // Remove disconnected players idempotently
        for (const [id] of this.remoteActors) {
          if (!activeIds.has(id)) {
            this.removeRemoteActor(id);
          }
        }
      },
      onPlayerJoined: (player) => {
        this.upsertRemoteActor(player);
      },
      onPlayerLeft: (playerId) => {
        this.removeRemoteActor(playerId);
      },
      onChatHistory: (msgs) => {
        this.chatMessages = msgs;
        this.onChatUpdate([...this.chatMessages]);
      },
      onChatMessage: (msg) => {
        if (this.chatMessages.some((m) => m.id === msg.id)) return;
        this.chatMessages.push(msg);
        if (this.chatMessages.length > 40) this.chatMessages.shift();
        this.onChatUpdate([...this.chatMessages]);
      },
    });

    this.loadSave();
    this.initThree();
    this.buildWorld();
    this.spawnInitialActors();
    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.emitHud();
    this.scheduleNextTick();
  }

  public setMinimapCanvas(canvas: HTMLCanvasElement | null) {
    this.minimapCanvas = canvas;
  }

  public hasSaveData(): boolean {
    try {
      return localStorage.getItem(SAVE_KEY) !== null;
    } catch {
      return false;
    }
  }

  private loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      if (typeof parsed.cash === 'number') this.cash = parsed.cash;
      if (Array.isArray(parsed.ownedProperties)) this.ownedProperties = parsed.ownedProperties;
      if (typeof parsed.missionsCompleted === 'number') this.missionsCompleted = parsed.missionsCompleted;
      if (parsed.timeOfDay && TIME_PRESETS[parsed.timeOfDay]) this.timeOfDay = parsed.timeOfDay;
      if (typeof parsed.playerName === 'string' && parsed.playerName.trim()) {
        this.playerName = parsed.playerName.trim();
      }
    } catch {
      // Ignore corrupt save
    }
  }

  private saveProgress() {
    try {
      const payload: SaveData = {
        cash: Math.round(this.cash),
        ownedProperties: this.ownedProperties,
        missionsCompleted: this.missionsCompleted,
        timeOfDay: this.timeOfDay,
        playerName: this.playerName,
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage errors
    }
  }

  public resetSave() {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      // ignore
    }
    this.cash = 650;
    this.ownedProperties = [];
    this.missionsCompleted = 0;
    this.wantedStars = 0;
    this.health = 100;
    this.hunger = 95;
    this.stamina = 100;
    this.activeMission = null;
    this.showToast('Started fresh life in Los Vista');
    this.emitHud();
  }

  private initThree() {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.contextLost = true;
    });
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      this.contextLost = false;
    });

    this.scene = new THREE.Scene();
    const preset = TIME_PRESETS[this.timeOfDay];
    this.scene.background = new THREE.Color(preset.sky);
    this.scene.fog = new THREE.FogExp2(preset.sky, 0.0018);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    this.disposables.push(envTex);
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(62, width / height, 0.25, 1150);
    this.camera.position.set(28, 36, 58);

    this.hemiLight = new THREE.HemisphereLight(0xbae6fd, 0x334155, preset.hemiIntensity);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(preset.sunColor, preset.sunIntensity);
    this.sunLight.position.set(...preset.sunPos);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 420;
    const d = 145;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);
  }

  private buildWorld() {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.contactShadowTex = createContactShadowTexture();
    this.disposables.push(this.contactShadowTex);

    const sidewalkTex = createSidewalkTexture(maxAniso);
    const roadH = createRoadTexture(maxAniso, true);
    const roadV = createRoadTexture(maxAniso, false);
    const runwayTex = createRunwayTexture(maxAniso);
    const sandTex = createSandTexture(maxAniso);
    const skyFacade = createBuildingFacadeTexture('skyscraper', maxAniso);
    const commFacade = createBuildingFacadeTexture('commercial', maxAniso);
    const resFacade = createBuildingFacadeTexture('residential', maxAniso);
    const wareFacade = createBuildingFacadeTexture('warehouse', maxAniso);
    this.disposables.push(
      sidewalkTex,
      roadH,
      roadV,
      runwayTex,
      sandTex,
      skyFacade,
      commFacade,
      resFacade,
      wareFacade,
    );

    // 1. Giant Urban Ground Deck (1200x1200)
    const groundMat = new THREE.MeshStandardMaterial({
      map: sidewalkTex,
      roughness: 0.88,
      metalness: 0.05,
    });
    const cityBase = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), groundMat);
    cityBase.rotation.x = -Math.PI / 2;
    cityBase.position.set(280, 0, 0);
    cityBase.receiveShadow = true;
    this.scene.add(cityBase);

    // 2. Vespucci Golden Sand Beach Strip
    const sandMat = new THREE.MeshStandardMaterial({ map: sandTex, roughness: 0.94 });
    const beach = new THREE.Mesh(new THREE.PlaneGeometry(95, 1200), sandMat);
    beach.rotation.x = -Math.PI / 2;
    beach.position.set(BEACH_WEST_EDGE - 38, -0.35, 0);
    beach.receiveShadow = true;
    this.scene.add(beach);

    // 3. Pacific Ocean Water
    const oceanMat = new THREE.MeshPhysicalMaterial({
      color: 0x0284c7,
      roughness: 0.14,
      metalness: 0.12,
      clearcoat: 1.0,
    });
    this.oceanMesh = new THREE.Mesh(new THREE.PlaneGeometry(1100, 1600, 16, 16), oceanMat);
    this.oceanMesh.rotation.x = -Math.PI / 2;
    this.oceanMesh.position.set(OCEAN_WEST_EDGE - 530, -0.85, 0);
    this.oceanMesh.receiveShadow = true;
    this.scene.add(this.oceanMesh);

    // 4. Del Perro Pier & Ferris Wheel
    const pierDeck = new THREE.Mesh(
      new THREE.BoxGeometry(90, 0.5, 19),
      new THREE.MeshStandardMaterial({ color: 0x78553a, roughness: 0.88 }),
    );
    pierDeck.position.set(-335, 1.05, 0);
    pierDeck.castShadow = true;
    pierDeck.receiveShadow = true;
    this.scene.add(pierDeck);

    const pilingGeo = new THREE.CylinderGeometry(0.35, 0.35, 3.2, 8);
    const pilingMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.9 });
    for (let px = -304; px >= -372; px -= 17) {
      for (const pz of [-8, 8]) {
        const piling = new THREE.Mesh(pilingGeo, pilingMat);
        piling.position.set(px, -0.4, pz);
        this.scene.add(piling);
      }
    }

    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(-364, 11.5, 0);
    const wheelRing = new THREE.Mesh(
      new THREE.TorusGeometry(8.5, 0.32, 10, 28),
      new THREE.MeshStandardMaterial({
        color: 0xf43f5e,
        emissive: 0xe11d48,
        emissiveIntensity: 0.5,
        roughness: 0.35,
      }),
    );
    wheelRing.rotation.y = Math.PI / 2;
    wheelGroup.add(wheelRing);
    this.scene.add(wheelGroup);

    // 5. LSIA Airport Runway Strip
    const runway = new THREE.Mesh(
      new THREE.PlaneGeometry(132, 22),
      new THREE.MeshStandardMaterial({
        map: runwayTex,
        roughness: 0.72,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    runway.rotation.x = -Math.PI / 2;
    runway.position.set(215, 0.05, 256);
    runway.receiveShadow = true;
    this.scene.add(runway);

    // 6. Giant 9x9 Road Network
    const roadHMat = new THREE.MeshStandardMaterial({
      map: roadH,
      roughness: 0.78,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const roadVMat = new THREE.MeshStandardMaterial({
      map: roadV,
      roughness: 0.78,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const interMat = new THREE.MeshStandardMaterial({
      color: 0x252932,
      roughness: 0.8,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

    for (const rc of ROAD_COORDS) {
      const hRoad = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_SPAN, ROAD_WIDTH), roadHMat);
      hRoad.rotation.x = -Math.PI / 2;
      hRoad.position.set(0, 0.03, rc);
      hRoad.receiveShadow = true;
      this.scene.add(hRoad);

      const vRoad = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, ROAD_SPAN), roadVMat);
      vRoad.rotation.x = -Math.PI / 2;
      vRoad.position.set(rc, 0.04, 0);
      vRoad.receiveShadow = true;
      this.scene.add(vRoad);
    }

    for (const rx of ROAD_COORDS) {
      for (const rz of ROAD_COORDS) {
        const patch = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, ROAD_WIDTH), interMat);
        patch.rotation.x = -Math.PI / 2;
        patch.position.set(rx, 0.05, rz);
        patch.receiveShadow = true;
        this.scene.add(patch);
      }
    }

    // 7. Elevated Metro Viaduct & Surface Express Rail Tracks
    this.buildTransitInfrastructure();

    // 8. City Buildings & AABB Colliders
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.35 });
    const parkMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.92 });
    const facadeMats = {
      skyscraper: new THREE.MeshStandardMaterial({ map: skyFacade, roughness: 0.28, metalness: 0.55 }),
      commercial: new THREE.MeshStandardMaterial({ map: commFacade, roughness: 0.65, metalness: 0.1 }),
      residential: new THREE.MeshStandardMaterial({ map: resFacade, roughness: 0.72, metalness: 0.05 }),
      warehouse: new THREE.MeshStandardMaterial({ map: wareFacade, roughness: 0.52, metalness: 0.45 }),
      airport: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.6 }),
    };

    for (const block of CITY_BLOCKS) {
      const mat = block.style === 'park' ? parkMat : facadeMats[block.style];
      const bGroup = createBuildingGroup(block, mat, trimMat, parkMat);
      this.scene.add(bGroup);

      if (block.style !== 'park') {
        this.colliders.push({
          minX: block.x - block.width * 0.5 - 0.5,
          maxX: block.x + block.width * 0.5 + 0.5,
          minZ: block.z - block.depth * 0.5 - 0.5,
          maxZ: block.z + block.depth * 0.5 + 0.5,
        });
      }
    }

    // 9. Food Stands / Restaurant Kiosks at every food location
    for (const loc of CITY_LOCATIONS) {
      if (loc.category === 'food') {
        this.scene.add(createFoodStandModel(loc.x + 5.2, loc.z - 4.2));
      }
    }

    // 10. Stunt Ramps
    for (const ramp of STUNT_RAMPS) {
      this.scene.add(createStuntRampMesh(ramp));
    }

    // 11. Instanced Palm Trees across Beach & Boulevards
    const palmCoords: [number, number][] = [];
    for (let z = -290; z <= 290; z += 22) {
      if (Math.abs(z) < 16) continue;
      palmCoords.push([-294, z]);
      palmCoords.push([292, z]);
    }
    for (let x = -260; x <= 260; x += 28) {
      palmCoords.push([x, -292]);
      if (x < 140) palmCoords.push([x, 292]);
    }

    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.34, 7.5, 7);
    trunkGeo.translate(0, 3.75, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7c5338, roughness: 0.92 });
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, palmCoords.length);
    trunkInst.castShadow = true;

    const frondGeo = new THREE.ConeGeometry(2.6, 2.2, 6);
    frondGeo.translate(0, 7.6, 0);
    const frondMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.78 });
    const frondInst = new THREE.InstancedMesh(frondGeo, frondMat, palmCoords.length);
    frondInst.castShadow = true;

    const tint = new THREE.Color();
    palmCoords.forEach(([px, pz], idx) => {
      const s = 0.85 + (idx % 5) * 0.08;
      _dummy.position.set(px, 0, pz);
      _dummy.rotation.set(0, (idx * 1.1) % Math.PI, (idx % 2 === 0 ? 1 : -1) * 0.05);
      _dummy.scale.set(s, s, s);
      _dummy.updateMatrix();
      trunkInst.setMatrixAt(idx, _dummy.matrix);
      frondInst.setMatrixAt(idx, _dummy.matrix);
      tint.setHSL(0.32 + (idx % 4) * 0.02, 0.65, 0.42 + (idx % 3) * 0.05);
      frondInst.setColorAt(idx, tint);
    });
    trunkInst.instanceMatrix.needsUpdate = true;
    frondInst.instanceMatrix.needsUpdate = true;
    if (frondInst.instanceColor) frondInst.instanceColor.needsUpdate = true;
    trunkInst.computeBoundingSphere();
    frondInst.computeBoundingSphere();
    this.scene.add(trunkInst, frondInst);

    // 12. Vinewood Horizon Mountains & Coastal Perimeter
    const hillGeo = new THREE.ConeGeometry(75, 62, 7);
    const hillMat = new THREE.MeshStandardMaterial({ color: 0x4d5e45, roughness: 0.95 });
    const hillCoords: [number, number, number][] = [
      [-180, -390, 1.3],
      [-40, -410, 1.7],
      [110, -400, 1.5],
      [260, -385, 1.4],
      [390, -240, 1.6],
      [410, -60, 1.7],
      [400, 120, 1.4],
      [385, 290, 1.3],
      [200, 410, 1.4],
      [-20, 415, 1.3],
    ];
    const hills = new THREE.InstancedMesh(hillGeo, hillMat, hillCoords.length);
    hillCoords.forEach(([hx, hz, hs], i) => {
      _dummy.position.set(hx, 22 * hs, hz);
      _dummy.rotation.set(0, i * 0.8, 0);
      _dummy.scale.set(hs * 1.4, hs, hs * 1.3);
      _dummy.updateMatrix();
      hills.setMatrixAt(i, _dummy.matrix);
    });
    hills.instanceMatrix.needsUpdate = true;
    hills.computeBoundingSphere();
    this.scene.add(hills);

    // 13. Interactive Location Rings (Food, Garages, Properties, Heist)
    for (const loc of CITY_LOCATIONS) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(loc.radius - 0.55, loc.radius, 32),
        new THREE.MeshBasicMaterial({
          color: loc.color,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.85,
        }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(loc.x, 0.08, loc.z);
      this.scene.add(ring);
      this.locationBeacons.push({ id: loc.id, ring, x: loc.x, z: loc.z });
    }

    // Station boarding rings on ground
    for (const st of TRANSIT_STATIONS) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(4.4, 5.1, 28),
        new THREE.MeshBasicMaterial({
          color: st.line === 'metro' ? 0x06b6d4 : 0xf59e0b,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.8,
        }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(st.x, 0.09, st.z);
      this.scene.add(ring);
      this.locationBeacons.push({ id: st.id, ring, x: st.x, z: st.z });
    }

    // 14. Active Mission Waypoint Beacon
    this.missionBeacon = new THREE.Group();
    this.missionBeacon.visible = false;
    this.missionRingMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    });
    const mRing = new THREE.Mesh(new THREE.RingGeometry(3.2, 4.0, 32), this.missionRingMat);
    mRing.rotation.x = -Math.PI / 2;
    mRing.position.y = 0.1;
    const mBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 1.2, 30, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.25,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    mBeam.position.y = 15;
    this.missionBeacon.add(mRing, mBeam);
    this.scene.add(this.missionBeacon);
  }

  private buildTransitInfrastructure() {
    // Elevated Metro Viaduct Deck + Support Pillars
    const viaductMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.8 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.25 });
    const metroHalf = METRO_LOOP_HALF;
    const metroSpan = metroHalf * 2 + 4;

    const metroEdges: [number, number, number, number][] = [
      [0, -metroHalf, metroSpan, 4.2],
      [0, metroHalf, metroSpan, 4.2],
      [-metroHalf, 0, 4.2, metroSpan],
      [metroHalf, 0, 4.2, metroSpan],
    ];
    for (const [x, z, w, d] of metroEdges) {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(w, 0.7, d), viaductMat);
      deck.position.set(x, METRO_ELEVATION - 0.35, z);
      deck.castShadow = true;
      deck.receiveShadow = true;
      this.scene.add(deck);
    }

    // Elevated Viaduct Pillars (InstancedMesh)
    const pillarPositions: [number, number][] = [];
    for (let k = -metroHalf; k <= metroHalf; k += 35) {
      pillarPositions.push([k, -metroHalf], [k, metroHalf]);
      if (Math.abs(k) < metroHalf) {
        pillarPositions.push([-metroHalf, k], [metroHalf, k]);
      }
    }
    const pillarGeo = new THREE.CylinderGeometry(0.65, 0.8, METRO_ELEVATION - 0.5, 8);
    pillarGeo.translate(0, (METRO_ELEVATION - 0.5) * 0.5, 0);
    const pillarInst = new THREE.InstancedMesh(pillarGeo, viaductMat, pillarPositions.length);
    pillarPositions.forEach(([px, pz], idx) => {
      _dummy.position.set(px, 0, pz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      pillarInst.setMatrixAt(idx, _dummy.matrix);
    });
    pillarInst.instanceMatrix.needsUpdate = true;
    pillarInst.computeBoundingSphere();
    this.scene.add(pillarInst);

    // Surface Commuter Train Ballast & Steel Track Loop
    const trainHalf = TRAIN_LOOP_HALF;
    const trainSpan = trainHalf * 2 + 5;
    const ballastMat = new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.92 });
    const trainEdges: [number, number, number, number][] = [
      [0, -trainHalf, trainSpan, 5.2],
      [0, trainHalf, trainSpan, 5.2],
      [-trainHalf, 0, 5.2, trainSpan],
      [trainHalf, 0, 5.2, trainSpan],
    ];
    for (const [x, z, w, d] of trainEdges) {
      const bed = new THREE.Mesh(new THREE.BoxGeometry(w, 0.22, d), ballastMat);
      bed.position.set(x, 0.11, z);
      bed.receiveShadow = true;
      this.scene.add(bed);

      const railStrip = new THREE.Mesh(
        new THREE.BoxGeometry(w > d ? w : 2.1, 0.08, d > w ? d : 2.1),
        railMat,
      );
      railStrip.position.set(x, 0.24, z);
      this.scene.add(railStrip);
    }

    // Station Structures
    for (const st of TRANSIT_STATIONS) {
      this.scene.add(createTransitStationStructure(st));
    }

    // Moving 3D Metro & Express Trains
    this.metroMesh = createTransitTrainModel('metro');
    this.trainMesh = createTransitTrainModel('train');
    this.scene.add(this.metroMesh, this.trainMesh);
  }

  private spawnInitialActors() {
    this.playerRig = createCharacterModel(0x0ea5e9, 0x1e293b, 0xe0ac69, this.contactShadowTex, true);
    this.playerRig.group.position.set(this.playerX, 0, this.playerZ);
    this.scene.add(this.playerRig.group);

    // Starter Hero Vehicles
    this.spawnVehicle('sports', 0xd92b2b, -20, 4.2, Math.PI * 0.5, false, false);
    this.spawnVehicle('muscle', 0xf59e0b, -40, 28, 0, false, false);
    this.spawnVehicle('suv', 0xe2e8f0, 32, -26, Math.PI, false, false);
    this.spawnVehicle('taxi', 0xfacc15, -5, -62, Math.PI * 0.5, false, false);
    this.spawnVehicle('van', 0x1d4ed8, 95, 132, -Math.PI * 0.5, false, false);
    this.spawnVehicle('sports', 0x7c3aed, 210, 240, -Math.PI * 0.5, false, false);

    // 22 Smart AI Traffic Cars distributed across the giant 9x9 grid
    const trafficTypes: VehicleType[] = ['sports', 'muscle', 'suv', 'taxi', 'van'];
    for (let i = 0; i < 22; i++) {
      const axis: 'x' | 'z' = i % 2 === 0 ? 'x' : 'z';
      const dir: 1 | -1 = i % 4 < 2 ? 1 : -1;
      const roadCoord = ROAD_COORDS[i % ROAD_COORDS.length];
      const laneOffset = dir === 1 ? 3.2 : -3.2;
      const along = -240 + ((i * 47) % 480);
      const x = axis === 'x' ? along : roadCoord + laneOffset;
      const z = axis === 'z' ? along : roadCoord + laneOffset;
      const yaw = axis === 'x' ? (dir === 1 ? -Math.PI / 2 : Math.PI / 2) : dir === 1 ? Math.PI : 0;

      const v = this.spawnVehicle(
        trafficTypes[i % trafficTypes.length],
        CAR_PALETTE[i % CAR_PALETTE.length],
        x,
        z,
        yaw,
        true,
        false,
      );
      v.aiAxis = axis;
      v.aiDir = dir;
      v.aiRoadCoord = roadCoord;
      v.speed = 11 + (i % 4) * 2.1;
    }

    // 32 Improved Sidewalk Pedestrians
    const shirtPalette = [0xf43f5e, 0x3b82f6, 0x10b981, 0xf59e0b, 0xa855f7, 0xf8fafc];
    const pantsPalette = [0x1e293b, 0x334155, 0x78350f, 0x0f172a];
    const skinPalette = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524];

    for (let i = 0; i < 32; i++) {
      const road = ROAD_COORDS[i % ROAD_COORDS.length];
      const side = i % 2 === 0 ? 8.6 : -8.6;
      const px = i % 4 < 2 ? road + side : -240 + ((i * 53) % 480);
      const pz = i % 4 < 2 ? -240 + ((i * 61) % 480) : road + side;

      const rig = createCharacterModel(
        shirtPalette[i % shirtPalette.length],
        pantsPalette[i % pantsPalette.length],
        skinPalette[i % skinPalette.length],
        this.contactShadowTex,
      );
      rig.group.position.set(px, 0, pz);
      this.scene.add(rig.group);

      this.pedestrians.push({
        rig,
        x: px,
        z: pz,
        yaw: ((i % 4) * Math.PI) / 2,
        speed: 2.1 + (i % 3) * 0.45,
        walkPhase: i * 0.9,
        panicTimer: 0,
        pauseTimer: 0,
        socialTimer: i % 5 === 0 ? 3.5 : 0,
      });
    }
  }

  private spawnVehicle(
    type: VehicleType,
    colorHex: number,
    x: number,
    z: number,
    yaw: number,
    isAI: boolean,
    isPolice: boolean,
  ): VehicleEntity {
    const rig = createVehicleModel(type, colorHex, this.contactShadowTex);
    rig.group.position.set(x, groundHeightAt(x, z), z);
    rig.group.rotation.y = yaw;
    this.scene.add(rig.group);

    const entity: VehicleEntity = {
      id: `${type}_${Math.random().toString(36).slice(2, 8)}`,
      type,
      colorHex,
      rig,
      x,
      y: groundHeightAt(x, z),
      z,
      vy: 0,
      yaw,
      speed: 0,
      steerAngle: 0,
      isAI,
      isPolice,
      aiAxis: 'x',
      aiDir: 1,
      aiRoadCoord: 0,
      aiTurnCooldown: 0,
      aiPanicTimer: 0,
      sirenOn: isPolice,
      hp: 100,
      airTime: 0,
    };
    this.vehicles.push(entity);
    return entity;
  }

  // --- Online Multiplayer Methods ---
  public connectOnlineServer(callsign: string) {
    this.playerName = callsign.trim() || 'Citizen';
    this.saveProgress();
    this.multiplayer.connect(this.playerName, {
      x: this.playerX,
      y: this.playerY,
      z: this.playerZ,
      yaw: this.activeVehicle ? this.activeVehicle.yaw : this.playerYaw,
      speed: this.activeVehicle ? this.activeVehicle.speed : 0,
      inVehicle: !!this.activeVehicle,
      vehicleType: this.activeVehicle ? this.activeVehicle.type : 'sports',
      vehicleColor: this.activeVehicle ? this.activeVehicle.colorHex : 0xd92b2b,
      district: getDistrictName(this.playerX, this.playerZ),
      wantedStars: this.wantedStars,
    });
    this.showToast(`Joining Los Vista Online as ${this.playerName}...`);
    this.emitHud();
  }

  public disconnectOnlineServer() {
    this.multiplayer.disconnect();
    for (const [id] of this.remoteActors) {
      this.removeRemoteActor(id);
    }
    this.chatMessages = [];
    this.onChatUpdate([]);
    this.showToast('Switched to Solo Offline mode');
    this.emitHud();
  }

  public sendServerChat(text: string) {
    this.multiplayer.sendChat(text);
  }

  private upsertRemoteActor(p: RemotePlayerState) {
    let actor = this.remoteActors.get(p.id);
    if (!actor) {
      const charRig = createCharacterModel(p.shirtColor || 0x38bdf8, 0x0f172a, 0xe0ac69, this.contactShadowTex, true);
      charRig.group.position.set(p.x, p.y, p.z);
      this.scene.add(charRig.group);

      const nameSprite = createNameTagSprite(p.name);
      nameSprite.position.set(p.x, p.y + 2.5, p.z);
      this.scene.add(nameSprite);

      actor = {
        state: p,
        charRig,
        vehicleRig: null,
        vehicleType: null,
        nameSprite,
        renderX: p.x,
        renderY: p.y,
        renderZ: p.z,
        renderYaw: p.yaw,
      };
      this.remoteActors.set(p.id, actor);
    } else {
      actor.state = p;
    }

    // Sync remote vehicle mesh if player entered/switched car
    if (p.inVehicle && (!actor.vehicleRig || actor.vehicleType !== p.vehicleType)) {
      if (actor.vehicleRig) {
        this.scene.remove(actor.vehicleRig.group);
      }
      const vType: VehicleType = VEHICLE_SPECS[p.vehicleType] ? p.vehicleType : 'sports';
      actor.vehicleRig = createVehicleModel(vType, p.vehicleColor || 0x38bdf8, this.contactShadowTex);
      this.scene.add(actor.vehicleRig.group);
      actor.vehicleType = vType;
    } else if (!p.inVehicle && actor.vehicleRig) {
      this.scene.remove(actor.vehicleRig.group);
      actor.vehicleRig = null;
      actor.vehicleType = null;
    }
  }

  private removeRemoteActor(id: string) {
    const actor = this.remoteActors.get(id);
    if (!actor) return;
    this.scene.remove(actor.charRig.group);
    this.scene.remove(actor.nameSprite);
    if (actor.vehicleRig) this.scene.remove(actor.vehicleRig.group);
    this.remoteActors.delete(id);
  }

  private updateRemoteActors(dt: number) {
    for (const actor of this.remoteActors.values()) {
      const s = actor.state;
      const alpha = 1 - Math.exp(-12 * dt);
      actor.renderX = THREE.MathUtils.lerp(actor.renderX, s.x, alpha);
      actor.renderY = THREE.MathUtils.lerp(actor.renderY, s.y, alpha);
      actor.renderZ = THREE.MathUtils.lerp(actor.renderZ, s.z, alpha);

      let diff = s.yaw - actor.renderYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      actor.renderYaw += diff * alpha;

      if (s.inVehicle && actor.vehicleRig) {
        actor.charRig.group.visible = false;
        actor.vehicleRig.group.visible = true;
        actor.vehicleRig.group.position.set(actor.renderX, actor.renderY, actor.renderZ);
        actor.vehicleRig.group.rotation.y = actor.renderYaw;
        for (const w of actor.vehicleRig.wheelSpinners) {
          w.rotation.x -= (s.speed / 0.38) * dt;
        }
        actor.nameSprite.position.set(actor.renderX, actor.renderY + 2.6, actor.renderZ);
      } else {
        if (actor.vehicleRig) actor.vehicleRig.group.visible = false;
        actor.charRig.group.visible = true;
        actor.charRig.group.position.set(actor.renderX, actor.renderY, actor.renderZ);
        actor.charRig.group.rotation.y = actor.renderYaw + Math.PI;
        actor.nameSprite.position.set(actor.renderX, actor.renderY + 2.35, actor.renderZ);
      }
    }
  }

  // --- Food & Transit Actions ---
  public buyFoodItem(itemId: string) {
    const item = FOOD_MENU.find((f) => f.id === itemId);
    if (!item) return;
    if (this.cash < item.price) {
      this.showToast(`Need $${item.price} for ${item.name}`);
      return;
    }
    this.cash -= item.price;
    this.health = Math.min(100, this.health + item.healthGain);
    this.hunger = Math.min(100, this.hunger + item.hungerGain);
    this.stamina = Math.min(100, this.stamina + item.staminaGain);
    this.audio.playCash();
    this.showToast(`Enjoyed ${item.name}! (+Health & Energy)`);
    this.saveProgress();
    this.emitHud();
  }

  public fastTravelTransit(stationId: string) {
    const st = TRANSIT_STATIONS.find((s) => s.id === stationId);
    if (!st) return;
    if (this.cash < 10) {
      this.showToast('Transit ticket costs $10');
      return;
    }
    this.cash -= 10;
    this.activeVehicle = null;
    this.ridingTransit = null;
    this.playerRig.group.visible = true;
    this.playerX = st.x + 6;
    this.playerZ = st.z + 6;
    this.playerY = groundHeightAt(this.playerX, this.playerZ);
    this.audio.playDoor();
    this.showToast(`Arrived at ${st.name} (-$10)`);
    this.saveProgress();
    this.emitHud();
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
  }

  private handleResize = () => {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private handleWindowBlur = () => {
    this.heldKeys.clear();
    this.isPointerDown = false;
  };

  private handlePointerDown = (e: PointerEvent) => {
    this.audio.unlock();
    if (this.phase !== 'playing') return;
    this.isPointerDown = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (!this.isPointerDown || this.phase !== 'playing') return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.camOrbitYaw -= dx * 0.0055;
    this.camOrbitPitch = THREE.MathUtils.clamp(this.camOrbitPitch + dy * 0.004, 0.08, 0.95);
  };

  private handlePointerUp = () => {
    this.isPointerDown = false;
  };

  public setInputBlocked(blocked: boolean) {
    this.inputBlocked = blocked;
    if (blocked) this.heldKeys.clear();
  }

  private handleKeyDown = (e: KeyboardEvent) => {
    if (this.inputBlocked) return;
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
    ) {
      return;
    }

    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) {
      e.preventDefault();
    }
    this.audio.unlock();
    const firstPress = !this.heldKeys.has(e.code);
    this.heldKeys.add(e.code);

    if (this.phase === 'title') {
      if (firstPress && (e.code === 'Enter' || e.code === 'Space')) {
        this.startGame(false);
      }
      return;
    }

    if (!firstPress) return;

    if (e.code === 'Escape') {
      if (this.phase === 'playing') this.setPhase('paused');
      else if (this.phase === 'paused') this.setPhase('playing');
      return;
    }

    if (this.phase !== 'playing') return;

    if (e.code === 'KeyF') {
      this.toggleVehicleOrTransit();
    } else if (e.code === 'KeyE') {
      this.triggerInteract();
    } else if (e.code === 'KeyC') {
      this.cycleCameraMode();
    } else if (e.code === 'KeyR') {
      this.cycleRadioStation();
    } else if (e.code === 'KeyQ' && this.activeVehicle?.type === 'police') {
      this.activeVehicle.sirenOn = !this.activeVehicle.sirenOn;
      this.emitHud();
    } else if (e.code === 'KeyG' && this.activeVehicle) {
      this.audio.playHorn();
      // Nearby pedestrians scatter on horn!
      for (const ped of this.pedestrians) {
        if (Math.hypot(ped.x - this.playerX, ped.z - this.playerZ) < 16) {
          ped.panicTimer = 3.0;
          ped.yaw = Math.atan2(ped.x - this.playerX, ped.z - this.playerZ);
        }
      }
    } else if (e.code === 'Space' && !this.activeVehicle && !this.ridingTransit) {
      this.jumpBufferTimer = 0.14;
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.heldKeys.delete(e.code);
  };

  public startGame(online: boolean, callsign?: string) {
    this.audio.unlock();
    if (online) {
      this.connectOnlineServer(callsign || this.playerName);
    } else if (this.onlineStatus !== 'offline') {
      this.disconnectOnlineServer();
    }
    this.setPhase('playing');
    this.showToast(
      online
        ? `Connected to Los Vista Online Server`
        : `Welcome to Los Vista · Press Tab for Phone`,
    );
  }

  public setPhase(phase: GamePhase) {
    this.phase = phase;
    if (phase !== 'playing') {
      this.heldKeys.clear();
      this.audio.updateContinuous(false, 0, 1, false, false, 0);
    }
    this.onPhaseChange(phase);
    this.emitHud();
  }

  public respawnFromHospital() {
    this.health = 100;
    this.stamina = 100;
    this.hunger = 85;
    this.wantedStars = 0;
    this.wantedCooldown = 0;
    this.cash = Math.max(0, this.cash - 100);
    this.activeVehicle = null;
    this.ridingTransit = null;
    this.playerRig.group.visible = true;
    this.playerX = -26;
    this.playerZ = 6;
    this.playerY = 0;
    this.activeMission = null;
    this.missionBeacon.visible = false;
    this.setPhase('playing');
    this.showToast('Hospital treatment complete (-$100)');
    this.emitHud();
  }

  public cycleCameraMode() {
    const order: CameraMode[] = ['chase', 'hood', 'topdown'];
    this.cameraMode = order[(order.indexOf(this.cameraMode) + 1) % order.length];
    this.camOrbitYaw = 0;
    this.emitHud();
  }

  public cycleRadioStation() {
    const order: RadioStationId[] = ['synth', 'funk', 'lofi', 'off'];
    this.setRadioStation(order[(order.indexOf(this.radioStation) + 1) % order.length]);
  }

  public setRadioStation(station: RadioStationId) {
    this.radioStation = station;
    this.audio.setRadioStation(station);
    const labels: Record<RadioStationId, string> = {
      synth: 'Coast 101 Synthwave',
      funk: 'Sunset 94.5 Funk',
      lofi: 'Midnight Drive Lo-Fi',
      off: 'Radio Off',
    };
    this.showToast(`FM: ${labels[station]}`);
    this.emitHud();
  }

  public toggleMute() {
    this.muted = !this.muted;
    this.audio.setMuted(this.muted);
    this.emitHud();
  }

  public setTimeOfDay(tod: TimeOfDay) {
    this.timeOfDay = tod;
    this.saveProgress();
    this.emitHud();
  }

  public spawnFavoriteVehicle(type: VehicleType) {
    const px = this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const pz = this.activeVehicle ? this.activeVehicle.z : this.playerZ;
    const angle = this.activeVehicle ? this.activeVehicle.yaw : this.playerYaw;
    const spawnX = THREE.MathUtils.clamp(px + Math.cos(angle) * 5, -285, 285);
    const spawnZ = THREE.MathUtils.clamp(pz + Math.sin(angle) * 5, -285, 285);
    const color = CAR_PALETTE[Math.floor(Math.random() * CAR_PALETTE.length)];
    const v = this.spawnVehicle(type, color, spawnX, spawnZ, angle, false, type === 'police');
    this.audio.playDoor();
    this.showToast(`Delivered ${VEHICLE_SPECS[type].label} nearby`);
    if (this.vehicles.length > 34) {
      const idx = this.vehicles.findIndex((item) => item !== this.activeVehicle && item !== v && !item.isPolice);
      if (idx >= 0) {
        const old = this.vehicles[idx];
        this.scene.remove(old.rig.group);
        this.vehicles.splice(idx, 1);
      }
    }
  }

  public clearWantedCheat() {
    this.wantedStars = 0;
    this.wantedCooldown = 0;
    this.showToast('Police heat cleared');
    this.emitHud();
  }

  public startMission(type: MissionType) {
    if (this.activeMission) {
      this.showToast('Finish or cancel current job first');
      return;
    }

    if (type === 'taxi') {
      const tx = ROAD_COORDS[Math.floor(Math.random() * ROAD_COORDS.length)];
      const tz = ROAD_COORDS[Math.floor(Math.random() * ROAD_COORDS.length)];
      this.activeMission = {
        type: 'taxi',
        title: 'Downtown Cab Fare',
        objective: 'Pick up passenger at the yellow beacon',
        targetX: tx,
        targetZ: tz,
        checkpointIndex: 0,
        totalCheckpoints: 2,
        timeLeft: 75,
        reward: 350,
        stage: 'pickup',
      };
    } else if (type === 'delivery') {
      this.activeMission = {
        type: 'delivery',
        title: 'LSIA Air Freight Run',
        objective: 'Deliver cargo to LSIA Airport Terminal (210, 210)',
        targetX: 210,
        targetZ: 210,
        checkpointIndex: 0,
        totalCheckpoints: 1,
        timeLeft: 85,
        reward: 550,
        stage: 'dropoff',
      };
    } else if (type === 'race') {
      this.activeMission = {
        type: 'race',
        title: 'Grand Metropolis Circuit',
        objective: 'Hit Checkpoint 1/4 (Vinewood Blvd)',
        targetX: -140,
        targetZ: -210,
        checkpointIndex: 0,
        totalCheckpoints: 4,
        timeLeft: 120,
        reward: 950,
        stage: 'checkpoint',
      };
    } else if (type === 'heist') {
      this.activeMission = {
        type: 'heist',
        title: 'Pacific Bank Heist',
        objective: 'Reach Pacific Standard Vault (-18, -18)',
        targetX: -18,
        targetZ: -18,
        checkpointIndex: 0,
        totalCheckpoints: 2,
        timeLeft: 130,
        reward: 2500,
        stage: 'pickup',
      };
    }

    if (this.activeMission) {
      this.missionBeacon.position.set(this.activeMission.targetX, 0, this.activeMission.targetZ);
      this.missionBeacon.visible = true;
      this.showToast(`Job Started: ${this.activeMission.title}`);
      this.emitHud();
    }
  }

  public cancelMission() {
    this.activeMission = null;
    this.missionBeacon.visible = false;
    this.showToast('Job cancelled');
    this.emitHud();
  }

  private toggleVehicleOrTransit() {
    // Exit Transit Train if riding
    if (this.ridingTransit) {
      const pose = this.ridingTransit === 'metro' ? this.metroPose : this.trainPose;
      this.playerX = pose.x + 6;
      this.playerZ = pose.z + 6;
      this.playerY = groundHeightAt(this.playerX, this.playerZ);
      this.playerRig.group.visible = true;
      this.ridingTransit = null;
      this.audio.playDoor();
      this.showToast('Exited transit train');
      this.emitHud();
      return;
    }

    if (this.activeVehicle) {
      const v = this.activeVehicle;
      const sideX = v.x - Math.cos(v.yaw) * 2.2;
      const sideZ = v.z + Math.sin(v.yaw) * 2.2;
      this.playerX = sideX;
      this.playerZ = sideZ;
      this.playerY = groundHeightAt(sideX, sideZ);
      this.playerYaw = v.yaw;
      this.playerRig.group.visible = true;
      this.playerRig.group.position.set(this.playerX, this.playerY, this.playerZ);
      this.activeVehicle = null;
      this.audio.playDoor();
      this.emitHud();
      return;
    }

    // Check if near Metro or Express Train (or stopped at station!)
    const nearMetroDist = Math.hypot(this.metroPose.x - this.playerX, this.metroPose.z - this.playerZ);
    if (nearMetroDist < 12) {
      this.ridingTransit = 'metro';
      this.playerRig.group.visible = false;
      this.audio.playDoor();
      this.showToast('Boarded Elevated Metro Skytrain · Press F to exit');
      this.emitHud();
      return;
    }
    const nearTrainDist = Math.hypot(this.trainPose.x - this.playerX, this.trainPose.z - this.playerZ);
    if (nearTrainDist < 13) {
      this.ridingTransit = 'train';
      this.playerRig.group.visible = false;
      this.audio.playDoor();
      this.showToast('Boarded Express Commuter Train · Press F to exit');
      this.emitHud();
      return;
    }

    // Otherwise check nearest car
    let closest: VehicleEntity | null = null;
    let bestDist = 4.8;
    for (const v of this.vehicles) {
      const d = Math.hypot(v.x - this.playerX, v.z - this.playerZ);
      if (d < bestDist) {
        bestDist = d;
        closest = v;
      }
    }

    if (closest) {
      if (closest.isAI && !closest.isPolice) {
        closest.isAI = false;
        this.addWantedHeat(1);
        this.showToast(`Hijacked ${VEHICLE_SPECS[closest.type].label}!`);
      } else if (closest.isPolice) {
        closest.isAI = false;
        closest.isPolice = false;
        this.addWantedHeat(2);
        this.showToast('Stole LSPD Interceptor!');
      }
      this.activeVehicle = closest;
      this.playerRig.group.visible = false;
      this.camOrbitYaw = 0;
      this.audio.playDoor();
      this.emitHud();
    }
  }

  private getNearbyLocation(): CityLocation | null {
    const px = this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const pz = this.activeVehicle ? this.activeVehicle.z : this.playerZ;
    for (const loc of CITY_LOCATIONS) {
      if (Math.hypot(px - loc.x, pz - loc.z) <= loc.radius + 1.5) {
        return loc;
      }
    }
    return null;
  }

  private getNearbyStation(): TransitStation | null {
    const px = this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const pz = this.activeVehicle ? this.activeVehicle.z : this.playerZ;
    for (const st of TRANSIT_STATIONS) {
      if (Math.hypot(px - st.x, pz - st.z) <= 8) {
        return st;
      }
    }
    return null;
  }

  private triggerInteract() {
    const station = this.getNearbyStation();
    if (station && !this.ridingTransit) {
      // Board train if stopped at this station, or wait/notify!
      const pose = station.line === 'metro' ? this.metroPose : this.trainPose;
      if (Math.hypot(pose.x - station.x, pose.z - station.z) < 16) {
        this.activeVehicle = null;
        this.ridingTransit = station.line;
        this.playerRig.group.visible = false;
        this.audio.playDoor();
        this.showToast(`Boarded ${station.line === 'metro' ? 'Metro Skytrain' : 'Express Train'} at ${station.name}`);
        this.emitHud();
        return;
      }
      this.showToast(`Next ${station.line === 'metro' ? 'Metro' : 'Train'} approaching ${station.name} (or open Phone > Transit)`);
      return;
    }

    const loc = this.getNearbyLocation();
    if (!loc) return;

    if (loc.category === 'food') {
      this.onOpenFoodMenu(loc);
      return;
    }

    if (loc.category === 'garage') {
      if (!this.activeVehicle) {
        this.showToast('Drive a vehicle into the bay to respray');
        return;
      }
      const price = loc.price ?? 150;
      if (this.cash < price) {
        this.showToast('Need $150 for Respray');
        return;
      }
      this.cash -= price;
      this.activeVehicle.hp = 100;
      const newColor = CAR_PALETTE[Math.floor(Math.random() * CAR_PALETTE.length)];
      this.activeVehicle.colorHex = newColor;
      this.activeVehicle.rig.paintMat.color.setHex(newColor);
      this.wantedStars = 0;
      this.wantedCooldown = 0;
      this.audio.playCash();
      this.showToast('Vehicle Repaired, Resprayed & Wanted Cleared!');
      this.saveProgress();
      this.emitHud();
      return;
    }

    if (loc.category === 'property') {
      if (this.ownedProperties.includes(loc.id)) {
        this.showToast(`You already own ${loc.name}`);
        return;
      }
      const price = loc.price ?? 1500;
      if (this.cash < price) {
        this.showToast(`Need $${price.toLocaleString()} to buy ${loc.name}`);
        return;
      }
      this.cash -= price;
      this.ownedProperties.push(loc.id);
      this.audio.playMissionComplete();
      this.showToast(`Purchased ${loc.name}! (+$${loc.incomePerMin}/min)`);
      this.saveProgress();
      this.emitHud();
      return;
    }

    if (loc.category === 'heist') {
      this.startHeistAtVault();
    }
  }

  private startHeistAtVault() {
    this.addWantedHeat(3);
    if (this.onlineStatus === 'online') {
      this.multiplayer.sendWorldEvent('triggered a Pacific Bank Vault Heist!');
    }
    this.activeMission = {
      type: 'heist',
      title: 'Pacific Bank Escape',
      objective: 'Escape to LSIA Airport Hangar (245, 228) or Respray!',
      targetX: 245,
      targetZ: 228,
      checkpointIndex: 1,
      totalCheckpoints: 2,
      timeLeft: 110,
      reward: 2500,
      stage: 'escape',
    };
    this.missionBeacon.position.set(245, 0, 228);
    this.missionBeacon.visible = true;
    this.showToast('VAULT BREACHED! Escape with the cash!');
    this.emitHud();
  }

  private addWantedHeat(starsToAdd: number) {
    if (this.crimeCooldown > 0 && starsToAdd === 1) return;
    const prev = this.wantedStars;
    this.wantedStars = Math.min(5, Math.max(this.wantedStars, this.wantedStars + starsToAdd));
    this.wantedCooldown = 12 + this.wantedStars * 2.5;
    this.crimeCooldown = 2.0;
    if (this.wantedStars > prev) {
      this.audio.playWantedAlert();
      this.ensurePoliceCount();
    }
  }

  private ensurePoliceCount() {
    const targetCops = Math.min(5, this.wantedStars);
    const activeCops = this.vehicles.filter((v) => v.isPolice && v.isAI).length;
    for (let i = activeCops; i < targetCops; i++) {
      const road = ROAD_COORDS[Math.floor(Math.random() * ROAD_COORDS.length)];
      const px = this.activeVehicle ? this.activeVehicle.x : this.playerX;
      const pz = this.activeVehicle ? this.activeVehicle.z : this.playerZ;
      const sx = Math.abs(road - px) > 40 ? road : px + (i % 2 === 0 ? 68 : -68);
      const sz = Math.abs(road - pz) > 40 ? road : pz + (i % 2 === 0 ? -68 : 68);
      const clampedX = THREE.MathUtils.clamp(sx, -280, 280);
      const clampedZ = THREE.MathUtils.clamp(sz, -280, 280);
      this.spawnVehicle('police', 0x0f172a, clampedX, clampedZ, 0, true, true);
    }
  }

  private showToast(msg: string) {
    this.toastMessage = msg;
    this.toastTimer = 3.2;
  }

  private showStunt(msg: string) {
    this.stuntMessage = msg;
    this.stuntMsgTimer = 2.6;
  }

  private spawnParticleBurst(x: number, y: number, z: number, colorHex: number, count: number, spread = 3) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length > 70) break;
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.28, 0.28),
        new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.85 }),
      );
      mesh.position.set(x, y, z);
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: (Math.random() - 0.5) * spread,
        vy: 1.5 + Math.random() * 2.8,
        vz: (Math.random() - 0.5) * spread,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.3,
      });
    }
  }

  private resolveBuildingCollision(x: number, z: number, radius: number): { x: number; z: number; hit: boolean } {
    let rx = x;
    let rz = z;
    let hit = false;

    for (const c of this.colliders) {
      if (Math.abs(rx - (c.minX + c.maxX) * 0.5) > 25 || Math.abs(rz - (c.minZ + c.maxZ) * 0.5) > 25) {
        continue;
      }
      const closestX = THREE.MathUtils.clamp(rx, c.minX, c.maxX);
      const closestZ = THREE.MathUtils.clamp(rz, c.minZ, c.maxZ);
      const dx = rx - closestX;
      const dz = rz - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        hit = true;
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = radius - dist;
          rx += (dx / dist) * push;
          rz += (dz / dist) * push;
        } else {
          const dl = Math.abs(rx - c.minX);
          const dr = Math.abs(c.maxX - rx);
          const dt = Math.abs(rz - c.minZ);
          const db = Math.abs(c.maxZ - rz);
          const m = Math.min(dl, dr, dt, db);
          if (m === dl) rx = c.minX - radius;
          else if (m === dr) rx = c.maxX + radius;
          else if (m === dt) rz = c.minZ - radius;
          else rz = c.maxZ + radius;
        }
      }
    }

    if (rx < OCEAN_WEST_EDGE + 4 && !(rz >= -9 && rz <= 9 && rx >= -372)) {
      rx = OCEAN_WEST_EDGE + 4;
      hit = true;
    }
    if (rx > WORLD_HALF_SIZE - 45) {
      rx = WORLD_HALF_SIZE - 45;
      hit = true;
    }
    if (rz < -WORLD_HALF_SIZE + 45) {
      rz = -WORLD_HALF_SIZE + 45;
      hit = true;
    }
    if (rz > WORLD_HALF_SIZE - 45) {
      rz = WORLD_HALF_SIZE - 45;
      hit = true;
    }

    return { x: rx, z: rz, hit };
  }

  private scheduleNextTick() {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(() => {
            if (!this.disposed) this.tick();
          }, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private tick() {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(rawDt, 0.05);

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      if (!this.contextLost) {
        this.renderer.render(this.scene, this.camera);
      }
      this.scheduleNextTick();
      return;
    }

    this.elapsed += dt;
    this.updateAtmosphere(dt);
    this.updateTransitTrains();

    if (this.phase === 'title') {
      this.updateTitleCamera();
    } else if (this.phase === 'playing') {
      this.updateSimulation(dt);
    }

    if (!this.contextLost) {
      this.renderer.render(this.scene, this.camera);
    }
    this.drawMinimap();
    this.scheduleNextTick();
  }

  private updateTransitTrains() {
    const syncTime = this.elapsed + this.serverClockOffset;
    this.metroPose = getTransitPose('metro', syncTime);
    this.trainPose = getTransitPose('train', syncTime);

    this.metroMesh.position.set(this.metroPose.x, this.metroPose.y, this.metroPose.z);
    this.metroMesh.rotation.y = this.metroPose.yaw;

    this.trainMesh.position.set(this.trainPose.x, this.trainPose.y, this.trainPose.z);
    this.trainMesh.rotation.y = this.trainPose.yaw;
  }

  private updateAtmosphere(dt: number) {
    const preset = TIME_PRESETS[this.timeOfDay];
    _skyTarget.setHex(preset.sky);
    _sunColorTarget.setHex(preset.sunColor);

    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.lerp(_skyTarget, 1 - Math.exp(-3 * dt));
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.lerp(_skyTarget, 1 - Math.exp(-3 * dt));
    }
    this.sunLight.color.lerp(_sunColorTarget, 1 - Math.exp(-3 * dt));
    this.sunLight.intensity = THREE.MathUtils.damp(this.sunLight.intensity, preset.sunIntensity, 3, dt);
    this.hemiLight.intensity = THREE.MathUtils.damp(this.hemiLight.intensity, preset.hemiIntensity, 3, dt);

    const focusX = this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const focusZ = this.activeVehicle ? this.activeVehicle.z : this.playerZ;
    this.sunLight.target.position.set(focusX, 0, focusZ);
    this.sunLight.position.set(
      focusX + preset.sunPos[0] * 0.7,
      preset.sunPos[1],
      focusZ + preset.sunPos[2] * 0.7,
    );

    this.oceanMesh.position.y = -0.85 + Math.sin(this.elapsed * 1.4) * 0.08;

    for (const b of this.locationBeacons) {
      const s = 1 + Math.sin(this.elapsed * 2.4) * 0.04;
      b.ring.scale.set(s, s, 1);
    }
    if (this.missionBeacon.visible) {
      this.missionBeacon.rotation.y += dt * 1.5;
    }
  }

  private updateTitleCamera() {
    const angle = this.elapsed * 0.1;
    const radius = 140;
    this.camera.position.set(Math.cos(angle) * radius, 54 + Math.sin(angle * 0.7) * 8, Math.sin(angle) * radius);
    this.camera.lookAt(0, 14, 0);
  }

  private updateSimulation(dt: number) {
    if (this.crimeCooldown > 0) this.crimeCooldown -= dt;
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastMessage = null;
    }
    if (this.stuntMsgTimer > 0) {
      this.stuntMsgTimer -= dt;
      if (this.stuntMsgTimer <= 0) this.stuntMessage = null;
    }

    this.hunger = Math.max(0, this.hunger - dt * 0.22);
    if (this.hunger <= 0) {
      this.health = Math.max(0, this.health - dt * 1.6);
    }

    if (this.ownedProperties.length > 0) {
      this.incomeTimer += dt;
      if (this.incomeTimer >= 30) {
        this.incomeTimer = 0;
        let payout = 0;
        for (const pid of this.ownedProperties) {
          const loc = CITY_LOCATIONS.find((l) => l.id === pid);
          if (loc?.incomePerMin) payout += Math.round(loc.incomePerMin * 0.5);
        }
        if (payout > 0) {
          this.cash += payout;
          this.audio.playCash();
          this.showToast(`Property Payout: +$${payout}`);
          this.saveProgress();
        }
      }
    }

    if (this.ridingTransit) {
      const pose = this.ridingTransit === 'metro' ? this.metroPose : this.trainPose;
      this.playerX = pose.x;
      this.playerY = pose.y + 1.2;
      this.playerZ = pose.z;
      this.playerYaw = pose.yaw;
    } else if (this.activeVehicle) {
      this.updatePlayerVehicle(dt);
    } else {
      this.updatePlayerOnFoot(dt);
    }

    this.updateAIVehicles(dt);
    this.updatePedestrians(dt);
    this.updateRemoteActors(dt);
    this.updateParticles(dt);
    this.updateWantedSystem(dt);
    this.updateMission(dt);
    this.updateCamera(dt);

    // Sync local player state to online server at ~20Hz
    if (this.onlineStatus === 'online') {
      this.netSyncTimer += dt;
      if (this.netSyncTimer >= 0.05) {
        this.netSyncTimer = 0;
        this.multiplayer.sendState({
          x: this.playerX,
          y: this.playerY,
          z: this.playerZ,
          yaw: this.activeVehicle ? this.activeVehicle.yaw : this.playerYaw,
          speed: this.activeVehicle ? this.activeVehicle.speed : 0,
          inVehicle: !!this.activeVehicle,
          vehicleType: this.activeVehicle ? this.activeVehicle.type : 'sports',
          vehicleColor: this.activeVehicle ? this.activeVehicle.colorHex : 0xd92b2b,
          district: getDistrictName(this.playerX, this.playerZ),
          wantedStars: this.wantedStars,
        });
      }
    }

    if (this.health <= 0) {
      this.setPhase('wasted');
      return;
    }

    const nearPoliceSiren = this.vehicles.some((v) => {
      if (!v.sirenOn) return false;
      const px = this.activeVehicle ? this.activeVehicle.x : this.playerX;
      const pz = this.activeVehicle ? this.activeVehicle.z : this.playerZ;
      return Math.hypot(v.x - px, v.z - pz) < 75;
    });
    const isDrifting =
      !!this.activeVehicle &&
      this.heldKeys.has('Space') &&
      Math.abs(this.activeVehicle.speed) > 10 &&
      Math.abs(this.activeVehicle.steerAngle) > 0.1;

    this.audio.updateContinuous(
      !!this.activeVehicle,
      this.activeVehicle ? Math.abs(this.activeVehicle.speed) : 0,
      this.activeVehicle ? VEHICLE_SPECS[this.activeVehicle.type].maxSpeed : 1,
      isDrifting,
      nearPoliceSiren,
      this.elapsed,
    );

    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.08) {
      this.hudSyncTimer = 0;
      this.emitHud();
    }
  }

  private updatePlayerOnFoot(dt: number) {
    let moveX = 0;
    let moveZ = 0;
    if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) moveZ -= 1;
    if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) moveZ += 1;
    if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) moveX -= 1;
    if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) moveX += 1;

    const moving = moveX !== 0 || moveZ !== 0;
    const sprinting = moving && (this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight')) && this.stamina > 4;

    if (sprinting) {
      this.stamina = Math.max(0, this.stamina - dt * 22);
    } else {
      this.stamina = Math.min(100, this.stamina + dt * 15);
    }

    const walkSpeed = sprinting ? 12 : 6.5;
    if (moving) {
      const inputAngle = Math.atan2(moveX, moveZ);
      const targetYaw = this.camOrbitYaw + inputAngle;
      let diff = targetYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * (1 - Math.exp(-12 * dt));

      this.playerX += Math.sin(targetYaw) * walkSpeed * dt;
      this.playerZ += Math.cos(targetYaw) * walkSpeed * dt;

      const resolved = this.resolveBuildingCollision(this.playerX, this.playerZ, 0.55);
      this.playerX = resolved.x;
      this.playerZ = resolved.z;

      this.playerWalkPhase += dt * (sprinting ? 14 : 9);
    } else {
      this.playerWalkPhase = THREE.MathUtils.damp(this.playerWalkPhase, 0, 8, dt);
    }

    const groundY = groundHeightAt(this.playerX, this.playerZ);
    const onGround = this.playerY <= groundY + 0.05;
    if (onGround) {
      this.coyoteTimer = 0.12;
      this.playerY = groundY;
      this.playerVy = 0;
    } else {
      this.coyoteTimer -= dt;
      this.playerVy -= 24 * dt;
    }

    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer -= dt;
      if (this.coyoteTimer > 0) {
        this.playerVy = 8.8;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
      }
    }

    this.playerY += this.playerVy * dt;
    if (this.playerY < groundY) {
      this.playerY = groundY;
      this.playerVy = 0;
    }

    this.playerRig.group.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerRig.group.rotation.y = this.playerYaw + Math.PI;
    const swing = moving ? Math.sin(this.playerWalkPhase) * (sprinting ? 0.85 : 0.55) : 0;
    this.playerRig.leftLeg.rotation.x = swing;
    this.playerRig.rightLeg.rotation.x = -swing;
    this.playerRig.leftArm.rotation.x = -swing * 0.8;
    this.playerRig.rightArm.rotation.x = swing * 0.8;
  }

  private updatePlayerVehicle(dt: number) {
    const v = this.activeVehicle!;
    const spec = VEHICLE_SPECS[v.type];

    const throttle =
      (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp') ? 1 : 0) -
      (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown') ? 1 : 0);
    const steerInput =
      (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft') ? 1 : 0) -
      (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight') ? 1 : 0);
    const handbrake = this.heldKeys.has('Space');

    if (throttle > 0) {
      v.speed += spec.accel * dt;
    } else if (throttle < 0) {
      v.speed -= (v.speed > 0 ? spec.accel * 1.45 : spec.accel * 0.75) * dt;
    } else {
      v.speed *= Math.exp(-1.9 * dt);
    }

    if (handbrake) {
      v.speed *= Math.exp(-3.4 * dt);
    }

    v.speed = THREE.MathUtils.clamp(v.speed, -spec.maxSpeed * 0.42, spec.maxSpeed);

    const targetSteer = steerInput * 0.55;
    v.steerAngle = THREE.MathUtils.damp(v.steerAngle, targetSteer, 11, dt);

    const speedFactor = Math.min(1, Math.abs(v.speed) / 7);
    const reverseSign = v.speed >= -0.1 ? 1 : -1;
    const driftBoost = handbrake ? 1.38 : 1.0;
    v.yaw += v.steerAngle * spec.turnSpeed * speedFactor * reverseSign * driftBoost * dt;

    const fwdX = -Math.sin(v.yaw);
    const fwdZ = -Math.cos(v.yaw);

    v.x += fwdX * v.speed * dt;
    v.z += fwdZ * v.speed * dt;

    const res = this.resolveBuildingCollision(v.x, v.z, 1.85);
    if (res.hit) {
      if (Math.abs(v.speed) > 12) {
        this.cameraShake = Math.min(0.65, Math.abs(v.speed) * 0.015);
        this.hitstopTimer = 0.035;
        this.audio.playCrash(Math.abs(v.speed) / spec.maxSpeed);
        this.spawnParticleBurst(v.x, v.y + 0.8, v.z, 0xfbbf24, 6, 6);
      }
      v.x = res.x;
      v.z = res.z;
      v.speed *= -0.35;
    }

    const gY = groundHeightAt(v.x, v.z);
    if (v.y > gY + 0.15) {
      v.vy -= 22 * dt;
      v.airTime += dt;
    } else {
      if (v.airTime > 0.55) {
        const bonus = Math.round(v.airTime * 160);
        this.cash += bonus;
        this.audio.playCash();
        this.showStunt(`STUNT JUMP +$${bonus}!`);
        this.spawnParticleBurst(v.x, gY + 0.3, v.z, 0xe2e8f0, 8, 5);
      }
      const prevG = groundHeightAt(v.x - fwdX * 0.6, v.z - fwdZ * 0.6);
      if (gY > prevG + 0.04 && v.speed > 14) {
        v.vy = Math.max(v.vy, (gY - prevG) * v.speed * 0.72);
      } else {
        v.vy = 0;
      }
      v.y = gY;
      v.airTime = 0;
    }
    v.y += v.vy * dt;
    if (v.y < gY) {
      v.y = gY;
      v.vy = 0;
    }

    this.playerX = v.x;
    this.playerY = v.y;
    this.playerZ = v.z;

    this.applyVehicleVisuals(v, throttle < 0 || handbrake, dt);

    if (handbrake && Math.abs(v.speed) > 10 && Math.random() < 0.45) {
      this.spawnParticleBurst(v.x - fwdX * 1.8, v.y + 0.25, v.z - fwdZ * 1.8, 0xcbd5e1, 1, 1.8);
    }
  }

  private applyVehicleVisuals(v: VehicleEntity, braking: boolean, dt: number) {
    v.rig.group.position.set(v.x, v.y, v.z);
    v.rig.group.rotation.y = v.yaw;

    const targetRoll = -v.steerAngle * Math.min(1, Math.abs(v.speed) / 28) * 0.085;
    const targetPitch = THREE.MathUtils.clamp(v.vy * 0.02, -0.22, 0.22);
    v.rig.bodyTilt.rotation.z = THREE.MathUtils.damp(v.rig.bodyTilt.rotation.z, targetRoll, 9, dt);
    v.rig.bodyTilt.rotation.x = THREE.MathUtils.damp(v.rig.bodyTilt.rotation.x, targetPitch, 9, dt);

    for (const pivot of v.rig.wheelSteerPivots) {
      pivot.rotation.y = v.steerAngle;
    }
    const spinDelta = (v.speed / 0.38) * dt;
    for (const wheel of v.rig.wheelSpinners) {
      wheel.rotation.x -= spinDelta;
    }

    v.rig.taillightMat.emissiveIntensity = braking ? 1.8 : 0.45;
    v.rig.headlightMat.emissiveIntensity = this.timeOfDay === 'night' || this.timeOfDay === 'sunset' ? 1.8 : 0.7;

    if (v.rig.policeRedMat && v.rig.policeBlueMat) {
      if (v.sirenOn) {
        const phase = Math.floor(this.elapsed * 8) % 2 === 0;
        v.rig.policeRedMat.emissiveIntensity = phase ? 2.6 : 0.15;
        v.rig.policeBlueMat.emissiveIntensity = phase ? 0.15 : 2.6;
      } else {
        v.rig.policeRedMat.emissiveIntensity = 0.2;
        v.rig.policeBlueMat.emissiveIntensity = 0.2;
      }
    }
  }

  private updateAIVehicles(dt: number) {
    const px = this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const pz = this.activeVehicle ? this.activeVehicle.z : this.playerZ;
    // Traffic light phase alternates N-S green vs E-W green every 9 seconds
    const nsGreen = Math.floor(this.elapsed / 9) % 2 === 0;

    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (!v.isAI || v === this.activeVehicle) continue;

      if (v.aiTurnCooldown > 0) v.aiTurnCooldown -= dt;
      if (v.aiPanicTimer > 0) v.aiPanicTimer -= dt;

      if (v.isPolice && this.wantedStars > 0) {
        const dx = px - v.x;
        const dz = pz - v.z;
        const targetYaw = Math.atan2(-dx, -dz);
        let diff = targetYaw - v.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        v.steerAngle = THREE.MathUtils.clamp(diff, -0.55, 0.55);
        v.yaw += diff * (1 - Math.exp(-3.8 * dt));
        const chaseSpeed = 22 + this.wantedStars * 2.8;
        v.speed = THREE.MathUtils.damp(v.speed, chaseSpeed, 2.8, dt);
        v.sirenOn = true;

        const fwdX = -Math.sin(v.yaw);
        const fwdZ = -Math.cos(v.yaw);
        v.x += fwdX * v.speed * dt;
        v.z += fwdZ * v.speed * dt;

        const res = this.resolveBuildingCollision(v.x, v.z, 1.8);
        if (res.hit) {
          v.x = res.x;
          v.z = res.z;
          v.yaw += 0.95;
        }
      } else {
        // Upgraded Intersection-Aware & Headway-Aware Traffic AI
        v.sirenOn = false;
        const fwdX = -Math.sin(v.yaw);
        const fwdZ = -Math.cos(v.yaw);

        // Check headway distance to player or other vehicles directly in front
        let blockedAhead = false;
        const distPlayer = Math.hypot(px - v.x, pz - v.z);
        if (distPlayer < 11) {
          const dotP = (px - v.x) * fwdX + (pz - v.z) * fwdZ;
          if (dotP > 2.5) blockedAhead = true;
        }

        if (!blockedAhead) {
          for (let j = 0; j < this.vehicles.length; j++) {
            if (i === j) continue;
            const other = this.vehicles[j];
            const dx = other.x - v.x;
            const dz = other.z - v.z;
            const dSq = dx * dx + dz * dz;
            if (dSq < 121) {
              const dot = dx * fwdX + dz * fwdZ;
              const side = Math.abs(dx * -fwdZ + dz * fwdX);
              if (dot > 1.5 && side < 2.2) {
                blockedAhead = true;
                break;
              }
            }
          }
        }

        // Check intersection stop line & random turning
        const alongCoord = v.aiAxis === 'x' ? v.x : v.z;
        let atRedLight = false;
        if (v.aiTurnCooldown <= 0 && v.aiPanicTimer <= 0) {
          for (const rc of ROAD_COORDS) {
            const distToCross = (rc - alongCoord) * v.aiDir;
            if (distToCross > 6 && distToCross < 13) {
              const hasGreen = v.aiAxis === 'z' ? nsGreen : !nsGreen;
              if (!hasGreen) {
                atRedLight = true;
                break;
              }
            }
            // Inside intersection center: smoothly pick straight or 90-deg turn
            if (Math.abs(alongCoord - rc) < 1.8) {
              v.aiTurnCooldown = 3.5;
              const roll = Math.random();
              if (roll < 0.36) {
                // Turn onto cross street
                const newAxis: 'x' | 'z' = v.aiAxis === 'x' ? 'z' : 'x';
                const newDir: 1 | -1 = Math.random() > 0.5 ? 1 : -1;
                const laneOffset = newDir === 1 ? 3.2 : -3.2;
                v.aiAxis = newAxis;
                v.aiDir = newDir;
                v.aiRoadCoord = rc;
                if (newAxis === 'x') {
                  v.z = rc + laneOffset;
                  v.yaw = newDir === 1 ? -Math.PI / 2 : Math.PI / 2;
                } else {
                  v.x = rc + laneOffset;
                  v.yaw = newDir === 1 ? Math.PI : 0;
                }
              }
              break;
            }
          }
        }

        const cruiseSpeed = v.aiPanicTimer > 0 ? 22 : 12.5;
        const targetSpd = blockedAhead || atRedLight ? 0 : cruiseSpeed;
        v.speed = THREE.MathUtils.damp(v.speed, targetSpd, 4.5, dt);

        v.x += -Math.sin(v.yaw) * v.speed * dt;
        v.z += -Math.cos(v.yaw) * v.speed * dt;

        // Loop cleanly inside giant city edges
        if (v.x > 290) v.x = -290;
        if (v.x < -290) v.x = 290;
        if (v.z > 290) v.z = -290;
        if (v.z < -290) v.z = 290;
      }

      v.y = groundHeightAt(v.x, v.z);
      this.applyVehicleVisuals(v, v.speed < 2, dt);

      // Collisions with player vehicle or player on foot
      if (this.activeVehicle) {
        const dx = this.activeVehicle.x - v.x;
        const dz = this.activeVehicle.z - v.z;
        const d = Math.hypot(dx, dz);
        if (d < 3.4 && d > 0.001) {
          const push = (3.4 - d) * 0.5;
          const nx = dx / d;
          const nz = dz / d;
          this.activeVehicle.x += nx * push;
          this.activeVehicle.z += nz * push;
          v.x -= nx * push;
          v.z -= nz * push;

          const impact = Math.abs(this.activeVehicle.speed) + Math.abs(v.speed);
          if (impact > 16) {
            this.cameraShake = Math.min(0.55, impact * 0.014);
            this.audio.playCrash(0.65);
            this.spawnParticleBurst((this.activeVehicle.x + v.x) * 0.5, 0.9, (this.activeVehicle.z + v.z) * 0.5, 0xfbbf24, 5, 5);
            this.activeVehicle.speed *= 0.65;
            v.speed *= 0.4;
            v.aiPanicTimer = 4.0;
            if (v.isPolice && this.wantedStars > 0) {
              this.health = Math.max(0, this.health - 7);
            } else {
              this.addWantedHeat(1);
            }
          }
        }
      } else if (!this.ridingTransit) {
        const dPlayer = Math.hypot(this.playerX - v.x, this.playerZ - v.z);
        if (dPlayer < 2.2 && v.speed > 6) {
          this.health = Math.max(0, this.health - 12);
          this.cameraShake = 0.45;
          this.audio.playCrash(0.7);
          this.playerX += (this.playerX - v.x) * 1.1;
          this.playerZ += (this.playerZ - v.z) * 1.1;
        }
      }
    }
  }

  private updatePedestrians(dt: number) {
    const px = this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const pz = this.activeVehicle ? this.activeVehicle.z : this.playerZ;
    const playerSpeed = this.activeVehicle ? Math.abs(this.activeVehicle.speed) : 0;

    for (const ped of this.pedestrians) {
      const dist = Math.hypot(ped.x - px, ped.z - pz);
      if (dist < 6 && (playerSpeed > 9 || this.wantedStars >= 2)) {
        ped.panicTimer = 4.5;
        ped.pauseTimer = 0;
        ped.yaw = Math.atan2(ped.x - px, ped.z - pz);
        if (dist < 2.1 && playerSpeed > 12) {
          this.addWantedHeat(1);
          this.audio.playCrash(0.35);
        }
      }

      if (ped.panicTimer > 0) ped.panicTimer -= dt;
      if (ped.pauseTimer > 0) {
        ped.pauseTimer -= dt;
        // Idle breathing pose
        ped.rig.leftLeg.rotation.x = THREE.MathUtils.damp(ped.rig.leftLeg.rotation.x, 0, 8, dt);
        ped.rig.rightLeg.rotation.x = THREE.MathUtils.damp(ped.rig.rightLeg.rotation.x, 0, 8, dt);
        ped.rig.leftArm.rotation.x = THREE.MathUtils.damp(ped.rig.leftArm.rotation.x, 0, 8, dt);
        ped.rig.rightArm.rotation.x = THREE.MathUtils.damp(ped.rig.rightArm.rotation.x, 0, 8, dt);
        continue;
      }

      // Occasionally pause at plazas / street corners to check traffic
      if (ped.panicTimer <= 0 && Math.random() < 0.004) {
        ped.pauseTimer = 1.5 + Math.random() * 2.0;
        if (Math.random() < 0.5) {
          ped.yaw += (Math.random() > 0.5 ? 1 : -1) * (Math.PI / 2);
        }
      }

      const spd = ped.panicTimer > 0 ? ped.speed * 2.4 : ped.speed;
      ped.x += Math.sin(ped.yaw) * spd * dt;
      ped.z += Math.cos(ped.yaw) * spd * dt;

      const res = this.resolveBuildingCollision(ped.x, ped.z, 0.5);
      if (res.hit || Math.abs(ped.x) > 290 || Math.abs(ped.z) > 290) {
        ped.x = res.x;
        ped.z = res.z;
        ped.yaw += Math.PI * 0.75;
      }

      ped.walkPhase += dt * spd * 3.1;
      const py = groundHeightAt(ped.x, ped.z);
      ped.rig.group.position.set(ped.x, py, ped.z);
      ped.rig.group.rotation.y = ped.yaw + Math.PI;

      const swing = Math.sin(ped.walkPhase) * 0.55;
      ped.rig.leftLeg.rotation.x = swing;
      ped.rig.rightLeg.rotation.x = -swing;
      if (ped.panicTimer > 0) {
        // Raised arms while fleeing!
        ped.rig.leftArm.rotation.x = -2.4 + swing * 0.3;
        ped.rig.rightArm.rotation.x = -2.4 - swing * 0.3;
      } else {
        ped.rig.leftArm.rotation.x = -swing * 0.7;
        ped.rig.rightArm.rotation.x = swing * 0.7;
      }
    }
  }

  private updateParticles(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= 9 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      const alpha = 1 - p.life / p.maxLife;
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = alpha * 0.85;
      p.mesh.scale.setScalar(alpha);
    }
  }

  private updateWantedSystem(dt: number) {
    if (this.wantedStars <= 0) return;
    const px = this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const pz = this.activeVehicle ? this.activeVehicle.z : this.playerZ;

    let policeSight = false;
    for (const v of this.vehicles) {
      if (v.isPolice && v.isAI && Math.hypot(v.x - px, v.z - pz) < 52) {
        policeSight = true;
        break;
      }
    }

    if (policeSight) {
      this.wantedCooldown = 10 + this.wantedStars * 2;
    } else {
      this.wantedCooldown -= dt;
      if (this.wantedCooldown <= 0) {
        this.wantedStars = 0;
        this.showToast('Evaded Police Pursuit!');
        for (let i = this.vehicles.length - 1; i >= 0; i--) {
          if (this.vehicles[i].isPolice && this.vehicles[i].isAI) {
            this.scene.remove(this.vehicles[i].rig.group);
            this.vehicles.splice(i, 1);
          }
        }
      }
    }
  }

  private updateMission(dt: number) {
    if (!this.activeMission) return;
    this.activeMission.timeLeft -= dt;
    if (this.activeMission.timeLeft <= 0) {
      this.showToast(`Job Failed: ${this.activeMission.title}`);
      this.activeMission = null;
      this.missionBeacon.visible = false;
      return;
    }

    const px = this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const pz = this.activeVehicle ? this.activeVehicle.z : this.playerZ;
    const dist = Math.hypot(px - this.activeMission.targetX, pz - this.activeMission.targetZ);

    if (dist < 7.5) {
      if (this.activeMission.type === 'taxi' && this.activeMission.stage === 'pickup') {
        const dropX = ROAD_COORDS[Math.floor(Math.random() * ROAD_COORDS.length)];
        const dropZ = ROAD_COORDS[Math.floor(Math.random() * ROAD_COORDS.length)];
        this.activeMission.stage = 'dropoff';
        this.activeMission.checkpointIndex = 1;
        this.activeMission.targetX = dropX;
        this.activeMission.targetZ = dropZ;
        this.activeMission.objective = `Drop off passenger at ${getDistrictName(dropX, dropZ)}`;
        this.missionBeacon.position.set(dropX, 0, dropZ);
        this.audio.playDoor();
        this.showToast('Passenger aboard! Follow the beacon');
      } else if (this.activeMission.type === 'race' && this.activeMission.checkpointIndex < 3) {
        const racePoints: [number, number][] = [
          [-140, -210],
          [210, -210],
          [210, 210],
          [0, 0],
        ];
        this.activeMission.checkpointIndex++;
        const [nx, nz] = racePoints[this.activeMission.checkpointIndex];
        this.activeMission.targetX = nx;
        this.activeMission.targetZ = nz;
        this.activeMission.objective = `Hit Checkpoint ${this.activeMission.checkpointIndex + 1}/4 (${getDistrictName(nx, nz)})`;
        this.missionBeacon.position.set(nx, 0, nz);
        this.audio.playCash();
      } else if (this.activeMission.type === 'heist' && this.activeMission.stage === 'pickup') {
        this.startHeistAtVault();
      } else {
        const payout = this.activeMission.reward;
        this.cash += payout;
        this.missionsCompleted++;
        this.audio.playMissionComplete();
        this.showToast(`Job Complete! +$${payout.toLocaleString()}`);
        this.activeMission = null;
        this.missionBeacon.visible = false;
        this.saveProgress();
      }
      this.emitHud();
    }
  }

  private updateCamera(dt: number) {
    const targetX = this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const targetY = this.activeVehicle ? this.activeVehicle.y + 1.3 : this.playerY + 1.55;
    const targetZ = this.activeVehicle ? this.activeVehicle.z : this.playerZ;
    const baseYaw = this.activeVehicle
      ? this.activeVehicle.yaw
      : this.ridingTransit
        ? this.playerYaw
        : this.playerYaw + Math.PI;

    let desiredFov = 62;

    if (this.cameraMode === 'hood' && (this.activeVehicle || this.ridingTransit)) {
      const fwdX = -Math.sin(baseYaw);
      const fwdZ = -Math.cos(baseYaw);
      _camPos.set(targetX + fwdX * 0.5, targetY + 0.85, targetZ + fwdZ * 0.5);
      _camTarget.set(targetX + fwdX * 22, targetY + 0.3, targetZ + fwdZ * 22);
      desiredFov = 72;
      this.camera.position.copy(_camPos);
      this.camera.lookAt(_camTarget);
    } else if (this.cameraMode === 'topdown') {
      _camPos.set(targetX, targetY + 58, targetZ + 20);
      _camTarget.set(targetX, targetY, targetZ);
      this.camera.position.lerp(_camPos, 1 - Math.exp(-8 * dt));
      this.camera.lookAt(_camTarget);
    } else {
      const dist = this.ridingTransit ? 19 : this.activeVehicle ? 9.5 : 5.4;
      const height = this.ridingTransit ? 7.2 : this.activeVehicle ? 3.6 : 2.3;
      const yaw = this.activeVehicle || this.ridingTransit ? baseYaw + this.camOrbitYaw : this.camOrbitYaw;

      _camPos.set(
        targetX + Math.sin(yaw) * dist,
        targetY + height + Math.sin(this.camOrbitPitch) * 2.2,
        targetZ + Math.cos(yaw) * dist,
      );
      _camTarget.set(targetX, targetY + 0.7, targetZ);

      this.camera.position.lerp(_camPos, 1 - Math.exp(-9 * dt));
      this.camera.lookAt(_camTarget);

      if (this.activeVehicle) {
        desiredFov = 62 + (Math.abs(this.activeVehicle.speed) / 50) * 14;
      }
    }

    if (this.cameraShake > 0) {
      this.camera.position.x += (Math.random() - 0.5) * this.cameraShake;
      this.camera.position.y += (Math.random() - 0.5) * this.cameraShake;
      this.cameraShake = THREE.MathUtils.damp(this.cameraShake, 0, 10, dt);
    }

    if (Math.abs(this.camera.fov - desiredFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, desiredFov, 7, dt);
      this.camera.updateProjectionMatrix();
    }
  }

  private drawMinimap() {
    const canvas = this.minimapCanvas;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const scale = 0.42; // wider zoom for giant 600x600 city!

    const px = this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const pz = this.activeVehicle ? this.activeVehicle.z : this.playerZ;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);

    // Ocean
    const oceanScreenX = cx + (OCEAN_WEST_EDGE - px) * scale;
    if (oceanScreenX > 0) {
      ctx.fillStyle = '#0369a1';
      ctx.fillRect(0, 0, Math.min(w, oceanScreenX), h);
    }
    // Beach
    const beachScreenX = cx + (BEACH_WEST_EDGE - px) * scale;
    if (beachScreenX > 0 && oceanScreenX < w) {
      ctx.fillStyle = '#ca8a04';
      ctx.fillRect(Math.max(0, oceanScreenX), 0, beachScreenX - Math.max(0, oceanScreenX), h);
    }

    // Blocks
    for (const block of CITY_BLOCKS) {
      const bx = cx + (block.x - block.width * 0.5 - px) * scale;
      const bz = cy + (block.z - block.depth * 0.5 - pz) * scale;
      ctx.fillStyle = block.style === 'park' ? '#14532d' : '#1e293b';
      ctx.fillRect(bx, bz, block.width * scale, block.depth * scale);
    }

    // Roads
    ctx.fillStyle = '#334155';
    for (const rc of ROAD_COORDS) {
      const rx = cx + (rc - px) * scale;
      const rz = cy + (rc - pz) * scale;
      ctx.fillRect(cx + (-294 - px) * scale, rz - 3, 588 * scale, 6);
      ctx.fillRect(rx - 3, cy + (-294 - pz) * scale, 6, 588 * scale);
    }

    // Metro & Train Rail Loops
    ctx.strokeStyle = 'rgba(6, 182, 212, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(
      cx + (-METRO_LOOP_HALF - px) * scale,
      cy + (-METRO_LOOP_HALF - pz) * scale,
      METRO_LOOP_HALF * 2 * scale,
      METRO_LOOP_HALF * 2 * scale,
    );
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
    ctx.strokeRect(
      cx + (-TRAIN_LOOP_HALF - px) * scale,
      cy + (-TRAIN_LOOP_HALF - pz) * scale,
      TRAIN_LOOP_HALF * 2 * scale,
      TRAIN_LOOP_HALF * 2 * scale,
    );

    // Moving Metro & Train Markers
    ctx.fillStyle = '#06b6d4';
    ctx.fillRect(cx + (this.metroPose.x - px) * scale - 3, cy + (this.metroPose.z - pz) * scale - 3, 6, 6);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(cx + (this.trainPose.x - px) * scale - 3, cy + (this.trainPose.z - pz) * scale - 3, 6, 6);

    // Locations
    for (const loc of CITY_LOCATIONS) {
      const lx = cx + (loc.x - px) * scale;
      const lz = cy + (loc.z - pz) * scale;
      ctx.fillStyle = loc.color;
      ctx.beginPath();
      ctx.arc(lx, lz, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Traffic & Police
    for (const v of this.vehicles) {
      if (v === this.activeVehicle) continue;
      const vx = cx + (v.x - px) * scale;
      const vz = cy + (v.z - pz) * scale;
      if (vx < 0 || vx > w || vz < 0 || vz > h) continue;
      if (v.isPolice) {
        const flash = Math.floor(this.elapsed * 7) % 2 === 0;
        ctx.fillStyle = flash ? '#ef4444' : '#3b82f6';
        ctx.beginPath();
        ctx.arc(vx, vz, 3.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(vx - 1.2, vz - 1.2, 2.4, 2.4);
      }
    }

    // Remote Online Players
    for (const actor of this.remoteActors.values()) {
      const rx = cx + (actor.renderX - px) * scale;
      const rz = cy + (actor.renderZ - pz) * scale;
      ctx.fillStyle = '#a855f7';
      ctx.beginPath();
      ctx.arc(THREE.MathUtils.clamp(rx, 6, w - 6), THREE.MathUtils.clamp(rz, 6, h - 6), 3.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Mission Waypoint
    if (this.activeMission) {
      const mx = cx + (this.activeMission.targetX - px) * scale;
      const mz = cy + (this.activeMission.targetZ - pz) * scale;
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(THREE.MathUtils.clamp(mx, 8, w - 8), THREE.MathUtils.clamp(mz, 8, h - 8), 5.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Player Arrow
    const heading = this.activeVehicle ? this.activeVehicle.yaw : this.playerYaw + Math.PI;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-heading);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -6.5);
    ctx.lineTo(4.5, 5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-4.5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private emitHud() {
    const px = this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const pz = this.activeVehicle ? this.activeVehicle.z : this.playerZ;

    let promptText: string | null = null;
    let promptAction: string | null = null;

    const nearLoc = this.getNearbyLocation();
    const nearStation = this.getNearbyStation();

    if (this.ridingTransit) {
      const pose = this.ridingTransit === 'metro' ? this.metroPose : this.trainPose;
      promptText = pose.isStopped
        ? `Stopped at ${pose.stationName} · Exit Train`
        : `Riding ${this.ridingTransit === 'metro' ? 'Metro Skytrain' : 'Express Train'}`;
      promptAction = 'Press F';
    } else if (nearStation) {
      const pose = nearStation.line === 'metro' ? this.metroPose : this.trainPose;
      const trainHere = Math.hypot(pose.x - nearStation.x, pose.z - nearStation.z) < 16;
      promptText = trainHere
        ? `${nearStation.name}: Board ${nearStation.line === 'metro' ? 'Metro' : 'Train'}`
        : `${nearStation.name} (${nearStation.line === 'metro' ? 'Metro' : 'Express Train'} Platform)`;
      promptAction = trainHere ? 'Press E / F' : 'Open Phone > Transit';
    } else if (nearLoc) {
      if (nearLoc.category === 'food') {
        promptText = `${nearLoc.name}: Order Food & Drinks`;
        promptAction = 'Press E';
      } else if (nearLoc.category === 'property' && this.ownedProperties.includes(nearLoc.id)) {
        promptText = `${nearLoc.name} (Owned)`;
      } else {
        promptText = `${nearLoc.name}: ${nearLoc.description}`;
        promptAction = 'Press E';
      }
    } else if (!this.activeVehicle) {
      const nearMetro = Math.hypot(this.metroPose.x - this.playerX, this.metroPose.z - this.playerZ) < 12;
      const nearTrain = Math.hypot(this.trainPose.x - this.playerX, this.trainPose.z - this.playerZ) < 13;
      if (nearMetro) {
        promptText = 'Board Metro Skytrain';
        promptAction = 'Press F';
      } else if (nearTrain) {
        promptText = 'Board Express Commuter Train';
        promptAction = 'Press F';
      } else {
        const nearCar = this.vehicles.find((v) => Math.hypot(v.x - this.playerX, v.z - this.playerZ) < 4.8);
        if (nearCar) {
          promptText = `Enter ${VEHICLE_SPECS[nearCar.type].label}`;
          promptAction = 'Press F';
        }
      }
    }

    const transitSpeed = this.ridingTransit
      ? Math.round((this.ridingTransit === 'metro' ? this.metroPose.speed : this.trainPose.speed) * 3.6)
      : 0;
    const speedKmh = this.ridingTransit
      ? transitSpeed
      : this.activeVehicle
        ? Math.round(Math.abs(this.activeVehicle.speed) * 3.6)
        : 0;
    const gear = this.ridingTransit
      ? 'RAIL'
      : !this.activeVehicle
        ? 'FOOT'
        : this.activeVehicle.speed < -0.5
          ? 'R'
          : speedKmh < 5
            ? 'N'
            : String(Math.min(6, Math.max(1, Math.ceil(speedKmh / 28))));

    const transitStationName = this.ridingTransit
      ? (this.ridingTransit === 'metro' ? this.metroPose.stationName : this.trainPose.stationName)
      : null;

    this.onHudUpdate({
      cash: Math.round(this.cash),
      health: Math.round(this.health),
      stamina: Math.round(this.stamina),
      hunger: Math.round(this.hunger),
      wantedStars: this.wantedStars,
      wantedCooldown: Math.max(0, Math.ceil(this.wantedCooldown)),
      inVehicle: !!this.activeVehicle,
      ridingTransit: this.ridingTransit,
      transitStationName,
      vehicleName: this.ridingTransit
        ? this.ridingTransit === 'metro'
          ? 'Metro Skytrain'
          : 'Express Train'
        : this.activeVehicle
          ? VEHICLE_SPECS[this.activeVehicle.type].label
          : 'On Foot',
      speedKmh,
      gear,
      sirenOn: !!this.activeVehicle?.sirenOn,
      district: getDistrictName(px, pz),
      timeOfDay: this.timeOfDay,
      clockText: TIME_PRESETS[this.timeOfDay].clock,
      cameraMode: this.cameraMode,
      radioStation: this.radioStation,
      muted: this.muted,
      promptText,
      promptAction,
      nearbyFoodVenue: nearLoc?.category === 'food' ? nearLoc : null,
      nearbyTransitStation: nearStation,
      activeMission: this.activeMission ? { ...this.activeMission } : null,
      ownedProperties: [...this.ownedProperties],
      missionsCompleted: this.missionsCompleted,
      stuntMessage: this.stuntMessage,
      toastMessage: this.toastMessage,
      onlineStatus: this.onlineStatus,
      onlinePlayerCount: this.onlinePlayerCount,
      playerName: this.playerName,
    });
  }

  public dispose() {
    this.disposed = true;
    this.multiplayer.disconnect();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);

    this.audio.dispose();

    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
    this.disposables.forEach((d) => d.dispose());
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
