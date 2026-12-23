import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BUILDING_MAP, PROP_MAP } from '../shared/catalog';
import {
  buildOrientedAABB,
  buildingToCollider,
  PLAYER_EYE_HEIGHT,
  propToCollider,
  resolveEntityMovement,
  resolvePlayerMovement,
  separateFromPeople,
  STATIC_WORLD_COLLIDERS,
  validatePlacement,
  type PersonCapsule,
} from '../shared/collision';
import {
  DISCOVERABLE_NPCS,
  GUARDIAN_BOSSES,
  UNDERGROUND_CIVILIZATIONS,
  type DiscoverableNpcDef,
  type WeatherMode,
} from '../shared/expansionData';
import { MASTER_LANDMARKS, TRANSPORT_MODES } from '../shared/masterData';
import {
  PREBUILT_BLUEPRINT_MAP,
  type BaseMaterialStyleId,
  type PlacedPreBuiltBase,
} from '../shared/baseBlueprints';
import { isInsidePathClearance, relocateOutsidePath } from '../shared/pathClearance';
import {
  findBuriedTreasureNear,
  getShopKeeperPosition,
  isSuitableDigSand,
  OASIS_HOUSES,
  SHOP_BUILDINGS,
  type BuriedTreasureNode,
  type DugHoleState,
  type ShopId,
} from '../shared/treasureLoot';
import type {
  BossLiveState,
  FarmPlot,
  OwnedAnimal,
  PlacedBuilding,
  PlacedProp,
  PlayerBase,
  PlayerProfile,
  RemotePlayerSnapshot,
  StormBreakerEventState,
  WorldBoxCollider,
} from '../shared/types';
import {
  CHUNK_SIZE,
  getRegionAt,
  getTerrainHeight,
  hash2D,
  mulberry32,
  OASIS_POOL_CENTER,
  WATER_LEVEL,
} from '../shared/worldData';
import { desertAudio } from './audio';
import { FramePerfTracker, type PerformanceSnapshot } from './deviceDetection';
import { disposeToolObject, updateToolLiveScreen } from './toolAssets';
import { buildPreBuiltBaseColliders, buildPreBuiltBaseMesh } from './baseBlueprint3d';
import {
  buildAnimalMesh,
  buildCharacterMesh,
  buildDeadTreeGeometry,
  buildDetailedCharacterMesh,
  buildDigHoleMesh,
  buildDryBushGeometry,
  buildFallenLogGeometry,
  buildFarmPlotMesh,
  buildGuardianBossMesh,
  buildMudBrickHouseMesh,
  buildMudBrickShopMesh,
  buildPalmTree,
  buildPropMesh,
  buildSaguaroGeometry,
  buildStormMerchantMesh,
  buildStructureMesh,
  buildToolMesh,
  buildTreasureItemMesh,
  buildUndergroundPortalMesh,
} from './models';
import {
  computeSmartSnap,
  MODULAR_META_MAP,
  type SnapMode,
} from '../shared/modularBuilding';
import { createDeadVegetationLibrary, type DeadBushVariant } from './deadVegetation';
import { ANCIENT_MONUMENTS, type MonumentDef } from '../shared/monuments';
import {
  buildMonumentColliders,
  buildMonumentMesh,
  buildSmallAncientStructuresGroup,
} from './monuments3d';
import { DEFAULT_CONTROL_PREFS, type ControlPreferences } from '../shared/keyBindings';
import {
  clampOutsideWater,
  getWaterDepth,
  isInWaterNavRestriction,
  isOnRoadOrClearway,
  pickSafeLandPoint,
  SHALLOW_WADE_MAX_DEPTH,
  steerAroundWater,
  stepDynamicProps,
  stepVehiclePhysics,
  TOWN_SQUARE_WELL_POS,
  validateWorldPropPlacement,
  type DynamicPropBody,
  type VehiclePhysicsState,
} from '../shared/physicsSystem';
import {
  STABLE_CAMEL_DEFS,
  STABLE_CAMEL_MAP,
  STABLE_WORKERS,
  WATER_COLLECTION_POINTS,
  type CamelBehaviour,
  type CamelRuntimeState,
  type StableCamelDef,
  type StableWorkerDef,
  type WaterCollectionPointDef,
} from '../shared/oasisAndStable';
import {
  buildOasisEnvironment,
  type OasisEnvironmentResult,
} from './oasisEnvironment';
import {
  buildCamelStableMesh,
  buildCarriedWaterProp,
  buildDetailedCamelMesh,
} from './camelStable3d';
import {
  buildMovableFurnitureMesh,
  buildRealismSystems,
  type RealismSystemHandle,
} from './realismSystems';
import {
  loadMovableFurnitureState,
  saveMovableFurnitureState,
  type MovableFurnitureState,
} from '../shared/movableFurniture';
import type { SurfaceMaterial } from './audio';
import {
  buildOasisWildlifeEcosystem,
  type OasisEcosystemHandle,
} from './oasisWildlifeEcosystem';
import {
  runLiveWorldPlacementAudit,
  type PlacementAuditReport,
} from './placementAudit';
import {
  getContentValidationReport,
  type ContentValidationReport,
} from '../shared/worldScaleCatalog';
import { buildPirateCampColliders, buildPirateCampsGroup } from './pirateFactions3d';
import {
  buildMountainsAndValleysWorld,
  type MountainWorldHandle,
} from './mountainsAndValleys3d';
import {
  buildDesertLivingWorld,
  type DesertLivingWorldHandle,
} from './desertLivingWorld3d';
import {
  buildAtmosphereAndClouds,
  type AtmosphereHandle,
} from './atmosphereAndClouds3d';
import {
  buildMegaTemplesAndPillars,
  type MegaTemplesHandle,
} from './megaTemplesAndPillars3d';
import { createPbrMaterials, type PbrMaterialSet } from './textures';

export interface ActivePrompt {
  label: string;
  sublabel?: string;
  action: () => void;
}

export interface HudTelemetry {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  regionName: string;
  regionDanger: number;
  speed: number;
  isNight: boolean;
  dayTime01?: number;
  temperatureC?: number;
  sandstormIntensity: number;
  weather: WeatherMode;
  mounted: boolean;
  crouching: boolean;
  nearestDigDist: number | null;
  digProgress: number; // 0..1
  scannerText: string;
  prompt: ActivePrompt | null;
  pointerLocked: boolean;
  placementValid: boolean;
  placementReason: string;
  pirateAlert: { hp: number; maxHp: number; dist: number; attacking: boolean } | null;
  bossAlert: { name: string; hp: number; maxHp: number; phase: number; dist: number } | null;
  nearbyDigSpots: Array<{ id: string; x: number; z: number }>;
  nearbyPirates: Array<{ x: number; z: number }>;
  nearbyNpcs: Array<{ id: string; name: string; x: number; z: number; rare: boolean }>;
  nearbyPortals: Array<{ id: string; name: string; x: number; z: number }>;
  nearbyBosses: Array<{ id: string; name: string; x: number; z: number; alive: boolean }>;
}

export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra' | 'cinematic';

export interface CameraSettings {
  mode: 'first' | 'third';
  sensitivity: number;
  horizSensitivity: number;
  vertSensitivity: number;
  invertY: boolean;
  smoothing: number; // 0..0.9
  distance: number; // 2.4..9.0
  fov: number; // 55..100
}

export const DEFAULT_CAMERA_SETTINGS: CameraSettings = {
  mode: 'first',
  sensitivity: 1.0,
  horizSensitivity: 1.0,
  vertSensitivity: 1.0,
  invertY: false,
  smoothing: 0.25,
  distance: 4.8,
  fov: 72,
};

export interface PlacementMode {
  kind: 'building' | 'prop' | 'blueprint';
  typeId: string;
  rotY: number;
  rotX?: number;
  rotZ?: number;
  materialVariant?: string;
  snapMode?: SnapMode;
  snapAngleDeg?: number;
  elevationOffset?: number;
}

export interface EngineCallbacks {
  onHudUpdate: (t: HudTelemetry) => void;
  onMoveSync: (x: number, y: number, z: number, yaw: number, pitch: number, heldTool: string) => void;
  onSurvivalSync: (health: number, hunger: number, thirst: number, stamina: number, inCombat: boolean) => void;
  onDigGround: (x: number, z: number, usingBrush: boolean) => void;
  onPickupTreasure: (holeId: string) => void;
  onInspectTreasure: (treasure: BuriedTreasureNode | null) => void;
  onOpenShop: (shopId: ShopId) => void;
  onToggleDoor: (buildingId: string) => void;
  onStartBreach: (buildingId: string) => void;
  onPlaceBuilding: (
    typeId: string,
    x: number,
    y: number,
    z: number,
    rotY: number,
    extra?: { rotX?: number; rotZ?: number; materialVariant?: string; elevationOffset?: number },
  ) => void;
  onPlaceProp: (typeId: string, x: number, y: number, z: number, rotY: number) => void;
  onPlaceBlueprint?: (blueprintId: string, x: number, y: number, z: number, rotY: number, materialStyle: BaseMaterialStyleId) => void;
  onInteractProp: (propId: string) => void;
  onOpenPanel: (panel: 'market' | 'base' | 'farm' | 'storm' | 'inventory') => void;
  onFarmAction: (action: 'water' | 'harvest', plotId: string) => void;
  onAnimalAction: (action: 'feed' | 'collect', animalId: string) => void;
  onPirateOutcome: (won: boolean) => void;
  onTeleportPad: () => void;
  onInteractNpc: (npcId: string) => void;
  onEnterUnderground: (siteId: string) => void;
  onAttackBoss: (bossId: string, damage: number) => void;
  onUnstuck: () => void;
  onDiscoverLandmark: (landmarkId: string) => void;
  onTakePhoto: (subject: string, kind: 'wildlife' | 'landmark' | 'npc' | 'artifact') => void;
  onPlacementCancel?: () => void;
  onOpenWaterStation?: (station: WaterCollectionPointDef) => void;
  onOpenCamelStable?: (camelId?: string | null) => void;
  onMoveFurniture?: (item: { id: string; x: number; y: number; z: number; rotY: number }) => void;
  onOpenMonument?: (monument: MonumentDef) => void;
}

interface PirateEntity {
  id: string;
  x: number;
  y: number;
  z: number;
  homeX: number;
  homeZ: number;
  hp: number;
  maxHp: number;
  cooldown: number;
  windup: number;
  mesh: THREE.Group;
}

interface ParticleItem {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  life: number;
}

const _tmpVec = new THREE.Vector3();
const _tmpMat = new THREE.Matrix4();
const _tmpQuat = new THREE.Quaternion();
const _tmpScale = new THREE.Vector3();
const _tmpColor = new THREE.Color();

export class WorldEngine {
  private container: HTMLElement;
  private cb: EngineCallbacks;
  private isSoftwareGl: boolean;
  private quality: GraphicsQuality;
  private camSettings: CameraSettings = { ...DEFAULT_CAMERA_SETTINGS };
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private mats: PbrMaterialSet;
  private localAvatarMesh: THREE.Group | null = null;
  private splashTimer = 0;

  // Lighting
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private fog: THREE.FogExp2;
  private waterMesh: THREE.Mesh;

  // Scene groups
  private terrainGroup = new THREE.Group();
  private staticOasisGroup = new THREE.Group();
  private buildingGroup = new THREE.Group();
  private propGroup = new THREE.Group();
  private farmGroup = new THREE.Group();
  private animalGroup = new THREE.Group();
  private digHoleGroup = new THREE.Group();
  private shopkeeperGroup = new THREE.Group();
  private remotePlayerGroup = new THREE.Group();
  private pirateGroup = new THREE.Group();
  private wildlifeGroup = new THREE.Group();
  private crowdGroup = new THREE.Group();
  private npcGroup = new THREE.Group();
  private portalGroup = new THREE.Group();
  private bossGroup = new THREE.Group();
  private storyGroup = new THREE.Group();
  private landmarkGroup = new THREE.Group();
  private monumentGroup = new THREE.Group();
  private monumentMeshes = new Map<string, THREE.Group>();
  private monumentColliders: WorldBoxCollider[] = [];
  private landmarkColliders: WorldBoxCollider[] = [];
  private pirateColliders: WorldBoxCollider[] = [];
  private preBuiltBaseGroup = new THREE.Group();
  private preBuiltBaseMeshes = new Map<string, THREE.Group>();
  private preBuiltBaseColliders: WorldBoxCollider[] = [];
  private isFreeRoamMode = false;
  private dynamicPropGroup = new THREE.Group();
  private oasisEnvGroup = new THREE.Group();
  private oasisEcoGroup = new THREE.Group();
  private camelStableGroup = new THREE.Group();
  private footprintGroup = new THREE.Group();
  private realismGroup = new THREE.Group();
  private furnitureGroup = new THREE.Group();
  private realismSys: RealismSystemHandle | null = null;
  private furnitureItems: MovableFurnitureState[] = [];
  private furnitureMeshes = new Map<string, THREE.Group>();
  private carriedFurnitureId: string | null = null;
  private oasisEnv: OasisEnvironmentResult | null = null;
  private oasisEco: OasisEcosystemHandle | null = null;
  private mountainWorld: MountainWorldHandle | null = null;
  private livingWorld: DesertLivingWorldHandle | null = null;
  private atmosphereSys: AtmosphereHandle | null = null;
  private megaTemples: MegaTemplesHandle | null = null;
  private mountedCamelMesh: THREE.Group | null = null;
  private mountedCamelId: string | null = null;
  private footprints: THREE.Mesh[] = [];
  private footprintTimer = 0;
  private ambientBirdTimer = 4.0;
  private ambientWaterTimer = 2.5;
  private wildlifeCallTimer = 8.0;
  private stableCamels: Array<{
    def: StableCamelDef;
    mesh: THREE.Group;
    x: number;
    z: number;
    yaw: number;
    targetX: number;
    targetZ: number;
    state: CamelBehaviour;
    timer: number;
    phase: number;
    callTimer: number;
    stepDist: number;
    saddleEquipped: boolean;
    bagsEquipped: boolean;
    availableToPlayer: boolean;
  }> = [];
  private stableWorkers: Array<{
    def: StableWorkerDef;
    mesh: THREE.Group;
    x: number;
    z: number;
    wpIndex: number;
    pauseTimer: number;
    phase: number;
    stuckTimer: number;
    lastX: number;
    lastZ: number;
  }> = [];
  private waterCarriers: Array<{
    mesh: THREE.Group;
    prop: THREE.Group;
    x: number;
    z: number;
    homeX: number;
    homeZ: number;
    station: WaterCollectionPointDef;
    phase: 'to_water' | 'collecting' | 'to_home' | 'resting';
    timer: number;
    animPhase: number;
  }> = [];
  private dynamicProps: Array<{ body: DynamicPropBody; mesh: THREE.Group }> = [];
  private dynamicBodies: DynamicPropBody[] = [];
  private carriedPropId: string | null = null;
  private vehiclePhys: VehiclePhysicsState = {
    vx: 0,
    vz: 0,
    suspensionOffset: 0,
    suspensionVel: 0,
    pitchTilt: 0,
    rollTilt: 0,
    wheelAngle: 0,
  };
  private lastPlayerVx = 0;
  private lastPlayerVz = 0;
  private wasOnGround = true;
  private controlPrefs: ControlPreferences = { ...DEFAULT_CONTROL_PREFS, bindings: { ...DEFAULT_CONTROL_PREFS.bindings } };
  private sprintToggled = false;
  private starPoints: THREE.Points;
  private swayTargets: THREE.Object3D[] = [];
  private lanternLights: THREE.PointLight[] = [];
  private stormMerchantGroup: THREE.Group | null = null;
  private ghostGroup: THREE.Group | null = null;
  private toolMount = new THREE.Group();
  private currentToolMesh: THREE.Group | null = null;
  private currentToolId = 'shovel';

  // Particle system (pooled)
  private particles: ParticleItem[] = [];
  private particlePoints: THREE.Points;
  private particlePositions: Float32Array;
  private maxParticles = 240;

  // Sandstorm / rain atmospheric layer
  private sandPoints: THREE.Points;
  private sandPositions: Float32Array;
  private weather: WeatherMode = 'clear';
  private lightningFlash = 0;

  // Tracked world maps
  private loadedChunks = new Map<string, THREE.Group>();
  private chunkTerrains = new Map<string, {
    ox: number;
    oz: number;
    segs: number;
    mesh: THREE.Mesh;
    baseY: Float32Array;
    baseCol: Float32Array;
  }>();
  private sharedVegGeos: {
    cactus: THREE.BufferGeometry;
    dryBush: THREE.BufferGeometry;
    deadTree: THREE.BufferGeometry;
    fallenLog: THREE.BufferGeometry;
  } | null = null;
  private deadBushVariants: DeadBushVariant[] | null = null;
  private sharedVegMats: {
    cactus: THREE.MeshStandardMaterial;
    dryBush: THREE.MeshStandardMaterial;
    deadWood: THREE.MeshStandardMaterial;
  } | null = null;
  private holeRefillTimer = 0;
  private dugHoles = new Map<string, DugHoleState>();
  private dugHoleMeshes = new Map<string, { holeMesh: THREE.Group; lootMesh?: THREE.Group }>();
  private collectedTreasureIds = new Set<string>();
  private shopkeeperEntities: Array<{ shopId: ShopId; name: string; role: string; x: number; z: number; yaw: number; mesh: THREE.Group }> = [];
  private digKneelDip = 0;
  private pointerDownPos = { x: 0, y: 0, button: -1 };
  private didDrag = false;
  private buildingMeshes = new Map<string, THREE.Group>();
  private propMeshes = new Map<string, THREE.Group>();
  private farmMeshes = new Map<string, THREE.Group>();
  private animalMeshes = new Map<string, THREE.Group>();
  private remoteMeshes = new Map<string, THREE.Group>();
  private pirates: PirateEntity[] = [];
  private wildlife: Array<{
    speciesId: string;
    x: number;
    z: number;
    vx: number;
    vz: number;
    timer: number;
    phase: number;
    altOffset: number;
    isFlying: boolean;
    ageScale: number;
    resting: boolean;
    restTimer: number;
    leapPhase: number;
    stepDist: number;
    callTimer: number;
    mesh: THREE.Group;
  }> = [];
  private crowd: Array<{
    x: number; z: number; targetX: number; targetZ: number;
    speed: number; pauseTimer: number; phase: number; blinkTimer: number;
    stuckTimer: number; lastProgressX: number; lastProgressZ: number;
    mesh: THREE.Group;
  }> = [];
  private npcEntities: Array<{
    def: DiscoverableNpcDef;
    x: number; z: number; targetX: number; targetZ: number;
    pauseTimer: number; phase: number; blinkTimer: number; talking: boolean;
    stuckTimer: number; lastProgressX: number; lastProgressZ: number;
    mesh: THREE.Group;
  }> = [];
  private bossMeshes = new Map<string, THREE.Group>();
  private bosses: BossLiveState[] = [];

  // Replicated state references
  private profile: PlayerProfile | null = null;
  private remoteSnapshots: RemotePlayerSnapshot[] = [];
  private buildings: PlacedBuilding[] = [];
  private props: PlacedProp[] = [];
  private farmPlots: FarmPlot[] = [];
  private animals: OwnedAnimal[] = [];
  private bases: PlayerBase[] = [];
  private excavatedIds = new Set<string>();
  private stormEvent: StormBreakerEventState | null = null;
  private dayTime = 0.32;

  // Player kinematics (strictly upright facing North: yaw=0, pitch=0, roll=0!)
  private px = 0;
  private py = 0;
  private pz = 8;
  private vy = 0;
  private yaw = 0;
  private pitch = 0;
  private targetYaw = 0;
  private targetPitch = 0;
  private currentEyeHeight = PLAYER_EYE_HEIGHT;
  private crouching = false;
  private onGround = true;
  private speed = 0;
  private stepDist = 0;
  private shakeAmp = 0;
  private toolSwing = 0;
  private digProgress = 0;
  private activeDigId: string | null = null;
  private scannerText = '';
  private detectorTimer = 0;
  private toolEquipLerp = 1.0;
  private detectorSweepPhase = 0;
  private sandstormIntensity = 0;
  private health = 100;
  private hunger = 94;
  private thirst = 92;
  private stamina = 100;
  private inCombat = false;

  // Mode
  private playing = false;
  private paused = false;
  private placementMode: PlacementMode | null = null;
  private placementValid = true;
  private placementReason = '';
  private placementPos = { x: 0, y: 0, z: 0 };

  // Input state
  private held = new Set<string>();
  private mobileMove = { x: 0, y: 0 };
  private pointerLocked = false;
  private draggingLook = false;
  private lastPointer = { x: 0, y: 0 };

  // Loop management
  private frameId = 0;
  private lastTime = performance.now();
  private hudTimer = 0;
  private hudIdleElapsed = 0;
  private moveSyncTimer = 0;
  private survivalSyncTimer = 0;
  private chunkCheckTimer = 0;
  private titleAngle = 0;
  private disposed = false;

  // Performance tracking & dynamic resolution scaling
  private readonly perfTracker = new FramePerfTracker();
  private readonly isConstrainedDevice = (() => {
    if (typeof navigator === 'undefined') return true;
    const isMob = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
    const mem = (navigator as { deviceMemory?: number }).deviceMemory;
    const cores = navigator.hardwareConcurrency || 4;
    return isMob || (typeof mem === 'number' && mem <= 4) || cores <= 4;
  })();
  private dynPrScale = 1.0;
  private dynScaleCooldown = 2.0;

  // Cached detector/scanner lookup & static HUD structures
  private cachedScanHit: BuriedTreasureNode | null = null;
  private lastScanX = Number.NaN;
  private lastScanZ = Number.NaN;
  private lastScanTool = '';
  private lastScanCollectedCount = -1;
  private scanCacheTimer = 0;
  private lastScanScreenSig = '';
  private readonly cachedPortalList = UNDERGROUND_CIVILIZATIONS.map((u) => ({
    id: u.id,
    name: u.name,
    x: u.entranceX,
    z: u.entranceZ,
  }));
  private readonly bossLiveMap = new Map<string, BossLiveState>();
  private lastHudSig = '';

  // Active prompt cache
  private activePrompt: ActivePrompt | null = null;

  constructor(container: HTMLElement, quality: GraphicsQuality, cb: EngineCallbacks) {
    this.container = container;
    this.quality = quality;
    this.cb = cb;

    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const gpu = String(probe.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    const prCap = quality === 'low' ? 1 : quality === 'medium' ? 1.5 : quality === 'cinematic' ? 2.25 : 2;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, prCap));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && quality !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2('#e4c89b', quality === 'low' ? 0.0055 : quality === 'cinematic' ? 0.0028 : 0.0036);
    this.scene.fog = this.fog;
    this.scene.background = new THREE.Color('#8ec1e6');

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(
      this.camSettings.fov,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.1,
      900,
    );
    this.scene.add(this.camera);

    // Attach first-person tool mount to camera
    this.toolMount.position.set(0.36, -0.34, -0.58);
    this.camera.add(this.toolMount);

    this.mats = createPbrMaterials(this.renderer, quality, this.isSoftwareGl);

    // 3-point warm/cool daylight rig
    this.hemiLight = new THREE.HemisphereLight('#a8d2f0', '#b58d54', 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff1cf', 1.85);
    this.sunLight.position.set(85, 110, 45);
    this.sunLight.castShadow = !this.isSoftwareGl && quality !== 'low';
    const smSize = quality === 'cinematic' || quality === 'ultra' || quality === 'high' ? 2048 : 1024;
    this.sunLight.shadow.mapSize.set(smSize, smSize);
    this.sunLight.shadow.camera.left = -75;
    this.sunLight.shadow.camera.right = 75;
    this.sunLight.shadow.camera.top = 75;
    this.sunLight.shadow.camera.bottom = -75;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 280;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.04;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    const rimLight = new THREE.DirectionalLight('#b5d4f5', 0.42);
    rimLight.position.set(-70, 40, -60);
    this.scene.add(rimLight);

    // Horizon dune skirt strictly depressed beneath loaded chunks (no fake ghost dunes poking through real terrain!)
    const skirtGeo = new THREE.PlaneGeometry(2400, 2400, 36, 36);
    skirtGeo.rotateX(-Math.PI / 2);
    const pos = skirtGeo.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      const insideLoaded = Math.abs(vx) < 760 && Math.abs(vz) < 760;
      const ridge = insideLoaded ? -9.5 : Math.max(-9.5, getTerrainHeight(vx, vz) - 3.0);
      pos.setY(i, ridge);
      cols[i * 3] = 0.85;
      cols[i * 3 + 1] = 0.72;
      cols[i * 3 + 2] = 0.48;
    }
    skirtGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    skirtGeo.computeVertexNormals();
    const skirt = new THREE.Mesh(skirtGeo, this.mats.sand);
    skirt.receiveShadow = true;
    this.scene.add(skirt);

    // Shimmering turquoise oasis pool
    const waterGeo = new THREE.CircleGeometry(OASIS_POOL_CENTER.radius + 1.2, 36);
    waterGeo.rotateX(-Math.PI / 2);
    this.waterMesh = new THREE.Mesh(waterGeo, this.mats.water);
    this.waterMesh.position.set(OASIS_POOL_CENTER.x, WATER_LEVEL, OASIS_POOL_CENTER.z);
    this.waterMesh.receiveShadow = true;
    this.scene.add(this.waterMesh);

    this.scene.add(this.terrainGroup);
    this.scene.add(this.staticOasisGroup);
    this.scene.add(this.buildingGroup);
    this.scene.add(this.propGroup);
    this.scene.add(this.farmGroup);
    this.scene.add(this.animalGroup);
    this.scene.add(this.digHoleGroup);
    this.scene.add(this.shopkeeperGroup);
    this.scene.add(this.remotePlayerGroup);
    this.scene.add(this.pirateGroup);
    this.scene.add(this.wildlifeGroup);
    this.scene.add(this.crowdGroup);
    this.scene.add(this.npcGroup);
    this.scene.add(this.portalGroup);
    this.scene.add(this.bossGroup);
    this.scene.add(this.storyGroup);
    this.scene.add(this.landmarkGroup);
    this.scene.add(this.monumentGroup);
    this.scene.add(this.preBuiltBaseGroup);
    this.scene.add(this.dynamicPropGroup);
    this.scene.add(this.oasisEnvGroup);
    this.scene.add(this.oasisEcoGroup);
    this.scene.add(this.camelStableGroup);
    this.scene.add(this.footprintGroup);
    this.scene.add(this.realismGroup);
    this.scene.add(this.furnitureGroup);

    // Star-filled night sky dome
    const starCount = quality === 'low' ? 280 : 680;
    const starPos = new Float32Array(starCount * 3);
    const starRng = mulberry32(44991);
    for (let i = 0; i < starCount; i++) {
      const theta = starRng() * Math.PI * 2;
      const phi = Math.acos(0.15 + starRng() * 0.85);
      const rad = 420;
      starPos[i * 3] = Math.sin(phi) * Math.cos(theta) * rad;
      starPos[i * 3 + 1] = Math.cos(phi) * rad;
      starPos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * rad;
    }
    const stGeo = new THREE.BufferGeometry();
    stGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starPoints = new THREE.Points(
      stGeo,
      new THREE.PointsMaterial({ color: '#eef4ff', size: 1.5, transparent: true, opacity: 0.0, depthWrite: false }),
    );
    this.scene.add(this.starPoints);

    // Burst particle pool
    this.particlePositions = new Float32Array(this.maxParticles * 3);
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(this.particlePositions, 3));
    this.particlePoints = new THREE.Points(
      pGeo,
      new THREE.PointsMaterial({ color: 0xe6c17a, size: 0.24, transparent: true, opacity: 0.85 }),
    );
    this.particlePoints.frustumCulled = false;
    this.scene.add(this.particlePoints);

    // Atmospheric dust / sandstorm / rain layer
    const sandCount = quality === 'low' ? 140 : 420;
    this.sandPositions = new Float32Array(sandCount * 3);
    for (let i = 0; i < sandCount; i++) {
      this.sandPositions[i * 3] = (Math.random() - 0.5) * 90;
      this.sandPositions[i * 3 + 1] = Math.random() * 18;
      this.sandPositions[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.BufferAttribute(this.sandPositions, 3));
    this.sandPoints = new THREE.Points(
      sGeo,
      new THREE.PointsMaterial({ color: 0xebd3a2, size: 0.22, transparent: true, opacity: 0.35 }),
    );
    this.sandPoints.frustumCulled = false;
    this.scene.add(this.sandPoints);

    this.buildGreatOasisCity();
    this.spawnInitialWildlifeAndPirates();
    this.spawnLivingCrowd();
    this.spawnDiscoverableNpcs();
    this.spawnUndergroundPortals();
    this.spawnGuardianBosses();
    this.spawnMasterLandmarks();
    this.spawnAncientMonuments();
    this.spawnDynamicProps();
    this.initOasisAndCamelStable();
    this.setHeldTool('shovel');
    this.streamChunksAround(0, 0);
    // Automatic grounding & floating-object repair pass across grounded world groups
    this.runPlacementAudit(true);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.lastTime = performance.now();
    this.tick();
  }

  /** Build the hero Great Oasis City matching STATIC_WORLD_COLLIDERS identically */
  private buildGreatOasisCity(): void {
    const g = this.staticOasisGroup;

    // Lush palm tree ring framing the shimmering pool
    const rng = mulberry32(10101);
    for (let i = 0; i < 20; i++) {
      const ang = (i / 20) * Math.PI * 2;
      const r = OASIS_POOL_CENTER.radius + 2.8 + (i % 3) * 1.4;
      const x = OASIS_POOL_CENTER.x + Math.cos(ang) * r;
      const z = OASIS_POOL_CENTER.z + Math.sin(ang) * r;
      if (Math.abs(x) < 4.5 && z > 0) continue; // keep main plaza path open
      const palm = buildPalmTree(this.mats, 0.85 + rng() * 0.45);
      palm.position.set(x, getTerrainHeight(x, z), z);
      palm.rotation.y = rng() * Math.PI * 2;
      g.add(palm);
    }

    // Plaza sandstone walkway from South Gate to the south oasis shoreline (stops cleanly before the pond)
    const roadLen = 27.5;
    const roadWidth = 4.4;
    const pathGeo = new THREE.PlaneGeometry(roadWidth, roadLen);
    const roadUv = pathGeo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < roadUv.count; i++) {
      roadUv.setY(i, roadUv.getY(i) * (roadLen / roadWidth));
    }
    pathGeo.rotateX(-Math.PI / 2);
    const mainRoad = new THREE.Mesh(pathGeo, this.mats.sandstone);
    mainRoad.position.set(0, 0.04, 18.25);
    mainRoad.receiveShadow = true;
    g.add(mainRoad);

    // 1. Six Physical Enterable Mud-Brick Shop Buildings + Interior Shopkeeper NPCs
    this.shopkeeperEntities = [];
    for (const shop of SHOP_BUILDINGS) {
      const y = getTerrainHeight(shop.x, shop.z);
      const sm = buildMudBrickShopMesh(shop, this.mats);
      sm.position.set(shop.x, y, shop.z);
      sm.rotation.y = shop.rotY;
      g.add(sm);

      // Station realistic shopkeeper NPC inside behind their counter
      const kp = getShopKeeperPosition(shop);
      const npcMesh = buildDetailedCharacterMesh({
        skinHex: '#b9865c',
        robeHex: shop.robeHex,
        accentHex: shop.accentHex,
        hairHex: '#201812',
        headwear: shop.id === 'antique_shop' || shop.id === 'backpack_shop' ? 'hood' : 'turban',
        detailLevel: 'high',
        mats: this.mats,
      });
      npcMesh.position.set(kp.x, kp.y, kp.z);
      npcMesh.rotation.y = kp.yaw;
      this.shopkeeperGroup.add(npcMesh);
      this.shopkeeperEntities.push({
        shopId: shop.id,
        name: shop.keeperName,
        role: shop.shortTitle,
        x: kp.x,
        z: kp.z,
        yaw: kp.yaw,
        mesh: npcMesh,
      });
    }

    // 2. Scattered Organic Mud-Brick Residential Houses around outer lanes
    for (const house of OASIS_HOUSES) {
      const y = getTerrainHeight(house.x, house.z);
      const hm = buildMudBrickHouseMesh(house, this.mats);
      hm.position.set(house.x, y, house.z);
      hm.rotation.y = house.rotY;
      g.add(hm);
    }

    // 3. Relocated Stone Town Square Well inside west public courtyard (COMPLETELY CLEAR of mainRoad!)
    const wy = getTerrainHeight(TOWN_SQUARE_WELL_POS.x, TOWN_SQUARE_WELL_POS.z);
    const well = new THREE.Group();
    well.position.set(TOWN_SQUARE_WELL_POS.x, wy, TOWN_SQUARE_WELL_POS.z);
    const apron = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.55, 0.14, 14), this.mats.sandstone);
    apron.position.y = 0.07;
    apron.receiveShadow = true;
    well.add(apron);
    const wRing = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.24, 1.0, 12), this.mats.sandstone);
    wRing.position.y = 0.56;
    wRing.castShadow = true;
    well.add(wRing);
    const wSurf = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.1, 12), this.mats.water);
    wSurf.position.y = 0.88;
    well.add(wSurf);
    g.add(well);

    // 4. Weathered Ancient Oasis Obelisk & Open Arch Pillars (no boxy perimeter wall)
    const oy = getTerrainHeight(0, -29);
    const ob = new THREE.Group();
    ob.position.set(0, oy, -29);
    const ped = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.05, 2.5), this.mats.sandstone);
    ped.position.y = 0.52;
    ped.castShadow = true;
    ob.add(ped);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.92, 6.2, 4), this.mats.sandstone);
    shaft.position.y = 4.1;
    shaft.rotation.y = Math.PI / 4;
    shaft.castShadow = true;
    ob.add(shaft);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.54, 1.15, 4), this.mats.gold);
    tip.position.y = 7.7;
    tip.rotation.y = Math.PI / 4;
    ob.add(tip);
    g.add(ob);

    // Open arch gate pillars matching static colliders
    for (const c of STATIC_WORLD_COLLIDERS) {
      if (c.id.startsWith('oasis_arch_')) {
        const w = c.maxX - c.minX;
        const h = c.maxY - c.minY;
        const d = c.maxZ - c.minZ;
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.mats.mudbrick);
        m.position.set((c.minX + c.maxX) * 0.5, c.minY + h * 0.5, (c.minZ + c.maxZ) * 0.5);
        m.castShadow = true;
        m.receiveShadow = true;
        g.add(m);
      }
    }
    const lintelGeo = new THREE.BoxGeometry(12.2, 0.72, 1.45);
    const nLin = new THREE.Mesh(lintelGeo, this.mats.wood);
    nLin.position.set(0, 5.45, -26);
    nLin.castShadow = true;
    g.add(nLin);
    const sLin = nLin.clone();
    sLin.position.set(0, 5.45, 32);
    g.add(sLin);

    // Traditional clay bread ovens, wooden carts, firewood & village props
    const ovenSpots: Array<[number, number]> = [[-22.5, -10.5], [22.2, -11.8], [-22.4, 4.5]];
    for (const [ox, oz] of ovenSpots) {
      const oy2 = getTerrainHeight(ox, oz);
      const oven = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.72, 1.1, 10), this.mats.mudbrick);
      oven.position.set(ox, oy2 + 0.55, oz);
      oven.castShadow = true;
      g.add(oven);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.2, 8), this.mats.soilWet);
      top.position.set(ox, oy2 + 1.12, oz);
      g.add(top);
    }

    // Warm nighttime bazaar lanterns lining the winding paths
    const lanternSpots: Array<[number, number]> = [
      [-8.5, -5], [8.5, -5], [-8.5, 9], [8.5, 9], [-5.2, -23], [5.2, -23],
    ];
    for (const [lx, lz] of lanternSpots) {
      const ly = getTerrainHeight(lx, lz);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 3.1, 6), this.mats.metal);
      post.position.set(lx, ly + 1.55, lz);
      g.add(post);
      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.22, 1),
        new THREE.MeshStandardMaterial({ color: '#ffcf7a', emissive: '#ffaa38', emissiveIntensity: 1.5, roughness: 0.2 }),
      );
      orb.position.set(lx, ly + 3.25, lz);
      g.add(orb);
      if (!this.isSoftwareGl && this.quality !== 'low') {
        const pt = new THREE.PointLight('#ffbe6b', 0.4, 24, 2);
        pt.position.set(lx, ly + 3.3, lz);
        g.add(pt);
        this.lanternLights.push(pt);
      }
    }

    // Attractive Great Oasis Lagoon: golden pebble rim, mossy boulders, footbridge, dock, lotus blooms & flowering oleanders
    const pebbleFloor = new THREE.Mesh(
      new THREE.RingGeometry(OASIS_POOL_CENTER.radius * 0.42, OASIS_POOL_CENTER.radius + 0.9, 36),
      new THREE.MeshStandardMaterial({ color: '#c4a872', roughness: 0.92, metalness: 0.0 }),
    );
    pebbleFloor.rotation.x = -Math.PI / 2;
    pebbleFloor.position.set(OASIS_POOL_CENTER.x, WATER_LEVEL - 0.82, OASIS_POOL_CENTER.z);
    pebbleFloor.receiveShadow = true;
    this.storyGroup.add(pebbleFloor);

    // Properly engineered arched timber & stone-abutment footbridge across the open south-central lagoon chord (well clear of Tool Shop & all stalls)
    const bridge = new THREE.Group();
    const bridgeZ = OASIS_POOL_CENTER.z + 11.4; // z = -0.6; chord inside r=13.5 is ±7.25m, well clear of Tool Shop (z=-17.6), General Store (x=15.8), Treasure Buyer (x=-15.5)
    const halfSpan = 8.4; // anchors solidly on dry grass banks past the shoreline radius (r≈14.2m)
    const archRise = 1.25;
    const deckWidth = 2.15;
    const leftBankY = getTerrainHeight(-halfSpan, bridgeZ);
    const rightBankY = getTerrainHeight(halfSpan, bridgeZ);
    const baseDeckY = Math.max(WATER_LEVEL + 0.34, Math.max(leftBankY, rightBankY) + 0.04);

    bridge.position.set(OASIS_POOL_CENTER.x, 0, bridgeZ);

    const archPointAt = (u: number): THREE.Vector3 => {
      const x = (u - 0.5) * 2 * halfSpan;
      const arch = Math.sin(u * Math.PI);
      const bankSlope = leftBankY * (1 - u) + rightBankY * u;
      const base = Math.max(WATER_LEVEL + 0.32, bankSlope + 0.04);
      const y = base * (1 - arch) + (baseDeckY + archRise) * arch;
      return new THREE.Vector3(x, y, 0);
    };

    // Carved stone masonry abutments seated solidly into the real ground & lagoon bed at both banks
    for (const side of [-1, 1]) {
      const endX = side * (halfSpan + 0.25);
      const gY = getTerrainHeight(endX, bridgeZ);
      const abutTop = Math.max(WATER_LEVEL + 0.34, gY + 0.06);
      const abutBot = Math.min(WATER_LEVEL - 1.35, gY - 0.6);
      const abutH = abutTop - abutBot;
      const abutment = new THREE.Mesh(new THREE.BoxGeometry(1.7, abutH, deckWidth + 0.55), this.mats.sandstone);
      abutment.position.set(endX, abutBot + abutH * 0.5, 0);
      abutment.castShadow = true;
      abutment.receiveShadow = true;
      bridge.add(abutment);

      // Flush stone approach ramp connecting shore grass cleanly onto the bridge edge
      const ramp = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.26, deckWidth + 0.35), this.mats.sandstone);
      ramp.position.set(endX + side * 1.15, Math.max(gY, WATER_LEVEL + 0.14) - 0.04, 0);
      ramp.rotation.z = side * -0.14;
      ramp.receiveShadow = true;
      bridge.add(ramp);
    }

    // Twin continuous curved timber arch stringer beams underneath the deck
    const leftRailPts: THREE.Vector3[] = [];
    const rightRailPts: THREE.Vector3[] = [];
    const centerPts: THREE.Vector3[] = [];
    for (let s = 0; s <= 24; s++) {
      const u = s / 24;
      const p = archPointAt(u);
      centerPts.push(p);
      leftRailPts.push(new THREE.Vector3(p.x, p.y + 0.94, -deckWidth * 0.48));
      rightRailPts.push(new THREE.Vector3(p.x, p.y + 0.94, deckWidth * 0.48));
    }
    for (const sz of [-deckWidth * 0.42, deckWidth * 0.42]) {
      const sCurve = new THREE.CatmullRomCurve3(centerPts.map((p) => new THREE.Vector3(p.x, p.y - 0.14, sz)));
      const stringer = new THREE.Mesh(new THREE.TubeGeometry(sCurve, 32, 0.11, 8, false), this.mats.wood);
      stringer.castShadow = true;
      stringer.receiveShadow = true;
      bridge.add(stringer);
    }

    // Continuous tight wooden deck planks properly aligned tangent to the arch curve (zero gaps, zero reversed tilt)
    const centerCurve = new THREE.CatmullRomCurve3(centerPts);
    const plankCount = 42;
    const plankGeo = new THREE.BoxGeometry(0.45, 0.1, deckWidth);
    for (let i = 0; i < plankCount; i++) {
      const u = (i + 0.5) / plankCount;
      const p = centerCurve.getPoint(u);
      const tan = centerCurve.getTangent(u);
      const plank = new THREE.Mesh(plankGeo, this.mats.wood);
      plank.position.set(p.x, p.y, 0);
      plank.rotation.z = Math.atan2(tan.y, tan.x);
      plank.castShadow = true;
      plank.receiveShadow = true;
      bridge.add(plank);
    }

    // Driven timber support pilings resting solidly into the lagoon bed + handrail posts, continuous curved rails & sagging mid ropes
    const postUs = [0.02, 0.18, 0.34, 0.5, 0.66, 0.82, 0.98];
    const ropeMat = new THREE.MeshStandardMaterial({ color: '#9c7d50', roughness: 0.95 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#c49844', metalness: 0.78, roughness: 0.32 });
    const lanternGlowMat = new THREE.MeshStandardMaterial({ color: '#ffe4a3', emissive: '#ffaa38', emissiveIntensity: 1.5, roughness: 0.18 });
    for (let pi = 0; pi < postUs.length; pi++) {
      const u = postUs[pi];
      const p = centerCurve.getPoint(u);
      for (const sz of [-deckWidth * 0.48, deckWidth * 0.48]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.088, 1.08, 8), this.mats.wood);
        post.position.set(p.x, p.y + 0.52, sz);
        post.castShadow = true;
        bridge.add(post);

        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.06, 8), brassMat);
        cap.position.set(p.x, p.y + 1.06, sz);
        bridge.add(cap);

        // Submerged piling extending firmly into the lagoon bed at interior spans
        if (pi >= 1 && pi <= postUs.length - 2) {
          const pileTop = p.y - 0.14;
          const pileBot = WATER_LEVEL - 1.3;
          const pileH = Math.max(0.5, pileTop - pileBot);
          const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, pileH, 8), this.mats.wood);
          piling.position.set(p.x, pileBot + pileH * 0.5, sz * 0.88);
          piling.castShadow = true;
          bridge.add(piling);
        }

        // Warm bronze lanterns atop the crest posts
        if (pi === 3) {
          const lPost = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.045, 0.48, 6), brassMat);
          lPost.position.set(p.x, p.y + 1.3, sz);
          bridge.add(lPost);
          const lGlass = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 1), lanternGlowMat);
          lGlass.position.set(p.x, p.y + 1.56, sz);
          bridge.add(lGlass);
        }
      }

      // Cross-tie beam beneath deck at support stations
      if (pi >= 1 && pi <= postUs.length - 2) {
        const tie = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, deckWidth + 0.12), this.mats.wood);
        tie.position.set(p.x, p.y - 0.24, 0);
        bridge.add(tie);
      }

      // Sagging mid-height rope between adjacent posts
      if (pi < postUs.length - 1) {
        const pNext = centerCurve.getPoint(postUs[pi + 1]);
        for (const sz of [-deckWidth * 0.48, deckWidth * 0.48]) {
          const rCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(p.x, p.y + 0.52, sz),
            new THREE.Vector3((p.x + pNext.x) * 0.5, (p.y + pNext.y) * 0.5 + 0.42, sz),
            new THREE.Vector3(pNext.x, pNext.y + 0.52, sz),
          ]);
          const rope = new THREE.Mesh(new THREE.TubeGeometry(rCurve, 10, 0.024, 6, false), ropeMat);
          bridge.add(rope);
        }
      }
    }

    // Continuous curved upper wooden handrails
    for (const rPts of [leftRailPts, rightRailPts]) {
      const hrCurve = new THREE.CatmullRomCurve3(rPts);
      const hr = new THREE.Mesh(new THREE.TubeGeometry(hrCurve, 32, 0.055, 8, false), this.mats.wood);
      hr.castShadow = true;
      bridge.add(hr);
    }

    this.storyGroup.add(bridge);

    // Small wooden dock on the west-south shore for dipping feet or mooring
    const dock = new THREE.Group();
    dock.position.set(OASIS_POOL_CENTER.x - OASIS_POOL_CENTER.radius + 0.4, WATER_LEVEL + 0.14, OASIS_POOL_CENTER.z + 2.5);
    dock.rotation.y = 0.22;
    const dockDeck = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.14, 1.9), this.mats.wood);
    dockDeck.castShadow = true;
    dockDeck.receiveShadow = true;
    dock.add(dockDeck);
    for (const [px, pz] of [[-1.6, -0.8], [-1.6, 0.8], [1.6, -0.8], [1.6, 0.8]]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.7, 7), this.mats.wood);
      p.position.set(px, -0.45, pz);
      dock.add(p);
    }
    const dockLantern = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.16, 1),
      new THREE.MeshStandardMaterial({ color: '#ffdd88', emissive: '#ffaa33', emissiveIntensity: 1.4 }),
    );
    dockLantern.position.set(1.6, 0.52, -0.8);
    dock.add(dockLantern);
    this.storyGroup.add(dock);

    // Floating lily pads with vibrant pink & ivory lotus blossoms
    const lotusColors = ['#f9a8d4', '#fbcfe8', '#fffbeb', '#f472b6'];
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2 + 0.17;
      const pr = OASIS_POOL_CENTER.radius * (0.36 + (i % 3) * 0.2);
      const lx = OASIS_POOL_CENTER.x + Math.cos(a) * pr;
      const lz = OASIS_POOL_CENTER.z + Math.sin(a) * pr;
      const lilyGrp = new THREE.Group();
      lilyGrp.position.set(lx, WATER_LEVEL + 0.04, lz);
      lilyGrp.name = 'lotus_pad';
      const pad = new THREE.Mesh(
        new THREE.CircleGeometry(0.32 + (i % 2) * 0.16, 10, 0, Math.PI * 1.82),
        this.mats.palmLeaf,
      );
      pad.rotation.x = -Math.PI / 2;
      pad.rotation.z = a;
      lilyGrp.add(pad);
      if (i % 2 === 0) {
        const flowerMat = new THREE.MeshStandardMaterial({ color: lotusColors[i % lotusColors.length], roughness: 0.45 });
        for (let p = 0; p < 5; p++) {
          const pa = (p / 5) * Math.PI * 2;
          const petal = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 4), flowerMat);
          petal.position.set(Math.cos(pa) * 0.08, 0.09, Math.sin(pa) * 0.08);
          petal.rotation.set(Math.sin(pa) * 0.55, pa, -Math.cos(pa) * 0.55);
          lilyGrp.add(petal);
        }
        const stamen = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), this.mats.gold);
        stamen.position.y = 0.09;
        lilyGrp.add(stamen);
      }
      this.storyGroup.add(lilyGrp);
      this.swayTargets.push(lilyGrp);
    }

    // Lush flowering oleander / bougainvillea shrubs & mossy boulders around oasis shoreline
    const bloomPalette = ['#e11d48', '#fb7185', '#f59e0b', '#fef3c7', '#c026d3'];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + 0.09;
      if (Math.abs(Math.cos(a)) < 0.34 && Math.sin(a) > 0.5) continue; // plaza path clear
      const sr = OASIS_POOL_CENTER.radius + 1.8 + (i % 2) * 1.1;
      const sx = OASIS_POOL_CENTER.x + Math.cos(a) * sr;
      const sz = OASIS_POOL_CENTER.z + Math.sin(a) * sr;
      const sy = getTerrainHeight(sx, sz);
      const shrub = new THREE.Group();
      shrub.position.set(sx, sy, sz);
      for (let k = 0; k < 3; k++) {
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45 + k * 0.08, 1), this.mats.palmLeaf);
        puff.position.set((k - 1) * 0.28, 0.35 + (k % 2) * 0.16, ((k + i) % 2 - 0.5) * 0.25);
        puff.castShadow = true;
        shrub.add(puff);
      }
      const bMat = new THREE.MeshStandardMaterial({ color: bloomPalette[i % bloomPalette.length], roughness: 0.6 });
      for (let b = 0; b < 5; b++) {
        const fl = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 5), bMat);
        fl.position.set(Math.cos(b * 1.3) * 0.45, 0.48 + (b % 2) * 0.2, Math.sin(b * 1.3) * 0.42);
        shrub.add(fl);
      }
      this.storyGroup.add(shrub);
      if (i % 3 === 0) {
        const rock = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.55 + (i % 2) * 0.22, 1),
          new THREE.MeshStandardMaterial({ color: '#6b7561', roughness: 0.88 }),
        );
        rock.position.set(sx - Math.cos(a) * 1.25, sy + 0.12, sz - Math.sin(a) * 1.25);
        rock.scale.set(1.2, 0.65, 1.1);
        rock.receiveShadow = true;
        this.storyGroup.add(rock);
      }
    }

    // Oasis reeds clustering cleanly along the water bank
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      if (Math.abs(Math.cos(a)) < 0.35 && Math.sin(a) > 0.5) continue; // keep plaza entrance clear
      const rr = OASIS_POOL_CENTER.radius + 0.55 + (i % 3) * 0.35;
      const rx = OASIS_POOL_CENTER.x + Math.cos(a) * rr;
      const rz = OASIS_POOL_CENTER.z + Math.sin(a) * rr;
      const reed = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.05, 1.45 + (i % 3) * 0.28, 5), this.mats.palmLeaf);
      reed.position.set(rx, getTerrainHeight(rx, rz) + 0.58, rz);
      this.storyGroup.add(reed);
      this.swayTargets.push(reed);
    }

    // Woven bazaar rugs, amphora clusters, spice barrels & wooden merchant carts near stalls
    const rugSpots: Array<[number, number, THREE.Material]> = [
      [-12, 14.5, this.mats.fabricCrimson],
      [12, 14.5, this.mats.fabricTeal],
      [-18, -10, this.mats.fabricSaffron],
      [18, -10, this.mats.fabricCrimson],
    ];
    for (const [rx, rz, rMat] of rugSpots) {
      const rug = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.05, 2.2), rMat);
      rug.position.set(rx, getTerrainHeight(rx, rz) + 0.04, rz);
      rug.receiveShadow = true;
      this.storyGroup.add(rug);
    }

    // Wooden merchant cart & abandoned pottery near Great Oasis road
    const cartSpots: Array<[number, number, number]> = [[-16, 22, 0.4], [18, 22, -0.55], [22, -46, 0.25]];
    for (const [cx, cz, rot] of cartSpots) {
      const cg = new THREE.Group();
      cg.position.set(cx, getTerrainHeight(cx, cz), cz);
      cg.rotation.y = rot;
      const bed = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.28, 2.4), this.mats.wood);
      bed.position.y = 0.72;
      bed.castShadow = true;
      cg.add(bed);
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.65, 0.85), this.mats.sandstone);
      crate.position.set(0, 1.18, -0.35);
      cg.add(crate);
      for (const sx of [-0.9, 0.9]) {
        const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.08, 6, 12), this.mats.wood);
        wheel.rotation.y = Math.PI / 2;
        wheel.position.set(sx, 0.52, 0);
        cg.add(wheel);
      }
      this.storyGroup.add(cg);
    }

    // Terracotta amphorae & barrels beside market halls
    for (const [ax, az] of [[-19, -9], [-18, -8.3], [19, -9], [14.5, 18.2], [-14.5, 18.2]] as Array<[number, number]>) {
      const y = getTerrainHeight(ax, az);
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.72, 10), this.mats.terracotta);
      pot.position.set(ax, y + 0.36, az);
      pot.castShadow = true;
      this.storyGroup.add(pot);
    }

    // Warm desert explorer campfires outside the North & West trails
    for (const [fx, fz] of [[-44, 15], [38, -32], [-18, 44]] as Array<[number, number]>) {
      const fy = getTerrainHeight(fx, fz);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.12, 6, 10), this.mats.rock);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(fx, fy + 0.08, fz);
      this.storyGroup.add(ring);
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.28, 0.78, 7),
        new THREE.MeshBasicMaterial({ color: '#ff9d2e', transparent: true, opacity: 0.88 }),
      );
      flame.position.set(fx, fy + 0.42, fz);
      flame.name = 'campfire_flame';
      this.storyGroup.add(flame);
      this.swayTargets.push(flame);
    }
  }

  private spawnInitialWildlifeAndPirates(): void {
    const speciesList = [
      'camel', 'gazelle', 'fox', 'tortoise', 'lizard', 'gecko', 'snake',
      'scorpion', 'eagle', 'vulture', 'owl', 'hare', 'rodent', 'beetle',
    ];
    const flyingSet = new Set(['bird', 'eagle', 'vulture', 'owl']);
    const rng = mulberry32(55123);
    for (let i = 0; i < 32; i++) {
      const sp = speciesList[i % speciesList.length];
      const isFlying = flyingSet.has(sp);
      let x = 0;
      let z = 0;
      // Pick safe habitat-appropriate spawn coordinates outside roads, water & buildings
      for (let attempt = 0; attempt < 18; attempt++) {
        const ang = rng() * Math.PI * 2;
        const nearOasis = sp === 'gazelle' || sp === 'fox' || sp === 'hare' || sp === 'gecko';
        const dist = isFlying
          ? 24 + rng() * 110
          : nearOasis
            ? 22 + rng() * 88
            : sp === 'camel'
              ? 46 + rng() * 92
              : 32 + rng() * 112;
        x = Math.cos(ang) * dist;
        z = Math.sin(ang) * dist;
        if (isFlying) break;
        if (isInWaterNavRestriction(x, z, 0.8) || isOnRoadOrClearway(x, z, 2.0)) continue;
        let blocked = false;
        for (const c of STATIC_WORLD_COLLIDERS) {
          if (x > c.minX - 1.2 && x < c.maxX + 1.2 && z > c.minZ - 1.2 && z < c.maxZ + 1.2) {
            blocked = true;
            break;
          }
        }
        if (!blocked) break;
      }
      const mesh = buildAnimalMesh({ speciesId: sp }, this.mats);
      // Realistic age/size variation: young (~0.72), adult (~1.0), elder (~1.12)
      const ageRoll = rng();
      const ageScale = ageRoll < 0.22 ? 0.72 + rng() * 0.08 : ageRoll > 0.84 ? 1.08 + rng() * 0.07 : 0.94 + rng() * 0.12;
      const girthVar = 0.96 + rng() * 0.08;
      mesh.scale.set(ageScale * girthVar, ageScale, ageScale);
      const altOffset = isFlying ? 7 + rng() * 9 : 0;
      mesh.userData.isFlying = isFlying;
      mesh.position.set(x, getTerrainHeight(x, z) + altOffset, z);
      this.wildlifeGroup.add(mesh);
      this.wildlife.push({
        speciesId: sp,
        x,
        z,
        vx: (rng() - 0.5) * 1.4,
        vz: (rng() - 0.5) * 1.4,
        timer: rng() * 3,
        phase: rng() * Math.PI * 2,
        altOffset,
        isFlying,
        ageScale,
        resting: !isFlying && rng() < 0.22,
        restTimer: 1.5 + rng() * 4.5,
        leapPhase: 0,
        stepDist: 0,
        callTimer: 10 + rng() * 18,
        mesh,
      });
    }

    // Spawn 4 realistic desert pirate patrols around the outer danger perimeter
    const pirateSpots: Array<[number, number]> = [
      [115, 78],
      [-118, -82],
      [148, -96],
      [-136, 98],
    ];
    pirateSpots.forEach(([px, pz], idx) => {
      const mesh = buildDetailedCharacterMesh({
        skinHex: '#a5724f',
        robeHex: '#5c1f1c',
        accentHex: '#d8a64f',
        hairHex: '#1b1410',
        headwear: 'turban',
        beardStyle: 'full',
        detailLevel: 'high',
        mats: this.mats,
      });
      const py = getTerrainHeight(px, pz);
      mesh.position.set(px, py, pz);
      this.pirateGroup.add(mesh);
      this.pirates.push({
        id: `pirate_${idx}`,
        x: px, y: py, z: pz,
        homeX: px, homeZ: pz,
        hp: 100, maxHp: 100,
        cooldown: 0, windup: 0,
        mesh,
      });
    });
  }

  /** Expansion 20: Living civilization crowd of animated inhabitants strolling Great Oasis City */
  private spawnLivingCrowd(): void {
    const count = this.quality === 'low' ? 16 : 34;
    const rng = mulberry32(88421);
    const skins = ['#c9936d', '#b8825b', '#9e6b47', '#ac7852', '#d2a37e'];
    const robes = ['#256b64', '#7d342b', '#c48a33', '#4f6d7a', '#6c5a44', '#3f523a', '#e0d3bc', '#3b3355'];
    const accents = ['#d8a64f', '#f5ecd9', '#e6c37a', '#944a32', '#2ea89c'];
    const hairs = ['#1e1916', '#2b1e16', '#3a2d24', '#8b8378'];
    const headStyles: Array<'turban' | 'brim' | 'hood' | 'circlet' | 'none'> = ['turban', 'hood', 'turban', 'brim', 'none', 'circlet'];
    const beards: Array<'none' | 'stubble' | 'full'> = ['none', 'stubble', 'full', 'none'];

    for (let i = 0; i < count; i++) {
      const sp = pickSafeLandPoint(0, 4, 10, 28, STATIC_WORLD_COLLIDERS, rng, true, 0.9);
      const tgt = pickSafeLandPoint(0, 4, 10, 28, STATIC_WORLD_COLLIDERS, rng, true, 0.9);
      const mesh = buildDetailedCharacterMesh({
        skinHex: skins[i % skins.length],
        robeHex: robes[Math.floor(rng() * robes.length)],
        accentHex: accents[Math.floor(rng() * accents.length)],
        hairHex: hairs[Math.floor(rng() * hairs.length)],
        headwear: headStyles[Math.floor(rng() * headStyles.length)],
        beardStyle: beards[Math.floor(rng() * beards.length)],
        ageGroup: i % 5 === 0 ? 'elder' : i % 3 === 0 ? 'young' : 'adult',
        jewellery: i % 4 === 0,
        detailLevel: i < 12 ? 'high' : 'low',
        mats: this.mats,
      });
      mesh.position.set(sp.x, getTerrainHeight(sp.x, sp.z), sp.z);
      this.crowdGroup.add(mesh);
      this.crowd.push({
        x: sp.x,
        z: sp.z,
        targetX: tgt.x,
        targetZ: tgt.z,
        speed: 1.3 + rng() * 1.1,
        pauseTimer: rng() * 3.5,
        phase: rng() * Math.PI * 2,
        blinkTimer: 1.5 + rng() * 4,
        stuckTimer: 0,
        lastProgressX: sp.x,
        lastProgressZ: sp.z,
        mesh,
      });
    }
  }

  /** Interactive movable rigid-body crates, barrels, clay amphorae & supply chests along plaza edges */
  private spawnDynamicProps(): void {
    const specs: Array<{ kind: DynamicPropBody['kind']; label: string; x: number; z: number; massKg: number; radius: number; height: number; rest: number; fric: number }> = [
      { kind: 'crate', label: 'Wooden Trade Crate', x: -7.2, z: 12.6, massKg: 18, radius: 0.44, height: 0.78, rest: 0.18, fric: 5.5 },
      { kind: 'crate', label: 'Supply Crate', x: 7.4, z: 13.0, massKg: 20, radius: 0.44, height: 0.78, rest: 0.18, fric: 5.5 },
      { kind: 'amphora', label: 'Clay Amphora Jar', x: -8.6, z: 14.2, massKg: 8, radius: 0.28, height: 0.72, rest: 0.12, fric: 6.2 },
      { kind: 'amphora', label: 'Painted Clay Vessel', x: 8.8, z: 11.4, massKg: 9, radius: 0.28, height: 0.72, rest: 0.12, fric: 6.2 },
      { kind: 'barrel', label: 'Heavy Spice Barrel', x: -6.8, z: -2.4, massKg: 42, radius: 0.42, height: 0.96, rest: 0.16, fric: 6.4 },
      { kind: 'barrel', label: 'Water Cask Barrel', x: 8.2, z: -2.8, massKg: 46, radius: 0.42, height: 0.96, rest: 0.16, fric: 6.4 },
      { kind: 'chest', label: 'Iron-Bound Chest', x: -12.6, z: 18.8, massKg: 85, radius: 0.56, height: 0.68, rest: 0.1, fric: 7.5 },
      { kind: 'crate', label: 'Merchant Parcel Box', x: 10.6, z: 18.2, massKg: 16, radius: 0.4, height: 0.68, rest: 0.2, fric: 5.2 },
      { kind: 'amphora', label: 'Olive Oil Amphora', x: -11.4, z: 22.8, massKg: 10, radius: 0.28, height: 0.74, rest: 0.12, fric: 6.0 },
      { kind: 'barrel', label: 'Provision Barrel', x: 9.8, z: 21.6, massKg: 38, radius: 0.4, height: 0.92, rest: 0.16, fric: 6.2 },
    ];
    for (let i = 0; i < specs.length; i++) {
      const s = specs[i];
      if (!validateWorldPropPlacement(s.x, s.z, s.radius, STATIC_WORLD_COLLIDERS).valid) continue;
      const g = new THREE.Group();
      if (s.kind === 'crate') {
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.72, 0.76), this.mats.wood);
        box.position.y = 0.36;
        box.castShadow = true;
        box.receiveShadow = true;
        const band = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.1, 0.8), this.mats.metal);
        band.position.y = 0.36;
        g.add(box, band);
      } else if (s.kind === 'barrel') {
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.92, 12), this.mats.wood);
        cyl.position.y = 0.46;
        cyl.castShadow = true;
        cyl.receiveShadow = true;
        const h1 = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.08, 12), this.mats.metal);
        h1.position.y = 0.22;
        const h2 = h1.clone();
        h2.position.y = 0.72;
        g.add(cyl, h1, h2);
      } else if (s.kind === 'amphora') {
        const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.56, 10), this.mats.terracotta);
        pot.position.y = 0.28;
        pot.castShadow = true;
        const belly = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), this.mats.terracotta);
        belly.position.y = 0.3;
        belly.scale.y = 1.2;
        const lip = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.12, 0.16, 10), this.mats.sandstone);
        lip.position.y = 0.62;
        g.add(pot, belly, lip);
      } else {
        const base = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.46, 0.68), this.mats.wood);
        base.position.y = 0.23;
        base.castShadow = true;
        const lid = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.2, 0.72), this.mats.metal);
        lid.position.y = 0.56;
        g.add(base, lid);
      }
      const gy = getTerrainHeight(s.x, s.z);
      g.position.set(s.x, gy, s.z);
      this.dynamicPropGroup.add(g);
      const bodyObj: DynamicPropBody = {
        id: `dyn_${i}_${s.kind}`,
        label: s.label,
        kind: s.kind,
        x: s.x,
        y: gy,
        z: s.z,
        vx: 0,
        vy: 0,
        vz: 0,
        radius: s.radius,
        height: s.height,
        massKg: s.massKg,
        restitution: s.rest,
        friction: s.fric,
        rotY: (i * 0.7) % (Math.PI * 2),
        tiltX: 0,
        tiltZ: 0,
        carried: false,
        sleeping: true,
      };
      this.dynamicBodies.push(bodyObj);
      this.dynamicProps.push({
        body: bodyObj,
        mesh: g,
      });
    }
  }

  /** Expansion 21–23: All Discoverable Open-World & 6 Rare Legendary Wandering NPCs */
  private spawnDiscoverableNpcs(): void {
    for (const def of DISCOVERABLE_NPCS) {
      // Ensure no NPC ever spawns inside water!
      const safe = clampOutsideWater(def.x, def.z, 1.4, false);
      const mesh = buildDetailedCharacterMesh({
        skinHex: def.skinHex,
        robeHex: def.robeHex,
        accentHex: def.accentHex,
        hairHex: def.hairHex,
        eyeHex: def.eyeHex,
        headwear: def.headwear,
        beardStyle: def.beardStyle,
        ageGroup: def.ageGroup,
        jewellery: def.jewellery,
        rare: def.rare,
        detailLevel: 'high',
        mats: this.mats,
      });
      const y = getTerrainHeight(safe.x, safe.z);
      mesh.position.set(safe.x, y, safe.z);
      this.npcGroup.add(mesh);
      this.npcEntities.push({
        def,
        x: safe.x,
        z: safe.z,
        targetX: safe.x,
        targetZ: safe.z,
        pauseTimer: 1.5 + Math.random() * 2.5,
        phase: Math.random() * Math.PI * 2,
        blinkTimer: 2 + Math.random() * 3,
        stuckTimer: 0,
        lastProgressX: safe.x,
        lastProgressZ: safe.z,
        talking: false,
        mesh,
      });
    }
  }

  /** Secret Underground Civilization Entrances with shimmering waterfall veils */
  private spawnUndergroundPortals(): void {
    const colors = ['#38bdf8', '#d8a64f', '#2ea89c', '#a78bfa'];
    UNDERGROUND_CIVILIZATIONS.forEach((site, idx) => {
      const mesh = buildUndergroundPortalMesh(this.mats, colors[idx % colors.length]);
      mesh.position.set(site.entranceX, getTerrainHeight(site.entranceX, site.entranceZ), site.entranceZ);
      this.portalGroup.add(mesh);
    });
  }

  /** 3 Multi-Phase Ancient Guardian Bosses */
  private spawnGuardianBosses(): void {
    for (const b of GUARDIAN_BOSSES) {
      const mesh = buildGuardianBossMesh(b.colorHex, b.accentHex, this.mats);
      mesh.position.set(b.x, getTerrainHeight(b.x, b.z), b.z);
      this.bossGroup.add(mesh);
      this.bossMeshes.set(b.id, mesh);
    }
  }

  /** Visible 3D architectural monuments for Master Spec Landmarks */
  private spawnMasterLandmarks(): void {
    const stoneMat = this.mats.sandstone;
    const brassMat = this.mats.gold;
    const leafMat = this.mats.palmLeaf;
    const woodMat = this.mats.wood;
    for (const lm of MASTER_LANDMARKS) {
      const g = new THREE.Group();
      const y = getTerrainHeight(lm.x, lm.z);
      g.position.set(lm.x, y, lm.z);

      const accent = new THREE.MeshStandardMaterial({
        color: lm.colorHex,
        emissive: lm.colorHex,
        emissiveIntensity: 0.45,
        roughness: 0.35,
        metalness: 0.45,
      });

      if (lm.kind === 'observatory') {
        const base = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 2.8, 12), stoneMat);
        base.position.y = 1.4;
        const dome = new THREE.Mesh(new THREE.SphereGeometry(3.1, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), brassMat);
        dome.position.y = 2.8;
        const ring = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.12, 8, 24), accent);
        ring.position.y = 6.2;
        ring.rotation.x = Math.PI / 3;
        g.add(base, dome, ring);
      } else if (lm.kind === 'railway') {
        const p1 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 5.2, 1.4), stoneMat);
        p1.position.set(-2.6, 2.6, 0);
        const p2 = p1.clone();
        p2.position.x = 2.6;
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.2, 1.6), stoneMat);
        lintel.position.y = 5.4;
        const rail1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.15, 10), brassMat);
        rail1.position.set(-0.9, 0.12, 0);
        const rail2 = rail1.clone();
        rail2.position.x = 0.9;
        g.add(p1, p2, lintel, rail1, rail2);
      } else if (lm.kind === 'shipwreck') {
        const hull = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.6, 9.2), woodMat);
        hull.position.y = 1.1;
        hull.rotation.z = 0.28;
        hull.rotation.x = -0.14;
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 6.2, 8), woodMat);
        mast.position.set(0.3, 4.1, -0.5);
        mast.rotation.z = 0.24;
        g.add(hull, mast);
      } else if (lm.kind === 'botanical_garden' || lm.kind === 'hidden_jungle') {
        for (let i = 0; i < 4; i++) {
          const ang = (i / 4) * Math.PI * 2;
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 3.4, 8), woodMat);
          post.position.set(Math.cos(ang) * 2.8, 1.7, Math.sin(ang) * 2.8);
          g.add(post);
        }
        const canopy = new THREE.Mesh(new THREE.ConeGeometry(4.2, 2.2, 8), leafMat);
        canopy.position.y = 4.2;
        const pond = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.0, 0.12, 16), accent);
        pond.position.y = 0.08;
        g.add(canopy, pond);
      } else {
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.4, 3.8), stoneMat);
        plinth.position.y = 0.7;
        const obelisk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.95, 5.4, 4), stoneMat);
        obelisk.position.y = 4.0;
        const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.65), accent);
        cap.position.y = 7.4;
        g.add(plinth, obelisk, cap);
      }

      const beacon = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.45, 16, 8, 1, true),
        new THREE.MeshBasicMaterial({ color: lm.colorHex, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }),
      );
      beacon.position.y = 8;
      g.add(beacon);

      if (lm.kind === 'observatory') {
        this.landmarkColliders.push(buildOrientedAABB(`lm_${lm.id}_base`, lm.x, y - 0.5, lm.z, 6.4, 6.5, 6.4, 0, 'world', true, undefined, undefined, lm.name));
      } else if (lm.kind === 'railway') {
        this.landmarkColliders.push(buildOrientedAABB(`lm_${lm.id}_p1`, lm.x - 2.6, y - 0.5, lm.z, 1.3, 5.8, 1.6, 0, 'world', true, undefined, undefined, lm.name));
        this.landmarkColliders.push(buildOrientedAABB(`lm_${lm.id}_p2`, lm.x + 2.6, y - 0.5, lm.z, 1.3, 5.8, 1.6, 0, 'world', true, undefined, undefined, lm.name));
      } else if (lm.kind === 'shipwreck') {
        this.landmarkColliders.push(buildOrientedAABB(`lm_${lm.id}_hull`, lm.x, y - 0.5, lm.z, 4.0, 3.6, 9.2, 0, 'world', true, undefined, undefined, lm.name));
      } else if (lm.kind === 'botanical_garden' || lm.kind === 'hidden_jungle') {
        for (let i = 0; i < 4; i++) {
          const ang = (i / 4) * Math.PI * 2;
          this.landmarkColliders.push(buildOrientedAABB(`lm_${lm.id}_post_${i}`, lm.x + Math.cos(ang) * 2.8, y - 0.5, lm.z + Math.sin(ang) * 2.8, 0.55, 3.8, 0.55, 0, 'prop', true, undefined, undefined, lm.name));
        }
      } else {
        this.landmarkColliders.push(buildOrientedAABB(`lm_${lm.id}_plinth`, lm.x, y - 0.5, lm.z, 3.9, 6.8, 3.9, 0, 'world', true, undefined, undefined, lm.name));
      }

      this.landmarkGroup.add(g);
    }
  }

  public triggerPhoto(): void {
    let best: { subject: string; kind: 'wildlife' | 'landmark' | 'npc' | 'artifact'; dist: number } = {
      subject: `${getRegionAt(this.px, this.pz).name} Horizon`,
      kind: 'landmark',
      dist: 999,
    };
    for (const w of this.wildlife) {
      const d = Math.hypot(w.x - this.px, w.z - this.pz);
      if (d < 28 && d < best.dist) best = { subject: 'Desert Wildlife Herd', kind: 'wildlife', dist: d };
    }
    for (const n of this.npcEntities) {
      const d = Math.hypot(n.x - this.px, n.z - this.pz);
      if (d < 16 && d < best.dist) best = { subject: n.def.name, kind: 'npc', dist: d };
    }
    for (const lm of MASTER_LANDMARKS) {
      const d = Math.hypot(lm.x - this.px, lm.z - this.pz);
      if (d < 34 && d < best.dist) best = { subject: lm.name, kind: 'landmark', dist: d };
    }
    this.cb.onTakePhoto(best.subject, best.kind);
    desertAudio.playCoin();
  }

  /** Chunk-based streaming of 500x500m terrain chunks with GPU-instanced rocks & vegetation */
  private streamChunksAround(wx: number, wz: number): void {
    const ccx = Math.round(wx / CHUNK_SIZE);
    const ccz = Math.round(wz / CHUNK_SIZE);
    const keep = new Set<string>();

    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const cx = ccx + dx;
        const cz = ccz + dz;
        const key = `${cx}_${cz}`;
        keep.add(key);
        if (!this.loadedChunks.has(key)) {
          const chunkObj = this.buildChunkMesh(cx, cz);
          this.loadedChunks.set(key, chunkObj);
          this.terrainGroup.add(chunkObj);
        }
      }
    }

    for (const [key, grp] of this.loadedChunks.entries()) {
      if (!keep.has(key)) {
        this.terrainGroup.remove(grp);
        const terr = this.chunkTerrains.get(key);
        if (terr) {
          terr.mesh.geometry?.dispose();
          this.chunkTerrains.delete(key);
        }
        grp.traverse((child) => {
          if ((child instanceof THREE.Mesh || child instanceof THREE.InstancedMesh) && child.userData.disposeOnUnload) {
            child.geometry?.dispose();
          }
        });
        this.loadedChunks.delete(key);
      }
    }
  }

  private buildChunkMesh(cx: number, cz: number): THREE.Group {
    const g = new THREE.Group();
    const ox = cx * CHUNK_SIZE;
    const oz = cz * CHUNK_SIZE;
    const segs = this.quality === 'low' ? 40 : this.quality === 'medium' ? 52 : 64;
    const geo = new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const lz = pos.getZ(i);
      const wx = ox + lx;
      const wz = oz + lz;
      const h = getTerrainHeight(wx, wz);
      pos.setY(i, h);
      const region = getRegionAt(wx, wz);
      _tmpColor.set(region.groundColor);
      // Oasis lush green bank tint near pool
      const dPool = Math.hypot(wx - OASIS_POOL_CENTER.x, wz - OASIS_POOL_CENTER.z);
      if (dPool < OASIS_POOL_CENTER.radius + 10) {
        const blend = Math.max(0, 1 - Math.max(0, dPool - OASIS_POOL_CENTER.radius) / 10);
        _tmpColor.lerp(new THREE.Color('#4f8249'), blend * 0.65);
      } else {
        const slopeTint = Math.min(1, Math.max(0, h / 18));
        _tmpColor.lerp(new THREE.Color(region.accentColor), slopeTint * 0.25);
      }
      cols[i * 3] = _tmpColor.r;
      cols[i * 3 + 1] = _tmpColor.g;
      cols[i * 3 + 2] = _tmpColor.b;
    }
    const baseY = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) baseY[i] = pos.getY(i);
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.computeVertexNormals();

    const terrain = new THREE.Mesh(geo, this.mats.sand);
    terrain.position.set(ox, 0, oz);
    terrain.receiveShadow = true;
    g.add(terrain);
    const chunkKey = `${cx}_${cz}`;
    this.chunkTerrains.set(chunkKey, { ox, oz, segs, mesh: terrain, baseY, baseCol: cols.slice() });
    this.recarveChunkTerrain(chunkKey);

    // GPU-Instanced rocks & desert boulders (varied organic clusters)
    const seed = Math.floor(hash2D(cx + 300, cz + 300, 7711) * 1e9);
    const rng = mulberry32(seed);
    const rockCount = this.quality === 'low' ? 24 : 52;
    const rockGeo = new THREE.DodecahedronGeometry(1.1, 0);
    const rockInst = new THREE.InstancedMesh(rockGeo, this.mats.rock, rockCount);
    rockInst.receiveShadow = true;
    for (let i = 0; i < rockCount; i++) {
      const rx = ox + (rng() - 0.5) * (CHUNK_SIZE - 16);
      const rz = oz + (rng() - 0.5) * (CHUNK_SIZE - 16);
      if (
        Math.hypot(rx, rz) < 52
        || (Math.abs(rx) < 7 && Math.abs(rz) < 90)
        || isInsidePathClearance(rx, rz, 2.8, 3.4)
      ) {
        _tmpScale.setScalar(0.001);
        _tmpMat.compose(_tmpVec.set(0, -50, 0), _tmpQuat.identity(), _tmpScale);
        rockInst.setMatrixAt(i, _tmpMat);
        continue;
      }
      const ry = getTerrainHeight(rx, rz);
      const s = 0.35 + rng() * 2.2;
      _tmpVec.set(rx, ry + s * 0.22, rz);
      _tmpQuat.setFromEuler(new THREE.Euler(rng() * 0.5, rng() * Math.PI * 2, rng() * 0.5));
      _tmpScale.set(s * (0.8 + rng() * 0.5), s * (0.5 + rng() * 0.45), s * (0.8 + rng() * 0.5));
      _tmpMat.compose(_tmpVec, _tmpQuat, _tmpScale);
      rockInst.setMatrixAt(i, _tmpMat);
    }
    rockInst.userData.disposeOnUnload = true;
    rockInst.instanceMatrix.needsUpdate = true;
    rockInst.computeBoundingSphere();
    g.add(rockInst);

    // Lazily build shared realistic GPU-instanced desert vegetation assets + 30 DISTINCT dead-bush variants!
    if (!this.sharedVegGeos || !this.sharedVegMats) {
      this.sharedVegGeos = {
        cactus: buildSaguaroGeometry(),
        dryBush: buildDryBushGeometry(),
        deadTree: buildDeadTreeGeometry(),
        fallenLog: buildFallenLogGeometry(),
      };
      this.sharedVegMats = {
        cactus: new THREE.MeshStandardMaterial({ color: '#4d6f44', bumpMap: this.mats.barkBump, bumpScale: 0.06, roughness: 0.88, metalness: 0.02 }),
        dryBush: new THREE.MeshStandardMaterial({ color: '#7d6e46', bumpMap: this.mats.barkBump, bumpScale: 0.1, roughness: 0.96, metalness: 0.0 }),
        deadWood: new THREE.MeshStandardMaterial({ color: '#7c6a56', bumpMap: this.mats.barkBump, bumpScale: 0.12, roughness: 0.95, metalness: 0.0 }),
      };
    }
    if (!this.deadBushVariants) {
      this.deadBushVariants = createDeadVegetationLibrary(this.mats.barkBump);
    }

    const isClearFromTown = (x: number, z: number, minTownR: number) => {
      if (
        Math.hypot(x, z) < minTownR
        || (Math.abs(x) < 6.5 && Math.abs(z) < 68)
        || Math.hypot(x - OASIS_POOL_CENTER.x, z - OASIS_POOL_CENTER.z) < OASIS_POOL_CENTER.radius + 7
        || isInsidePathClearance(x, z, 2.0, 3.4)
      ) return true;
      for (const mon of ANCIENT_MONUMENTS) {
        if (Math.hypot(x - mon.x, z - mon.z) < mon.radius + 4) return true;
      }
      return false;
    };

    // 1. All 30 distinct procedural dead-bush & dry desert vegetation variants GPU-instanced across the chunk!
    const perVariant = this.quality === 'low' ? 2 : this.quality === 'medium' ? 4 : this.quality === 'high' ? 6 : 8;
    for (let v = 0; v < this.deadBushVariants.length; v++) {
      const variant = this.deadBushVariants[v];
      const inst = new THREE.InstancedMesh(variant.geometry, variant.material, perVariant);
      inst.receiveShadow = true;
      inst.castShadow = !this.isSoftwareGl && this.quality !== 'low' && v < 12;
      let placed = 0;
      for (let i = 0; i < perVariant; i++) {
        const bx = ox + (rng() - 0.5) * (CHUNK_SIZE - 12);
        const bz = oz + (rng() - 0.5) * (CHUNK_SIZE - 12);
        if (isClearFromTown(bx, bz, 36)) {
          _tmpMat.makeScale(0.001, 0.001, 0.001);
          inst.setMatrixAt(i, _tmpMat);
          continue;
        }
        const by = getTerrainHeight(bx, bz);
        // Slightly sparser on steep rocky peaks, richer along gentle dunes & flats
        const elevFactor = Math.max(0.65, 1.15 - Math.abs(by) * 0.02);
        const s = (0.68 + rng() * 0.92) * elevFactor;
        _tmpVec.set(bx, by - 0.04, bz);
        _tmpQuat.setFromEuler(new THREE.Euler((rng() - 0.5) * 0.08, rng() * Math.PI * 2, (rng() - 0.5) * 0.08));
        _tmpScale.set(s * (0.85 + rng() * 0.35), s * (0.8 + rng() * 0.4), s * (0.85 + rng() * 0.35));
        _tmpMat.compose(_tmpVec, _tmpQuat, _tmpScale);
        inst.setMatrixAt(i, _tmpMat);
        placed++;
      }
      if (placed > 0) {
        inst.instanceMatrix.needsUpdate = true;
        inst.computeBoundingSphere();
        g.add(inst);
      }
    }

    // 2. Multi-arm Saguaro cacti dotting the desert landscape
    const cactusCount = this.quality === 'low' ? 22 : this.quality === 'medium' ? 42 : 60;
    const cactusInst = new THREE.InstancedMesh(this.sharedVegGeos.cactus, this.sharedVegMats.cactus, cactusCount);
    cactusInst.castShadow = !this.isSoftwareGl && this.quality !== 'low';
    cactusInst.receiveShadow = true;
    for (let i = 0; i < cactusCount; i++) {
      const kx = ox + (rng() - 0.5) * (CHUNK_SIZE - 16);
      const kz = oz + (rng() - 0.5) * (CHUNK_SIZE - 16);
      if (isClearFromTown(kx, kz, 40)) {
        _tmpMat.makeScale(0.001, 0.001, 0.001);
        cactusInst.setMatrixAt(i, _tmpMat);
        continue;
      }
      const ky = getTerrainHeight(kx, kz);
      const s = 0.7 + rng() * 1.15;
      _tmpVec.set(kx, ky - 0.06, kz);
      _tmpQuat.setFromEuler(new THREE.Euler((rng() - 0.5) * 0.08, rng() * Math.PI * 2, (rng() - 0.5) * 0.08));
      _tmpScale.set(s, s * (0.85 + rng() * 0.45), s);
      _tmpMat.compose(_tmpVec, _tmpQuat, _tmpScale);
      cactusInst.setMatrixAt(i, _tmpMat);
    }
    cactusInst.instanceMatrix.needsUpdate = true;
    cactusInst.computeBoundingSphere();
    g.add(cactusInst);

    // 3. Gnarled leafless dead desert trees
    const deadCount = this.quality === 'low' ? 10 : this.quality === 'medium' ? 20 : 30;
    const deadInst = new THREE.InstancedMesh(this.sharedVegGeos.deadTree, this.sharedVegMats.deadWood, deadCount);
    deadInst.castShadow = !this.isSoftwareGl && this.quality !== 'low';
    deadInst.receiveShadow = true;
    for (let i = 0; i < deadCount; i++) {
      const tx = ox + (rng() - 0.5) * (CHUNK_SIZE - 18);
      const tz = oz + (rng() - 0.5) * (CHUNK_SIZE - 18);
      if (isClearFromTown(tx, tz, 44)) {
        _tmpMat.makeScale(0.001, 0.001, 0.001);
        deadInst.setMatrixAt(i, _tmpMat);
        continue;
      }
      const ty = getTerrainHeight(tx, tz);
      const s = 0.8 + rng() * 1.25;
      _tmpVec.set(tx, ty - 0.08, tz);
      _tmpQuat.setFromEuler(new THREE.Euler((rng() - 0.5) * 0.14, rng() * Math.PI * 2, (rng() - 0.5) * 0.14));
      _tmpScale.set(s, s, s);
      _tmpMat.compose(_tmpVec, _tmpQuat, _tmpScale);
      deadInst.setMatrixAt(i, _tmpMat);
    }
    deadInst.instanceMatrix.needsUpdate = true;
    deadInst.computeBoundingSphere();
    g.add(deadInst);

    // 4. Sun-bleached fallen dead logs & dry desert branches
    const logCount = this.quality === 'low' ? 10 : 24;
    const logInst = new THREE.InstancedMesh(this.sharedVegGeos.fallenLog, this.sharedVegMats.deadWood, logCount);
    logInst.receiveShadow = true;
    for (let i = 0; i < logCount; i++) {
      const lx = ox + (rng() - 0.5) * (CHUNK_SIZE - 16);
      const lz = oz + (rng() - 0.5) * (CHUNK_SIZE - 16);
      if (isClearFromTown(lx, lz, 38)) {
        _tmpMat.makeScale(0.001, 0.001, 0.001);
        logInst.setMatrixAt(i, _tmpMat);
        continue;
      }
      const ly = getTerrainHeight(lx, lz);
      const s = 0.65 + rng() * 0.9;
      _tmpVec.set(lx, ly + 0.02, lz);
      _tmpQuat.setFromEuler(new THREE.Euler((rng() - 0.5) * 0.1, rng() * Math.PI * 2, (rng() - 0.5) * 0.1));
      _tmpScale.set(s, s, s);
      _tmpMat.compose(_tmpVec, _tmpQuat, _tmpScale);
      logInst.setMatrixAt(i, _tmpMat);
    }
    logInst.instanceMatrix.needsUpdate = true;
    logInst.computeBoundingSphere();
    g.add(logInst);

    // GPU-Instanced small pebbles & broken sandstone debris so zero empty flat sand stretches exist
    const debrisCount = this.quality === 'low' ? 28 : 68;
    const debrisGeo = new THREE.BoxGeometry(0.45, 0.22, 0.38);
    const debrisInst = new THREE.InstancedMesh(debrisGeo, this.mats.sandstone, debrisCount);
    for (let i = 0; i < debrisCount; i++) {
      const dx = ox + (rng() - 0.5) * (CHUNK_SIZE - 14);
      const dz = oz + (rng() - 0.5) * (CHUNK_SIZE - 14);
      if (Math.hypot(dx, dz) < 34 || isInsidePathClearance(dx, dz, 1.0, 3.0)) {
        _tmpMat.makeScale(0.001, 0.001, 0.001);
        debrisInst.setMatrixAt(i, _tmpMat);
        continue;
      }
      const dy = getTerrainHeight(dx, dz);
      const s = 0.5 + rng() * 1.3;
      _tmpVec.set(dx, dy + 0.06, dz);
      _tmpQuat.setFromEuler(new THREE.Euler(rng() * 0.3, rng() * Math.PI * 2, rng() * 0.3));
      _tmpScale.set(s, s * 0.65, s);
      _tmpMat.compose(_tmpVec, _tmpQuat, _tmpScale);
      debrisInst.setMatrixAt(i, _tmpMat);
    }
    debrisInst.instanceMatrix.needsUpdate = true;
    debrisInst.computeBoundingSphere();
    g.add(debrisInst);

    // Marked excavation sites intentionally removed — hidden treasures lie organically beneath the sand everywhere!

    // Small atmospheric desert ruin pillars per chunk (strictly clear of all trails & roads)
    if (cx === 0 && cz === 0) {
      const ruinSpots: Array<[number, number]> = [[68, -52], [-66, -48], [94, 14]];
      for (const [rawRx, rawRz] of ruinSpots) {
        const safe = relocateOutsidePath(rawRx, rawRz, 1.4, 4.5, 48);
        if (isInsidePathClearance(safe.x, safe.z, 1.4, 3.5)) continue;
        const ry = getTerrainHeight(safe.x, safe.z);
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 4.2, 8), this.mats.sandstone);
        col.position.set(safe.x, ry + 2.1, safe.z);
        col.rotation.z = (safe.x > 0 ? 0.08 : -0.1);
        col.castShadow = true;
        g.add(col);
        this.landmarkColliders.push(buildOrientedAABB(`ruin_col_${rawRx}_${rawRz}`, safe.x, ry - 0.4, safe.z, 1.35, 4.4, 1.35, 0, 'world', true, undefined, undefined, 'Ancient Ruin Pillar'));
      }
    }

    return g;
  }

  private spawnAncientMonuments(): void {
    this.monumentColliders = buildMonumentColliders();
    for (const def of ANCIENT_MONUMENTS) {
      const m = buildMonumentMesh(def, this.mats);
      this.monumentGroup.add(m);
      this.monumentMeshes.set(def.id, m);
      m.traverse((child) => {
        if (child.name === 'monument_flame' || child.name === 'monument_relic') {
          this.swayTargets.push(child);
        }
      });
    }
    const smallRuins = buildSmallAncientStructuresGroup(this.mats, this.quality === 'low');
    this.monumentGroup.add(smallRuins);
  }

  /** Visibly toggle repaired pillars, friezes & gilded sanctum crown on a live 3D monument */
  public setMonumentRestoredStages(monumentId: string, stages: string[]): void {
    const grp = this.monumentMeshes.get(monumentId);
    if (!grp) return;
    const pillars = grp.getObjectByName('restore_pillars');
    const frieze = grp.getObjectByName('restore_frieze');
    const sanctum = grp.getObjectByName('restore_sanctum');
    if (pillars) pillars.visible = stages.includes('pillars');
    if (frieze) frieze.visible = stages.includes('frieze');
    if (sanctum) sanctum.visible = stages.includes('sanctum');
  }

  /** Run live Box3 terrain grounding audit & safe auto-repair across world groups */
  public runPlacementAudit(autoRepair = true): PlacementAuditReport {
    return runLiveWorldPlacementAudit(
      [this.furnitureGroup, this.dynamicPropGroup],
      autoRepair,
    );
  }

  /** Honest world-scale content validation summary separating authored meshes, procedural configs & loaded objects */
  public getWorldScaleReport(): ContentValidationReport {
    return getContentValidationReport(
      this.scene.children.length + this.monumentMeshes.size + this.wildlife.length + this.crowd.length + this.furnitureItems.length,
      this.profile?.discoveredLandmarks?.length || 0,
    );
  }

  public setControlPreferences(prefs: ControlPreferences): void {
    this.controlPrefs = {
      ...prefs,
      bindings: { ...DEFAULT_CONTROL_PREFS.bindings, ...prefs.bindings },
    };
  }

  /** Exact rendered sand-dune surface height via bilinear lookup of the active chunk mesh (prevents feet/camera clipping into curved dune triangles!) */
  private getVisualTerrainHeight(wx: number, wz: number): number {
    const cx = Math.round(wx / CHUNK_SIZE);
    const cz = Math.round(wz / CHUNK_SIZE);
    const entry = this.chunkTerrains.get(`${cx}_${cz}`);
    if (!entry) return getTerrainHeight(wx, wz);
    const { ox, oz, segs, mesh } = entry;
    const cellSize = CHUNK_SIZE / segs;
    const fx = (wx - (ox - CHUNK_SIZE * 0.5)) / cellSize;
    const fz = (wz - (oz - CHUNK_SIZE * 0.5)) / cellSize;
    if (fx < 0 || fz < 0 || fx >= segs || fz >= segs) return getTerrainHeight(wx, wz);
    const ix = Math.floor(fx);
    const iz = Math.floor(fz);
    const tx = fx - ix;
    const tz = fz - iz;
    const pos = mesh.geometry.attributes.position as THREE.BufferAttribute;
    const row = segs + 1;
    const y00 = pos.getY(iz * row + ix);
    const y10 = pos.getY(iz * row + ix + 1);
    const y01 = pos.getY((iz + 1) * row + ix);
    const y11 = pos.getY((iz + 1) * row + ix + 1);
    // Match PlaneGeometry diagonal triangulation cleanly
    if (tx + tz <= 1) {
      return y00 + tx * (y10 - y00) + tz * (y01 - y00);
    }
    return y11 + (1 - tx) * (y01 - y11) + (1 - tz) * (y10 - y11);
  }

  private getActiveColliders(): WorldBoxCollider[] {
    const out: WorldBoxCollider[] = [
      ...STATIC_WORLD_COLLIDERS,
      ...this.monumentColliders,
      ...this.landmarkColliders,
      ...this.pirateColliders,
      ...(this.oasisEnv ? this.oasisEnv.extraColliders : []),
      ...(this.realismSys ? this.realismSys.extraColliders : []),
      ...(this.mountainWorld ? this.mountainWorld.extraColliders : []),
      ...(this.megaTemples ? this.megaTemples.extraColliders : []),
      ...this.preBuiltBaseColliders,
    ];
    for (const b of this.buildings) out.push(buildingToCollider(b));
    for (const p of this.props) out.push(propToCollider(p));
    return out;
  }

  /** Set active game mode: Free Roam disables survival decay ONLY — keeps NORMAL gravity, walking, jumping, crouching & SOLID collision (NO flight / NO no-clip) */
  public setFreeRoam(active: boolean): void {
    this.isFreeRoamMode = active;
    if (active) {
      this.health = 100;
      this.hunger = 100;
      this.thirst = 100;
      this.stamina = 100;
    }
  }

  /** Sync all placed Pre-Built Bases into the 3D scene with full solid doorway-open colliders */
  public syncPreBuiltBases(bases: PlacedPreBuiltBase[]): void {
    const nextIds = new Set(bases.map((b) => b.id));
    for (const [id, mesh] of this.preBuiltBaseMeshes.entries()) {
      if (!nextIds.has(id)) {
        this.preBuiltBaseGroup.remove(mesh);
        this.preBuiltBaseMeshes.delete(id);
      }
    }
    const nextCols: WorldBoxCollider[] = [];
    for (const pb of bases) {
      const bp = PREBUILT_BLUEPRINT_MAP[pb.blueprintId];
      if (!bp) continue;
      const sig = `${pb.blueprintId}|${pb.materialStyle}|${pb.upgrades.slice().sort().join(',')}`;
      let mesh = this.preBuiltBaseMeshes.get(pb.id);
      if (!mesh || mesh.userData.sig !== sig) {
        if (mesh) this.preBuiltBaseGroup.remove(mesh);
        mesh = buildPreBuiltBaseMesh(bp, { materialStyle: pb.materialStyle, upgrades: pb.upgrades });
        mesh.userData.sig = sig;
        this.preBuiltBaseGroup.add(mesh);
        this.preBuiltBaseMeshes.set(pb.id, mesh);
      }
      mesh.position.set(pb.x, pb.y, pb.z);
      mesh.rotation.y = pb.rotY;
      nextCols.push(...buildPreBuiltBaseColliders(bp, pb.x, pb.y, pb.z, pb.rotY, pb.upgrades, `pb_${pb.id}`));
    }
    this.preBuiltBaseColliders = nextCols;
  }

  /** Apply remote multiplayer furniture movement cleanly */
  public applyRemoteFurnitureMove(id: string, x: number, y: number, z: number, rotY: number): void {
    const it = this.furnitureItems.find((f) => f.id === id);
    if (!it) return;
    it.x = x; it.y = y; it.z = z; it.rotY = rotY;
    const m = this.furnitureMeshes.get(id);
    if (m) {
      m.position.set(x, y, z);
      m.rotation.y = rotY;
    }
    saveMovableFurnitureState(this.furnitureItems);
  }

  /** Detect exact physical ground surface material at (x, z) for footsteps & dust */
  private detectSurfaceAt(x: number, z: number, wading: boolean): SurfaceMaterial {
    if (wading) return 'water_edge';
    // Main plaza stone road
    if (Math.abs(x) < 2.6 && z >= 4.5 && z <= 32.5) return 'stone_floor';
    // Camel Stable interior barn floor
    if (x >= 37.5 && x <= 46.5 && z >= -5.5 && z <= 9.5) return 'wood_floor';
    // Inside shops or residential houses
    for (const s of SHOP_BUILDINGS) {
      if (Math.hypot(x - s.x, z - s.z) < Math.max(s.width, s.depth) * 0.45) return 'stone_floor';
    }
    // 5 Civilization ancient stone districts
    if (
      Math.hypot(x + 58, z + 58) < 10 ||
      Math.hypot(x - 66, z + 52) < 9 ||
      Math.hypot(x + 62, z - 52) < 8 ||
      Math.hypot(x - 58, z - 56) < 8 ||
      Math.hypot(x, z + 72) < 11
    ) {
      return 'ancient_tile';
    }
    const dPool = Math.hypot(x - OASIS_POOL_CENTER.x, z - OASIS_POOL_CENTER.z);
    if (dPool < OASIS_POOL_CENTER.radius + 2.2) return 'mud';
    if (dPool < OASIS_POOL_CENTER.radius + 11.5) return 'grass';
    if (Math.hypot(x, z) < 58) return 'packed_sand';
    const gy = getTerrainHeight(x, z);
    if (gy > 4.2) return 'rock';
    if (Math.sin(x * 0.08 + z * 0.07) > 0.6) return 'gravel';
    return 'soft_sand';
  }

  /** Sync camel saddle, bags & player ownership visually on the live 3D herd */
  public syncCamelStates(states: Record<string, CamelRuntimeState>): void {
    const now = Date.now();
    for (const c of this.stableCamels) {
      const st = states[c.def.id];
      if (!st) continue;
      c.saddleEquipped = st.saddleEquipped;
      c.bagsEquipped = st.bagsEquipped;
      c.availableToPlayer = st.owned || st.rentedUntil > now;
      const ud = c.mesh.userData;
      if (ud.saddleGroup) (ud.saddleGroup as THREE.Object3D).visible = st.saddleEquipped;
      if (ud.bagsGroup) (ud.bagsGroup as THREE.Object3D).visible = st.bagsEquipped;
    }
    if (this.mountedCamelId && this.mountedCamelMesh) {
      const st = states[this.mountedCamelId];
      if (st) {
        const ud = this.mountedCamelMesh.userData;
        if (ud.saddleGroup) (ud.saddleGroup as THREE.Object3D).visible = st.saddleEquipped;
        if (ud.bagsGroup) (ud.bagsGroup as THREE.Object3D).visible = st.bagsEquipped;
      }
    }
  }

  /** Initialize boulders (32 variants), lush oasis vegetation (44 variants), wind grass, town greenery, water stations, camel stable, workers, camels & water-carrying NPCs */
  private initOasisAndCamelStable(): void {
    const isLow = this.quality === 'low';
    this.oasisEnv = buildOasisEnvironment(this.mats, STATIC_WORLD_COLLIDERS, isLow);
    this.oasisEnvGroup.add(this.oasisEnv.group);
    this.oasisEco = buildOasisWildlifeEcosystem(isLow);
    this.oasisEcoGroup.add(this.oasisEco.group);

    // Physical Enterable Camel Stable & Fenced Paddock
    const stableMesh = buildCamelStableMesh(this.mats);
    this.camelStableGroup.add(stableMesh);

    // Dedicated Stable Workers
    this.stableWorkers = STABLE_WORKERS.map((def, idx) => {
      const mesh = buildDetailedCharacterMesh({
        skinHex: def.skinHex,
        robeHex: def.robeHex,
        accentHex: def.accentHex,
        hairHex: '#1f1610',
        headwear: def.headwear === 'scarf' ? 'hood' : def.headwear,
        detailLevel: 'high',
        mats: this.mats,
      });
      if (def.role === 'water_carrier') {
        const bkt = buildCarriedWaterProp('bucket', this.mats);
        bkt.position.set(0.32, 0.72, 0.25);
        mesh.add(bkt);
      }
      mesh.position.set(def.homeX, getTerrainHeight(def.homeX, def.homeZ), def.homeZ);
      this.camelStableGroup.add(mesh);
      return {
        def,
        mesh,
        x: def.homeX,
        z: def.homeZ,
        wpIndex: 0,
        pauseTimer: 1.5 + idx * 0.8,
        phase: idx * 1.4,
        stuckTimer: 0,
        lastX: def.homeX,
        lastZ: def.homeZ,
      };
    });

    // Visually distinct living camels (riding, pack, young)
    this.stableCamels = STABLE_CAMEL_DEFS.map((def, idx) => {
      const saddle = def.type === 'riding';
      const bags = def.type === 'pack';
      const mesh = buildDetailedCamelMesh(def, this.mats, saddle, bags);
      mesh.position.set(def.defaultX, getTerrainHeight(def.defaultX, def.defaultZ), def.defaultZ);
      mesh.rotation.y = def.homeZone === 'stall' ? -Math.PI * 0.5 : idx * 0.7;
      this.camelStableGroup.add(mesh);
      return {
        def,
        mesh,
        x: def.defaultX,
        z: def.defaultZ,
        yaw: mesh.rotation.y,
        targetX: def.defaultX,
        targetZ: def.defaultZ,
        state: idx % 3 === 0 ? 'eat' : idx % 3 === 1 ? 'idle' : 'walk',
        timer: 2.0 + idx * 0.9,
        phase: idx * 1.15,
        callTimer: 12 + idx * 5,
        stepDist: 0,
        saddleEquipped: saddle,
        bagsEquipped: bags,
        availableToPlayer: false,
      };
    });

    // NPC Water Carriers walking safely between homes and designated water collection points
    const carrierConfigs: Array<{ homeX: number; homeZ: number; stIdx: number; kind: 'jar' | 'bucket'; robe: string }> = [
      { homeX: -21.5, homeZ: 15.8, stIdx: 0, kind: 'jar', robe: '#7c5338' },
      { homeX: -23.0, homeZ: -9.8, stIdx: 2, kind: 'jar', robe: '#476b5a' },
      { homeX: 23.0, homeZ: -9.2, stIdx: 3, kind: 'bucket', robe: '#3d5870' },
      { homeX: 11.2, homeZ: 21.8, stIdx: 1, kind: 'jar', robe: '#8c4b39' },
      { homeX: -12.8, homeZ: 14.5, stIdx: 1, kind: 'bucket', robe: '#6d5e3a' },
    ];
    this.waterCarriers = carrierConfigs.map((cfg, idx) => {
      const station = WATER_COLLECTION_POINTS[cfg.stIdx % WATER_COLLECTION_POINTS.length];
      const mesh = buildDetailedCharacterMesh({
        skinHex: idx % 2 === 0 ? '#b78359' : '#9c6c46',
        robeHex: cfg.robe,
        accentHex: '#d9b573',
        hairHex: '#201812',
        headwear: idx % 2 === 0 ? 'turban' : 'hood',
        detailLevel: 'low',
        mats: this.mats,
      });
      const prop = buildCarriedWaterProp(cfg.kind, this.mats);
      prop.position.set(0.28, 0.88, 0.22);
      mesh.add(prop);
      mesh.position.set(cfg.homeX, getTerrainHeight(cfg.homeX, cfg.homeZ), cfg.homeZ);
      this.npcGroup.add(mesh);
      return {
        mesh,
        prop,
        x: cfg.homeX,
        z: cfg.homeZ,
        homeX: cfg.homeX,
        homeZ: cfg.homeZ,
        station,
        phase: idx % 2 === 0 ? 'to_water' : 'to_home',
        timer: 0,
        animPhase: idx * 1.7,
      };
    });

    // AAA Environmental Realism Suite (footprints/tyre tracks, sand drifts, cooking smoke, cloth, flocking birds, market stalls, interior lighting, wet shoreline & 5 civ districts)
    this.realismSys = buildRealismSystems(this.mats, isLow);
    this.realismGroup.add(this.realismSys.group);

    // Desert Pirate Factions (5 factions, 300 unique roster variants, occupied camps around perimeter)
    const pirateCamps = buildPirateCampsGroup(this.mats, isLow);
    this.pirateColliders = buildPirateCampColliders(isLow);
    this.pirateGroup.add(pirateCamps);

    // Doubled Mountain World (60x40 km catalog, 16 geological formations, lakes, waterfalls, 8 occupied tribal camps)
    this.mountainWorld = buildMountainsAndValleysWorld(this.mats, isLow);
    this.scene.add(this.mountainWorld.group);

    // Living Desert World (curved PBR trails, biome-driven instanced flora/rocks, caravans, NPCs, eagles, blowing dust)
    this.livingWorld = buildDesertLivingWorld(this.mats, this.quality);
    this.scene.add(this.livingWorld.group);

    // AAA Dynamic Sky Dome Shader, 7 Cloud Categories, Moon Disc, Moving Cloud Shadows & God Rays
    this.atmosphereSys = buildAtmosphereAndClouds(this.quality);
    this.scene.add(this.atmosphereSys.group);

    // Monumental Carved Sandstone Temples (Karnak-style sunk-relief pillars, colossi, obelisks & feathery acacia trees)
    this.megaTemples = buildMegaTemplesAndPillars(this.mats, isLow);
    this.scene.add(this.megaTemples.group);

    // Interactive Movable Furniture (chairs, tables, benches, stools, crates, barrels, pots, baskets, chests)
    this.furnitureItems = loadMovableFurnitureState();
    for (const fi of this.furnitureItems) {
      const m = buildMovableFurnitureMesh(fi, this.mats);
      m.position.set(fi.x, fi.y, fi.z);
      m.rotation.y = fi.rotY;
      this.furnitureGroup.add(m);
      this.furnitureMeshes.set(fi.id, m);
    }
  }

  private addSandFootprint(x: number, z: number, yaw: number, large: boolean): void {
    const gy = getTerrainHeight(x, z);
    if (gy < WATER_LEVEL + 0.05) return;
    const mat = new THREE.MeshBasicMaterial({
      color: '#9b7b4e',
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    const fp = new THREE.Mesh(
      new THREE.CircleGeometry(large ? 0.22 : 0.14, 7),
      mat,
    );
    fp.rotation.x = -Math.PI * 0.5;
    fp.rotation.z = yaw;
    fp.scale.set(0.85, 1.25, 1);
    fp.position.set(x, gy + 0.03, z);
    this.footprintGroup.add(fp);
    this.footprints.push(fp);
    if (this.footprints.length > 70) {
      const old = this.footprints.shift();
      if (old) {
        this.footprintGroup.remove(old);
        old.geometry.dispose();
        (old.material as THREE.Material).dispose();
      }
    }
  }

  // ---- External React Sync API ----

  public setPlaying(playing: boolean, paused = false): void {
    this.playing = playing;
    this.paused = paused;
    if (playing && !paused) {
      // Strictly clear any leftover roll from the cinematic title orbit
      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.set(this.pitch, this.yaw, 0);
    }
    if (!playing || paused) {
      this.held.clear();
      this.exitPointerLock();
    }
  }

  public requestPointerLock(): void {
    try {
      if (this.renderer.domElement.requestPointerLock) {
        this.renderer.domElement.requestPointerLock();
      }
    } catch {
      // Ignore pointer lock rejection in embedded iframes; drag-look remains active!
    }
  }

  public exitPointerLock(): void {
    try {
      if (document.pointerLockElement) document.exitPointerLock();
    } catch {
      // Ignore
    }
  }

  public setMobileInput(mx: number, my: number): void {
    this.mobileMove.x = mx;
    this.mobileMove.y = my;
  }

  public setCameraSettings(settings: Partial<CameraSettings>): void {
    this.camSettings = { ...this.camSettings, ...settings };
    this.camera.fov = Math.max(50, Math.min(105, this.camSettings.fov));
    this.camera.updateProjectionMatrix();
    if (this.localAvatarMesh) {
      this.localAvatarMesh.visible = this.camSettings.mode === 'third';
    }
    this.toolMount.visible = this.playing && this.camSettings.mode === 'first';
  }

  public getCameraSettings(): CameraSettings {
    return { ...this.camSettings };
  }

  public lookDelta(dx: number, dy: number): void {
    const sens = 0.0024 * this.camSettings.sensitivity;
    const inv = this.camSettings.invertY ? -1 : 1;
    this.targetYaw -= dx * sens * this.camSettings.horizSensitivity;
    this.targetPitch = Math.max(
      -1.36,
      Math.min(1.36, this.targetPitch - dy * sens * this.camSettings.vertSensitivity * inv),
    );
    if (this.camSettings.smoothing <= 0.02) {
      this.yaw = this.targetYaw;
      this.pitch = this.targetPitch;
    }
  }

  public triggerJump(): void {
    if (this.onGround && this.playing && !this.paused) {
      this.vy = 6.6;
      this.onGround = false;
    }
  }

  public triggerInteract(): void {
    if (!this.playing || this.paused) return;
    if (this.placementMode) {
      this.confirmPlacement();
      return;
    }
    if (this.activePrompt) {
      this.activePrompt.action();
    }
  }

  public triggerPrimaryAction(): void {
    if (!this.playing || this.paused) return;
    if (this.placementMode) {
      this.confirmPlacement();
      return;
    }
    this.toolSwing = 1.0;

    if (this.currentToolId === 'saber' || this.currentToolId === 'storm_breaker') {
      if (this.currentToolId === 'storm_breaker') {
        desertAudio.playStormBreaker();
        this.shakeAmp = 0.25;
        this.spawnBurst(this.px - Math.sin(this.yaw) * 2.2, this.py + 1.2, this.pz - Math.cos(this.yaw) * 2.2, 22, '#38bdf8');
      } else {
        desertAudio.playDig(false);
      }
      // Hit nearby Ancient Guardian Boss
      for (const b of GUARDIAN_BOSSES) {
        const live = this.bosses.find((lb) => lb.id === b.id);
        if (live && !live.alive) continue;
        if (Math.hypot(b.x - this.px, b.z - this.pz) < 7.5) {
          const dmg = this.currentToolId === 'storm_breaker' ? 120 : 55;
          this.shakeAmp = 0.22;
          this.spawnBurst(b.x, getTerrainHeight(b.x, b.z) + 3.2, b.z, 20, b.accentHex);
          this.cb.onAttackBoss(b.id, dmg);
          return;
        }
      }
      // Hit nearby pirate
      for (let i = this.pirates.length - 1; i >= 0; i--) {
        const pr = this.pirates[i];
        if (Math.hypot(pr.x - this.px, pr.z - this.pz) < 4.5) {
          pr.hp -= this.currentToolId === 'storm_breaker' ? 50 : 35;
          this.shakeAmp = 0.16;
          this.spawnBurst(pr.x, pr.y + 1.2, pr.z, 14, '#e05368');
          if (pr.hp <= 0) {
            this.pirateGroup.remove(pr.mesh);
            this.pirates.splice(i, 1);
            this.inCombat = false;
            this.cb.onPirateOutcome(true);
          }
          return;
        }
      }
    }

    if (this.currentToolId === 'shovel' || this.currentToolId === 'brush') {
      this.tryExcavateGround();
    } else if (this.currentToolId === 'scanner' || this.currentToolId === 'detector') {
      this.performGroundScan();
    } else if (this.activePrompt) {
      this.activePrompt.action();
    }
  }

  public setHeldTool(toolId: string): void {
    const changed = this.currentToolId !== toolId || !this.currentToolMesh;
    this.currentToolId = toolId;
    if (this.currentToolMesh) {
      this.toolMount.remove(this.currentToolMesh);
      disposeToolObject(this.currentToolMesh);
    }
    this.currentToolMesh = buildToolMesh(toolId, this.mats, {
      digLevel: this.profile?.digSpeedLevel ?? 1,
    });
    this.toolMount.add(this.currentToolMesh);
    if (changed) this.toolEquipLerp = 0;
  }

  public setPlacementMode(mode: PlacementMode | null): void {
    this.placementMode = mode
      ? {
          ...mode,
          rotX: mode.rotX ?? 0,
          rotZ: mode.rotZ ?? 0,
          snapMode: mode.snapMode ?? 'auto',
          snapAngleDeg: mode.snapAngleDeg ?? 15,
          elevationOffset: mode.elevationOffset ?? 0,
        }
      : null;
    if (this.ghostGroup) {
      this.scene.remove(this.ghostGroup);
      this.ghostGroup = null;
    }
    if (!this.placementMode) return;
    let mesh: THREE.Group;
    if (this.placementMode.kind === 'blueprint') {
      const bp = PREBUILT_BLUEPRINT_MAP[this.placementMode.typeId];
      if (!bp) {
        this.placementMode = null;
        return;
      }
      mesh = buildPreBuiltBaseMesh(bp, {
        materialStyle: (this.placementMode.materialVariant as BaseMaterialStyleId) || bp.defaultMaterial,
        ghost: 'valid',
      });
    } else {
      mesh = this.placementMode.kind === 'building'
        ? buildStructureMesh({ typeId: this.placementMode.typeId, materialVariant: this.placementMode.materialVariant }, this.mats)
        : buildPropMesh({ typeId: this.placementMode.typeId }, this.mats);
      mesh.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.material = new THREE.MeshBasicMaterial({ color: '#22c55e', transparent: true, opacity: 0.52, wireframe: false });
        }
      });
    }
    this.ghostGroup = mesh;
    this.scene.add(this.ghostGroup);
  }

  public rotatePlacement(delta = Math.PI / 12): void {
    if (this.placementMode) this.placementMode.rotY += delta;
  }

  public tiltPlacement(delta = Math.PI / 12): void {
    if (!this.placementMode) return;
    const meta = MODULAR_META_MAP[this.placementMode.typeId];
    if (meta?.allowVerticalTilt) {
      this.placementMode.rotX = ((this.placementMode.rotX ?? 0) + delta) % (Math.PI * 2);
    } else {
      this.placementMode.elevationOffset = Math.max(-1.0, Math.min(8.0, (this.placementMode.elevationOffset ?? 0) + 0.5));
      if (this.placementMode.elevationOffset > 7.5) this.placementMode.elevationOffset = 0;
    }
  }

  public cycleSnapMode(): void {
    if (!this.placementMode) return;
    const order: SnapMode[] = ['auto', 'grid', 'free', 'precision'];
    const cur = this.placementMode.snapMode ?? 'auto';
    this.placementMode.snapMode = order[(order.indexOf(cur) + 1) % order.length];
  }

  public cycleSnapAngle(): void {
    if (!this.placementMode) return;
    const angles = [5, 15, 45];
    const cur = this.placementMode.snapAngleDeg ?? 15;
    this.placementMode.snapAngleDeg = angles[(angles.indexOf(cur) + 1) % angles.length];
  }

  public setPlayerPosition(x: number, y: number, z: number): void {
    this.px = x;
    this.py = y;
    this.pz = z;
    this.vy = 0;
    this.streamChunksAround(x, z);
    this.spawnBurst(x, y + 1.0, z, 28, '#38bdf8');
  }

  public syncWorldState(data: {
    profile?: PlayerProfile;
    players?: RemotePlayerSnapshot[];
    bases?: PlayerBase[];
    buildings?: PlacedBuilding[];
    props?: PlacedProp[];
    farmPlots?: FarmPlot[];
    animals?: OwnedAnimal[];
    excavatedIds?: string[];
    stormEvent?: StormBreakerEventState;
    dayTime?: number;
    weather?: WeatherMode;
    bosses?: BossLiveState[];
  }): void {
    if (data.profile) {
      const firstInit = !this.profile;
      const prevDigLv = this.profile?.digSpeedLevel ?? 1;
      this.profile = data.profile;
      if (firstInit) {
        this.health = data.profile.health;
        this.hunger = data.profile.hunger;
        this.thirst = data.profile.thirst;
        this.stamina = data.profile.stamina;
      } else {
        // Only snap stats upward when server grants healing/food/water (avoids rubber-banding during sprint/combat)
        if (data.profile.health > this.health + 4) this.health = data.profile.health;
        if (data.profile.hunger > this.hunger + 4) this.hunger = data.profile.hunger;
        if (data.profile.thirst > this.thirst + 4) this.thirst = data.profile.thirst;
        if (data.profile.stamina > this.stamina + 18) this.stamina = data.profile.stamina;
      }
      if (!firstInit && this.currentToolId === 'shovel' && (data.profile.digSpeedLevel ?? 1) !== prevDigLv) {
        this.setHeldTool('shovel');
      }
      if (firstInit) {
        this.px = data.profile.x;
        this.py = data.profile.y;
        this.pz = data.profile.z;
        // Start strictly upright facing North toward pool, obelisk, and North Gate
        this.yaw = 0;
        this.pitch = 0;
        this.targetYaw = 0;
        this.targetPitch = 0;
        this.camera.rotation.order = 'YXZ';
        this.camera.rotation.set(0, 0, 0);
        if (!this.localAvatarMesh) {
          const o = data.profile.outfit;
          this.localAvatarMesh = buildDetailedCharacterMesh({
            skinHex: o?.skin || '#c4926a',
            robeHex: o?.robe || data.profile.color || '#d8a64f',
            accentHex: o?.cloak || '#2ea89c',
            hairHex: o?.hair || '#211914',
            headwear: 'brim',
            hasStormBreaker: data.profile.hasStormBreaker,
            detailLevel: 'high',
            mats: this.mats,
          });
          this.localAvatarMesh.visible = this.camSettings.mode === 'third';
          this.scene.add(this.localAvatarMesh);
        }
      }
    }
    if (data.weather) this.weather = data.weather;
    if (data.bosses) {
      this.bosses = data.bosses;
      for (const b of data.bosses) {
        const mesh = this.bossMeshes.get(b.id);
        if (mesh) mesh.visible = b.alive;
      }
    }
    if (data.players) {
      this.remoteSnapshots = data.players;
      this.rebuildRemotePlayers();
    }
    if (data.bases) this.bases = data.bases;
    if (data.buildings) {
      this.buildings = data.buildings;
      this.rebuildBuildings();
    }
    if (data.props) {
      this.props = data.props;
      this.rebuildProps();
    }
    if (data.farmPlots) {
      this.farmPlots = data.farmPlots;
      this.rebuildFarms();
    }
    if (data.animals) {
      this.animals = data.animals;
      this.rebuildAnimals();
    }
    if (data.excavatedIds) {
      for (const id of data.excavatedIds) {
        this.collectedTreasureIds.add(id);
      }
    }
    if (data.stormEvent !== undefined) {
      this.stormEvent = data.stormEvent;
      this.rebuildStormMerchant();
    }
    if (typeof data.dayTime === 'number') this.dayTime = data.dayTime;
  }

  /** Compute current visible fill level (1 = full dug hole, 0 = completely refilled flat sand) */
  private getHoleOpenFactor(h: DugHoleState, now = Date.now()): number {
    const base = Math.max(0.28, Math.min(1, h.depth / Math.max(1, h.maxDepth)));
    if (!h.resetAt || !h.refillDurationMs) return base;
    const remaining = h.resetAt - now;
    if (remaining <= 0) return 0;
    if (remaining >= h.refillDurationMs) return base;
    return base * (remaining / h.refillDurationMs);
  }

  /**
   * TRUE 3D TERRAIN VERTEX CARVING:
   * Depresses actual desert sand mesh vertices into a smooth rounded crater bowl,
   * pushes a subtle lip outward, darkens damp subsurface sand, and recomputes normals!
   */
  private recarveChunkTerrain(chunkKey: string): void {
    const entry = this.chunkTerrains.get(chunkKey);
    if (!entry) return;
    const geo = entry.mesh.geometry as THREE.BufferGeometry;
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const col = geo.attributes.color as THREE.BufferAttribute;
    const { ox, oz, baseY, baseCol } = entry;

    // Reset vertices cleanly to original procedural dunes
    for (let i = 0; i < pos.count; i++) {
      pos.setY(i, baseY[i]);
      col.setXYZ(i, baseCol[i * 3], baseCol[i * 3 + 1], baseCol[i * 3 + 2]);
    }

    const now = Date.now();
    const halfSpan = CHUNK_SIZE * 0.5 + 4.5;
    let modified = false;
    const dampColor = new THREE.Color('#6a4a2a');

    for (const h of this.dugHoles.values()) {
      if (Math.abs(h.x - ox) > halfSpan || Math.abs(h.z - oz) > halfSpan) continue;
      const open = this.getHoleOpenFactor(h, now);
      if (open <= 0.02) continue;
      const craterR = 1.65 + open * 1.15;
      const rimR = craterR * 1.55;
      const carveDepth = (0.38 + open * 0.48);
      modified = true;

      for (let i = 0; i < pos.count; i++) {
        const wx = ox + pos.getX(i);
        const wz = oz + pos.getZ(i);
        const d = Math.hypot(wx - h.x, wz - h.z);
        if (d > rimR) continue;
        if (d < craterR) {
          const t = 1 - d / craterR;
          const bowl = t * t * (3 - 2 * t); // smooth Hermite bowl depression
          pos.setY(i, pos.getY(i) - bowl * carveDepth);
          // Tint subsurface damp earth inside the crater
          _tmpColor.setRGB(col.getX(i), col.getY(i), col.getZ(i));
          _tmpColor.lerp(dampColor, bowl * 0.62);
          col.setXYZ(i, _tmpColor.r, _tmpColor.g, _tmpColor.b);
        } else {
          // Gentle displaced sand rim right outside the pit lip
          const t = 1 - (d - craterR) / Math.max(0.01, rimR - craterR);
          const ridge = Math.sin(t * Math.PI);
          pos.setY(i, pos.getY(i) + ridge * 0.14 * open);
        }
      }
    }

    if (modified || pos.needsUpdate === false) {
      pos.needsUpdate = true;
      col.needsUpdate = true;
      geo.computeVertexNormals();
    }
  }

  private recarveAroundPoint(wx: number, wz: number): void {
    const cx = Math.floor((wx + CHUNK_SIZE * 0.5) / CHUNK_SIZE);
    const cz = Math.floor((wz + CHUNK_SIZE * 0.5) / CHUNK_SIZE);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const key = `${cx + dx}_${cz + dz}`;
        if (this.chunkTerrains.has(key)) this.recarveChunkTerrain(key);
      }
    }
  }

  private buildOrUpdateHoleVisual(h: DugHoleState): void {
    const prev = this.dugHoles.get(h.id);
    const entry = this.dugHoleMeshes.get(h.id);
    const needsRebuild = !prev || !entry || prev.depth !== h.depth || prev.pickedUp !== h.pickedUp || Boolean(prev.treasure) !== Boolean(h.treasure);
    this.dugHoles.set(h.id, h);
    if (needsRebuild) {
      if (entry) {
        this.digHoleGroup.remove(entry.holeMesh);
        if (entry.lootMesh) this.digHoleGroup.remove(entry.lootMesh);
      }
      const holeMesh = buildDigHoleMesh(h.depth, h.maxDepth, this.mats);
      holeMesh.position.set(h.x, h.y, h.z);
      this.digHoleGroup.add(holeMesh);
      let lootMesh: THREE.Group | undefined;
      if (h.treasure && !h.pickedUp) {
        const open = this.getHoleOpenFactor(h);
        const revealFrac = Math.min(1, Math.max(0.25, h.depth / Math.max(1, h.maxDepth)));
        lootMesh = buildTreasureItemMesh(h.treasure.shape, h.treasure.rarity, this.mats, {
          id: h.treasure.id,
          name: h.treasure.name,
          era: h.treasure.era,
          category: h.treasure.category,
          conditionId: h.treasure.conditionId,
          detail: 'world',
        });
        // Partially buried reveal: rises naturally out of the sand bed as player digs deeper
        const settleOffset = (1 - revealFrac) * -0.18;
        lootMesh.position.set(h.x, h.y - (0.3 + open * 0.3) + settleOffset, h.z);
        lootMesh.rotation.set((1 - revealFrac) * 0.28, (h.x * 1.7 + h.z * 2.3) % (Math.PI * 2), (1 - revealFrac) * 0.14);
        this.digHoleGroup.add(lootMesh);
      }
      this.dugHoleMeshes.set(h.id, { holeMesh, lootMesh });
    }
    this.recarveAroundPoint(h.x, h.z);
  }

  public upsertDugHole(hole: DugHoleState, collectedTreasureId?: string): void {
    if (collectedTreasureId) this.collectedTreasureIds.add(collectedTreasureId);
    // Remove any optimistic local preview sitting at the exact same spot
    for (const [id, h] of this.dugHoles.entries()) {
      if (id.startsWith('local_') && Math.hypot(h.x - hole.x, h.z - hole.z) < 1.8) {
        const e = this.dugHoleMeshes.get(id);
        if (e) {
          this.digHoleGroup.remove(e.holeMesh);
          this.dugHoleMeshes.delete(id);
        }
        this.dugHoles.delete(id);
      }
    }
    this.buildOrUpdateHoleVisual(hole);
  }

  public removeDugHoles(holeIds: string[]): void {
    const affected: Array<[number, number]> = [];
    for (const id of holeIds) {
      const h = this.dugHoles.get(id);
      if (h) affected.push([h.x, h.z]);
      const entry = this.dugHoleMeshes.get(id);
      if (entry) {
        this.digHoleGroup.remove(entry.holeMesh);
        if (entry.lootMesh) this.digHoleGroup.remove(entry.lootMesh);
        this.dugHoleMeshes.delete(id);
      }
      this.dugHoles.delete(id);
    }
    for (const [ax, az] of affected) this.recarveAroundPoint(ax, az);
  }

  public syncDugHoles(holes: DugHoleState[], collectedIds?: string[]): void {
    if (collectedIds) {
      this.collectedTreasureIds = new Set(collectedIds);
    }
    const activeIds = new Set<string>();
    for (const h of holes) {
      activeIds.add(h.id);
      this.buildOrUpdateHoleVisual(h);
    }
    for (const [id, entry] of this.dugHoleMeshes.entries()) {
      if (!activeIds.has(id)) {
        const old = this.dugHoles.get(id);
        this.digHoleGroup.remove(entry.holeMesh);
        if (entry.lootMesh) this.digHoleGroup.remove(entry.lootMesh);
        this.dugHoleMeshes.delete(id);
        this.dugHoles.delete(id);
        if (old) this.recarveAroundPoint(old.x, old.z);
      }
    }
  }

  public markSiteExcavated(siteId: string): void {
    this.collectedTreasureIds.add(siteId);
  }

  private getPresetPixelRatioCap(q: GraphicsQuality): number {
    return q === 'low' ? 1 : q === 'medium' ? 1.5 : q === 'cinematic' ? (this.isConstrainedDevice ? 1.75 : 2.25) : 2;
  }

  public getPerformanceSnapshot(): PerformanceSnapshot {
    return this.perfTracker.getSnapshot();
  }

  public setQuality(q: GraphicsQuality): void {
    this.quality = q;
    this.dynPrScale = 1.0;
    const pr = this.getPresetPixelRatioCap(q);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, pr));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && q !== 'low';
    this.sunLight.castShadow = !this.isSoftwareGl && q !== 'low';
    const smSize = q === 'cinematic' ? (this.isConstrainedDevice ? 2048 : 4096) : q === 'ultra' ? 2048 : q === 'high' ? 2048 : 1024;
    this.sunLight.shadow.mapSize.set(smSize, smSize);
    const sDist = q === 'cinematic' ? (this.isConstrainedDevice ? 115 : 140) : q === 'ultra' ? 120 : q === 'high' ? 95 : 70;
    this.sunLight.shadow.camera.left = -sDist;
    this.sunLight.shadow.camera.right = sDist;
    this.sunLight.shadow.camera.top = sDist;
    this.sunLight.shadow.camera.bottom = -sDist;
    this.sunLight.shadow.camera.updateProjectionMatrix();
    this.fog.density = q === 'low' ? 0.0055 : q === 'medium' ? 0.0042 : q === 'cinematic' ? 0.0025 : 0.0034;
    if (this.sunLight.shadow.map) {
      this.sunLight.shadow.map.dispose();
      this.sunLight.shadow.map = null;
    }
  }

  private rebuildBuildings(): void {
    const ids = new Set<string>();
    for (const b of this.buildings) {
      ids.add(b.id);
      const existing = this.buildingMeshes.get(b.id);
      if (existing) {
        const hinge = existing.getObjectByName('door_hinge');
        if (hinge) hinge.rotation.y = b.isOpen ? Math.PI * 0.48 : 0;
        existing.rotation.set(b.rotX ?? 0, b.rotY, b.rotZ ?? 0);
        continue;
      }
      const m = buildStructureMesh(b, this.mats);
      m.position.set(b.x, b.y, b.z);
      m.rotation.set(b.rotX ?? 0, b.rotY, b.rotZ ?? 0);
      this.buildingGroup.add(m);
      this.buildingMeshes.set(b.id, m);
    }
    for (const [id, mesh] of this.buildingMeshes.entries()) {
      if (!ids.has(id)) {
        this.buildingGroup.remove(mesh);
        this.buildingMeshes.delete(id);
      }
    }
  }

  private rebuildProps(): void {
    const ids = new Set<string>();
    for (const p of this.props) {
      ids.add(p.id);
      if (this.propMeshes.has(p.id)) continue;
      const m = buildPropMesh(p, this.mats);
      m.position.set(p.x, p.y, p.z);
      m.rotation.y = p.rotY;
      this.propGroup.add(m);
      this.propMeshes.set(p.id, m);
    }
    for (const [id, mesh] of this.propMeshes.entries()) {
      if (!ids.has(id)) {
        this.propGroup.remove(mesh);
        this.propMeshes.delete(id);
      }
    }
  }

  private rebuildFarms(): void {
    while (this.farmGroup.children.length > 0) this.farmGroup.remove(this.farmGroup.children[0]);
    this.farmMeshes.clear();
    for (const f of this.farmPlots) {
      const m = buildFarmPlotMesh(f, this.mats);
      m.position.set(f.x, f.y, f.z);
      this.farmGroup.add(m);
      this.farmMeshes.set(f.id, m);
    }
  }

  private rebuildAnimals(): void {
    const ids = new Set<string>();
    for (const a of this.animals) {
      ids.add(a.id);
      const ex = this.animalMeshes.get(a.id);
      if (ex) {
        ex.position.set(a.x, a.y, a.z);
        continue;
      }
      const m = buildAnimalMesh(a, this.mats);
      m.position.set(a.x, a.y, a.z);
      this.animalGroup.add(m);
      this.animalMeshes.set(a.id, m);
    }
    for (const [id, mesh] of this.animalMeshes.entries()) {
      if (!ids.has(id)) {
        this.animalGroup.remove(mesh);
        this.animalMeshes.delete(id);
      }
    }
  }

  private rebuildRemotePlayers(): void {
    const myId = this.profile?.id;
    const ids = new Set<string>();
    for (const rp of this.remoteSnapshots) {
      if (rp.id === myId) continue;
      ids.add(rp.id);
      let mesh = this.remoteMeshes.get(rp.id);
      if (!mesh) {
        const o = rp.outfit;
        mesh = buildDetailedCharacterMesh({
          skinHex: o?.skin || '#c4926a',
          robeHex: o?.robe || rp.color || '#d8a64f',
          accentHex: o?.cloak || '#2ea89c',
          hairHex: o?.hair || '#211914',
          headwear: 'brim',
          hasStormBreaker: rp.hasStormBreaker,
          detailLevel: 'high',
          mats: this.mats,
        });
        this.remotePlayerGroup.add(mesh);
        this.remoteMeshes.set(rp.id, mesh);
      }
      mesh.position.lerp(_tmpVec.set(rp.x, rp.y, rp.z), 0.35);
      mesh.rotation.y = rp.yaw;
    }
    for (const [id, m] of this.remoteMeshes.entries()) {
      if (!ids.has(id)) {
        this.remotePlayerGroup.remove(m);
        this.remoteMeshes.delete(id);
      }
    }
  }

  private rebuildStormMerchant(): void {
    if (this.stormMerchantGroup) {
      this.scene.remove(this.stormMerchantGroup);
      this.stormMerchantGroup = null;
    }
    if (this.stormEvent && this.stormEvent.active && !this.stormEvent.soldOut) {
      this.stormMerchantGroup = buildStormMerchantMesh(this.mats);
      this.stormMerchantGroup.position.set(this.stormEvent.merchantX, this.stormEvent.merchantY, this.stormEvent.merchantZ);
      this.scene.add(this.stormMerchantGroup);
    }
  }

  private confirmPlacement(): void {
    if (!this.placementMode || !this.placementValid) return;
    desertAudio.playBuild();
    this.shakeAmp = 0.08;
    this.spawnBurst(this.placementPos.x, this.placementPos.y + 0.5, this.placementPos.z, 16, '#d8a64f');
    if (this.placementMode.kind === 'blueprint') {
      const bp = PREBUILT_BLUEPRINT_MAP[this.placementMode.typeId];
      if (bp) {
        this.cb.onPlaceBlueprint?.(
          bp.id,
          this.placementPos.x,
          this.placementPos.y,
          this.placementPos.z,
          this.placementMode.rotY,
          ((this.placementMode.materialVariant as BaseMaterialStyleId) || bp.defaultMaterial),
        );
      }
      this.setPlacementMode(null);
      this.cb.onPlacementCancel?.();
    } else if (this.placementMode.kind === 'building') {
      this.cb.onPlaceBuilding(
        this.placementMode.typeId,
        this.placementPos.x,
        this.placementPos.y,
        this.placementPos.z,
        this.placementMode.rotY,
        {
          rotX: this.placementMode.rotX ?? 0,
          rotZ: this.placementMode.rotZ ?? 0,
          materialVariant: this.placementMode.materialVariant,
          elevationOffset: this.placementMode.elevationOffset ?? 0,
        },
      );
    } else {
      this.cb.onPlaceProp(this.placementMode.typeId, this.placementPos.x, this.placementPos.y, this.placementPos.z, this.placementMode.rotY);
    }
  }

  /**
   * Free-form desert digging directly in front of the player on suitable sand terrain.
   * Creates visible soil displacement and lets the server reveal real hidden buried treasures!
   */
  private tryExcavateGround(): void {
    const reach = 2.6;
    const tx = this.px - Math.sin(this.yaw) * reach;
    const tz = this.pz - Math.cos(this.yaw) * reach;
    const suit = isSuitableDigSand(tx, tz);
    if (!suit.ok) {
      this.scannerText = suit.reason ?? 'Cannot dig here — move onto open desert sand.';
      return;
    }

    const ty = getTerrainHeight(tx, tz);
    const usingBrush = this.currentToolId === 'brush';
    desertAudio.playDig(usingBrush);
    this.shakeAmp = 0.09;
    this.digKneelDip = 1.0; // authentic crouch/excavate motion!
    // Dual realistic sand spray (dark subsurface soil + warm surface dune sand)
    this.spawnBurst(tx, ty + 0.08, tz, 14, '#c7a26d');
    this.spawnBurst(tx, ty + 0.02, tz, 10, '#6a4a2a');
    // Instant local optimistic pit depression so digging feels crisp with ZERO network lag!
    const existing = Array.from(this.dugHoles.values()).find((h) => !h.pickedUp && Math.hypot(h.x - tx, h.z - tz) < 1.55);
    if (!existing) {
      this.buildOrUpdateHoleVisual({
        id: `local_${Date.now()}`,
        x: tx,
        y: ty,
        z: tz,
        depth: 1,
        maxDepth: 2,
        pickedUp: false,
        emptyChecked: false,
        createdAt: Date.now(),
        resetAt: Date.now() + 25000,
        refillDurationMs: 10000,
      });
    }
    this.cb.onDigGround(tx, tz, usingBrush);
  }

  /** Inspect any uncovered 3D treasure resting right in front of the player (Right-Click) */
  private tryInspectLookTreasure(): boolean {
    const tx = this.px - Math.sin(this.yaw) * 2.4;
    const tz = this.pz - Math.cos(this.yaw) * 2.4;
    let best: DugHoleState | null = null;
    let bestD = 3.8;
    for (const h of this.dugHoles.values()) {
      if (!h.treasure || h.pickedUp) continue;
      const d = Math.hypot(h.x - tx, h.z - tz);
      const dp = Math.hypot(h.x - this.px, h.z - this.pz);
      if (Math.min(d, dp) < bestD) {
        bestD = Math.min(d, dp);
        best = h;
      }
    }
    if (best?.treasure) {
      this.cb.onInspectTreasure(best.treasure);
      return true;
    }
    return false;
  }

  private performGroundScan(): void {
    const hit = findBuriedTreasureNear(this.px, this.pz, this.currentToolId === 'scanner' ? 45 : 26, this.collectedTreasureIds);
    if (hit) {
      const d = Math.hypot(hit.x - this.px, hit.z - this.pz);
      this.scannerText = d < 4.5
        ? 'STRONG SIGNAL directly beneath your boots! Dig here!'
        : `Faint buried reading ~${Math.round(d)}m away`;
      desertAudio.playDetectorPing(Math.max(0.1, 1 - d / 45));
    } else {
      this.scannerText = 'No metallic or relic signature nearby — roam the dunes.';
      desertAudio.playDetectorPing(0.05);
    }
    this.spawnBurst(this.px - Math.sin(this.yaw) * 2.6, this.py + 0.35, this.pz - Math.cos(this.yaw) * 2.6, 18, '#38bdf8');
  }

  private spawnBurst(x: number, y: number, z: number, count: number, colorHex: string): void {
    (this.particlePoints.material as THREE.PointsMaterial).color.set(colorHex);
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= this.maxParticles) this.particles.shift();
      this.particles.push({
        x, y, z,
        vx: (Math.random() - 0.5) * 4.5,
        vy: 1.5 + Math.random() * 4.2,
        vz: (Math.random() - 0.5) * 4.5,
        life: 0.45 + Math.random() * 0.45,
      });
    }
  }

  private bindEvents(): void {
    const dom = this.renderer.domElement;

    const onResize = () => {
      if (this.disposed) return;
      const w = this.container.clientWidth || window.innerWidth;
      const h = Math.max(1, this.container.clientHeight || window.innerHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      desertAudio.unlock();
      this.held.add(e.code);
      if (!this.playing || this.paused) return;

      const b = this.controlPrefs.bindings;

      // Rotate carried movable furniture cleanly with R
      if (this.carriedFurnitureId && (e.code === 'KeyR' || e.code === b.buildRotateRight)) {
        e.preventDefault();
        const item = this.furnitureItems.find((f) => f.id === this.carriedFurnitureId);
        if (item) {
          item.rotY += Math.PI / 12;
          desertAudio.playFurnitureMove();
        }
        return;
      }

      // Modular building mode keybindings (strict priority while placing)
      if (this.placementMode) {
        const fine = e.shiftKey ? 5 : (this.placementMode.snapAngleDeg ?? 15);
        const stepRad = (fine * Math.PI) / 180;
        if (e.code === b.buildRotateLeft || e.code === 'KeyQ') {
          e.preventDefault();
          this.rotatePlacement(-stepRad);
          return;
        } else if (e.code === b.buildRotateRight || e.code === 'KeyR') {
          e.preventDefault();
          this.rotatePlacement(stepRad);
          return;
        } else if (e.code === b.buildTilt || e.code === 'KeyT') {
          e.preventDefault();
          this.tiltPlacement(stepRad);
          return;
        } else if (e.code === b.buildSnapToggle || e.code === 'KeyG') {
          e.preventDefault();
          this.cycleSnapMode();
          return;
        } else if (e.code === b.buildHeightUp || e.code === 'PageUp') {
          e.preventDefault();
          this.placementMode.elevationOffset = Math.min(10, (this.placementMode.elevationOffset ?? 0) + 0.5);
          return;
        } else if (e.code === b.buildHeightDown || e.code === 'PageDown') {
          e.preventDefault();
          this.placementMode.elevationOffset = Math.max(-2, (this.placementMode.elevationOffset ?? 0) - 0.5);
          return;
        } else if (e.code === b.buildFreeToggle || e.code === 'KeyV') {
          e.preventDefault();
          this.placementMode.snapMode = this.placementMode.snapMode === 'free' ? 'auto' : 'free';
          return;
        } else if (e.code === b.buildConfirm || e.code === 'Enter') {
          e.preventDefault();
          this.confirmPlacement();
          return;
        }
      }

      if (e.code === b.jump) {
        e.preventDefault();
        this.triggerJump();
      } else if (e.code === b.interact) {
        this.triggerInteract();
      } else if (e.code === b.sprint && this.controlPrefs.toggleSprint) {
        this.sprintToggled = !this.sprintToggled;
      } else if (e.code === b.crouchToggle || (e.code === b.crouchHold && this.controlPrefs.toggleCrouch)) {
        this.crouching = !this.crouching;
      } else if (e.code === b.skills) {
        this.cb.onUnstuck();
      } else if (e.code === b.profile) {
        this.triggerPhoto();
      } else if (e.code === b.toggleCamera) {
        this.setCameraSettings({ mode: this.camSettings.mode === 'first' ? 'third' : 'first' });
      } else if (e.code === b.resetCamera) {
        this.targetPitch = 0;
        this.pitch = 0;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      this.held.delete(e.code);
    };

    const onBlur = () => this.held.clear();

    const onWheel = (e: WheelEvent) => {
      if (!this.playing || this.paused) return;
      if (this.placementMode) {
        e.preventDefault();
        if (e.shiftKey) {
          this.cycleSnapAngle();
        } else {
          const deg = this.placementMode.snapAngleDeg ?? 15;
          const dir = e.deltaY > 0 ? 1 : -1;
          this.rotatePlacement((dir * deg * Math.PI) / 180);
        }
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!this.playing || this.paused) return;
      // Mouse movement ONLY rotates camera — zero click/hold required once pointer locked!
      if (this.pointerLocked) {
        this.lookDelta(e.movementX, e.movementY);
      } else if (
        e.target === dom &&
        typeof e.movementX === 'number' &&
        typeof e.movementY === 'number' &&
        !this.draggingLook
      ) {
        // Fallback gentle free-look if browser iframe blocks pointer lock temporarily (clamped against re-entry spikes)
        if (this.didDrag) return;
        if (Math.abs(e.movementX) < 120 && Math.abs(e.movementY) < 120) {
          this.lookDelta(e.movementX, e.movementY);
        }
      } else if (this.draggingLook) {
        const dx = e.clientX - this.lastPointer.x;
        const dy = e.clientY - this.lastPointer.y;
        this.lastPointer = { x: e.clientX, y: e.clientY };
        if (Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y) > 7) {
          this.didDrag = true;
        }
        this.lookDelta(dx, dy);
      }
    };

    const onMouseDown = (e: MouseEvent) => {
      if (!this.playing || this.paused) return;
      desertAudio.unlock();
      this.pointerDownPos = { x: e.clientX, y: e.clientY, button: e.button };
      this.didDrag = false;
      if (e.button === 0) {
        if (!this.pointerLocked) this.requestPointerLock();
        if (this.placementMode) {
          this.confirmPlacement();
        } else {
          this.triggerPrimaryAction();
        }
      } else if (e.button === 2) {
        if (this.placementMode) {
          this.setPlacementMode(null);
          this.cb.onPlacementCancel?.();
        } else {
          this.tryInspectLookTreasure();
        }
      }
    };

    const onMouseUp = () => {
      this.draggingLook = false;
    };

    const onContextMenu = (e: MouseEvent) => {
      if (this.playing && !this.paused) e.preventDefault();
    };

    const onPointerLockChange = () => {
      this.pointerLocked = document.pointerLockElement === dom;
    };

    const onContextLost = (e: Event) => e.preventDefault();

    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    dom.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('mousemove', onMouseMove);
    dom.addEventListener('mousedown', onMouseDown);
    dom.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('mouseup', onMouseUp);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    dom.addEventListener('webglcontextlost', onContextLost);

    this.cleanupListeners = () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('mousemove', onMouseMove);
      dom.removeEventListener('mousedown', onMouseDown);
      dom.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('mouseup', onMouseUp);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      dom.removeEventListener('webglcontextlost', onContextLost);
    };
  }

  private cleanupListeners: () => void = () => {};

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDtMs = now - this.lastTime;
    const dt = Math.min(0.05, Math.max(0.001, rawDtMs / 1000));
    this.lastTime = now;
    if (this.playing && !this.paused) {
      this.perfTracker.recordFrame(rawDtMs);
      // Gentle dynamic pixel-ratio scaling (never mutates user's chosen preset label)
      this.dynScaleCooldown -= dt;
      if (!this.isSoftwareGl && this.dynScaleCooldown <= 0) {
        this.dynScaleCooldown = 1.5;
        const avgMs = this.perfTracker.getRollingAvgMs(45);
        const budgetMs = this.quality === 'low' ? 33.3 : 19.0;
        const baseCap = Math.min(window.devicePixelRatio || 1, this.getPresetPixelRatioCap(this.quality));
        let nextScale = this.dynPrScale;
        if (avgMs > budgetMs * 1.38 && this.dynPrScale > 0.72) {
          nextScale = Math.max(0.72, Number((this.dynPrScale - 0.1).toFixed(2)));
        } else if (avgMs < budgetMs * 0.92 && this.dynPrScale < 1.0) {
          nextScale = Math.min(1.0, Number((this.dynPrScale + 0.05).toFixed(2)));
        }
        if (nextScale !== this.dynPrScale) {
          this.dynPrScale = nextScale;
          this.renderer.setPixelRatio(Math.max(0.72, baseCap * this.dynPrScale));
        }
      }
    }

    this.updateAtmosphere(dt);

    if (!this.playing) {
      // Live atmospheric cinematic camera glide over the Great Oasis settlement
      this.titleAngle += dt * 0.14;
      const rad = 34;
      const cx = Math.cos(this.titleAngle) * rad;
      const cz = Math.sin(this.titleAngle) * rad - 8;
      this.camera.position.set(cx, 12.5 + Math.sin(this.titleAngle * 0.7) * 1.8, cz);
      this.camera.lookAt(0, 2.2, -10);
      this.toolMount.visible = false;
    } else if (!this.paused) {
      this.toolMount.visible = this.camSettings.mode === 'first';
      this.updatePlayer(dt);
      this.updatePlacementGhost();
      this.updateContextPrompt();
      this.updateEntities(dt);
    }

    this.updateParticles(dt);
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) this.afterDraw(this.tick);
    else this.frameId = requestAnimationFrame(this.tick);
  };

  private updateAtmosphere(dt: number): void {
    // Dynamic day/night cycle lighting
    const angle = this.dayTime * Math.PI * 2;
    const elev = Math.sin(angle - Math.PI * 0.5);
    const isDay = elev > 0.02;
    const sunInt = Math.max(0.18, elev * 2.1);
    this.sunLight.position.set(this.px + Math.cos(angle) * 90, Math.max(12, elev * 120), this.pz + 42);
    this.sunLight.target.position.set(this.px, this.py, this.pz);
    this.sunLight.intensity = isDay ? sunInt : 0.35;
    this.sunLight.color.set(elev < 0.25 && elev > -0.1 ? '#ffac66' : isDay ? '#fff0cf' : '#8da7db');

    const region = getRegionAt(this.px, this.pz);
    const isRain = this.weather === 'rain' || this.weather === 'thunderstorm';
    const isFog = this.weather === 'fog';
    const isStorm = this.weather === 'sandstorm';

    // Dynamic thunderstorm lightning flashes
    if (this.weather === 'thunderstorm' && Math.random() < dt * 0.14) {
      this.lightningFlash = 1.0;
    }
    this.lightningFlash = Math.max(0, this.lightningFlash - dt * 2.8);

    const skyColor = _tmpColor.set(
      this.lightningFlash > 0.25 ? '#c7d9ed'
        : isRain ? '#4c5968'
          : isFog ? '#b8a890'
            : isStorm ? '#c49664'
              : isDay ? (elev < 0.24 ? '#d98f5b' : region.skyTint) : '#131b2b',
    );
    this.scene.background = skyColor;
    this.fog.color.set(
      isRain ? '#5b6878' : isFog ? '#c9b99e' : isStorm ? '#c49058' : isDay ? (elev < 0.24 ? '#d49a6c' : region.fogColor) : '#182030',
    );
    this.hemiLight.intensity = isDay ? (isRain ? 0.52 : 0.88) : 0.42;
    this.sunLight.intensity = (isDay ? sunInt : 0.35) * (isRain ? 0.55 : 1) + this.lightningFlash * 2.2;

    // Nighttime warm plaza lantern illumination & star-filled sky dome
    const nightGlow = isDay ? 0.25 : 4.2;
    for (const pt of this.lanternLights) {
      pt.intensity = nightGlow;
    }
    (this.starPoints.material as THREE.PointsMaterial).opacity = isDay ? 0.0 : isRain ? 0.25 : 0.88;

    // Wet surface sheen during rain/thunderstorm
    this.mats.sand.roughness = isRain ? 0.52 : 0.92;
    this.mats.sandstone.roughness = isRain ? 0.44 : 0.82;

    // Weather dust / storm intensity
    this.sandstormIntensity = isStorm ? 0.95 : Math.max(0, Math.sin(this.dayTime * 19.3) * 0.28);
    this.fog.density = isFog ? 0.011 : isStorm ? 0.0088 : isRain ? 0.0062 : 0.0028 + this.sandstormIntensity * 0.003;

    // Animate wind-reactive vegetation reeds, lotus bob & flickering campfires
    const t = performance.now() * 0.001;
    const windAmp = 0.05 + this.sandstormIntensity * 0.14;
    for (let i = 0; i < this.swayTargets.length; i++) {
      const obj = this.swayTargets[i];
      if (obj.name === 'campfire_flame' || obj.name === 'monument_flame') {
        obj.scale.set(0.9 + Math.sin(t * 14 + i) * 0.14, 0.85 + Math.cos(t * 18 + i) * 0.22, 0.9);
      } else if (obj.name === 'monument_relic') {
        if (typeof obj.userData.baseY !== 'number') obj.userData.baseY = obj.position.y;
        obj.rotation.y += dt * 1.1;
        obj.position.y = (obj.userData.baseY as number) + Math.sin(t * 2.2 + i) * 0.14;
      } else if (obj.name === 'lotus_pad') {
        obj.position.y = WATER_LEVEL + 0.04 + Math.sin(t * 1.5 + i * 0.9) * 0.025;
      } else {
        obj.rotation.z = Math.sin(t * 2.2 + i * 0.7) * windAmp;
      }
    }
    this.waterMesh.position.y = WATER_LEVEL + Math.sin(t * 1.4) * 0.035;
    if (this.mats.water.map) {
      this.mats.water.map.offset.x = (t * 0.018) % 1;
      this.mats.water.map.offset.y = (t * 0.012) % 1;
    }
    if (this.mats.water.bumpMap) {
      this.mats.water.bumpMap.offset.x = (-t * 0.024) % 1;
      this.mats.water.bumpMap.offset.y = (t * 0.019) % 1;
    }
    if (this.oasisEnv) {
      this.oasisEnv.updateWind(t, this.sandstormIntensity, this.px, this.pz);
    }
    if (this.playing) {
      const sunElevAudio = Math.sin(this.dayTime * Math.PI * 2 - Math.PI * 0.5);
      desertAudio.updateListener(this.px, this.py + 1.6, this.pz, Math.sin(this.yaw), Math.cos(this.yaw));
      const inTownDist = Math.hypot(this.px, this.pz);
      desertAudio.setAmbientLevel('townAmbiance', inTownDist < 65 ? 0.22 * (1 - inTownDist / 65) : 0);
      desertAudio.setAmbientLevel('desertNight', sunElevAudio < -0.05 ? 0.24 : 0);
      desertAudio.setAmbientLevel('wind1', 0.1 + this.sandstormIntensity * 0.35);
      desertAudio.setAmbientLevel('wind2', this.sandstormIntensity * 0.28);
    }
    if (this.realismSys) {
      const sunElev = Math.sin(this.dayTime * Math.PI * 2 - Math.PI * 0.5);
      const isVehicleNow = this.profile?.mountedSpecies === 'dune_buggy' || this.profile?.mountedSpecies === 'expedition_jeep' || this.profile?.mountedSpecies === 'hover_skiff';
      this.realismSys.update(
        dt,
        t,
        sunElev,
        sunElev < 0,
        this.sandstormIntensity,
        this.px,
        this.pz,
        this.speed,
        isVehicleNow,
        () => { if (this.playing) desertAudio.playBirdFlock(); },
      );
    }
    if (this.oasisEco) {
      this.oasisEco.update(
        dt,
        t,
        this.px,
        this.pz,
        this.sandstormIntensity,
        () => { if (this.playing) desertAudio.playFrogCroak(); },
        () => { if (this.playing) desertAudio.playInsectBuzz(); },
      );
    }
    if (this.mountainWorld) {
      this.mountainWorld.update(dt, t, this.sandstormIntensity, this.px, this.pz);
    }
    if (this.livingWorld) {
      this.livingWorld.update(dt, t, this.sandstormIntensity, this.px, this.pz);
    }
    if (this.atmosphereSys) {
      this.atmosphereSys.update(dt, t, this.dayTime, this.weather, this.sandstormIntensity, this.px, this.pz);
    }
    if (this.megaTemples) {
      this.megaTemples.update(t);
    }
    // Keep carried movable furniture smoothly floating in front of player
    if (this.carriedFurnitureId) {
      const fItem = this.furnitureItems.find((f) => f.id === this.carriedFurnitureId);
      const fMesh = this.furnitureMeshes.get(this.carriedFurnitureId);
      if (fItem && fMesh) {
        const fx = this.px - Math.sin(this.yaw) * 2.2;
        const fz = this.pz - Math.cos(this.yaw) * 2.2;
        const fy = getTerrainHeight(fx, fz);
        fItem.x = fx; fItem.y = fy; fItem.z = fz;
        fMesh.position.set(fx, fy + 0.25, fz);
        fMesh.rotation.y = fItem.rotY;
      }
    }
    // Ambient oasis bird song & gentle shoreline water lapping (only after entering gameplay)
    if (this.playing) {
      const distPoolPlayer = Math.hypot(this.px - OASIS_POOL_CENTER.x, this.pz - OASIS_POOL_CENTER.z);
      if (distPoolPlayer < 38) {
        this.ambientBirdTimer -= dt;
        if (this.ambientBirdTimer <= 0) {
          this.ambientBirdTimer = 4.5 + Math.random() * 6.0;
          desertAudio.playAmbientBird();
        }
        if (distPoolPlayer < OASIS_POOL_CENTER.radius + 9.5) {
          this.ambientWaterTimer -= dt;
          if (this.ambientWaterTimer <= 0) {
            this.ambientWaterTimer = 2.8 + Math.random() * 3.2;
            desertAudio.playWaterLap();
          }
        }
      }
    }
    if (this.stormMerchantGroup) {
      const sb = this.stormMerchantGroup.getObjectByName('floating_storm_breaker');
      if (sb) {
        sb.rotation.y += dt * 1.8;
        sb.position.y = 1.6 + Math.sin(t * 2.6) * 0.22;
      }
    }
    // Smoothly animate automatic wind soil refill/reset on active dug holes!
    this.holeRefillTimer -= dt;
    if (this.holeRefillTimer <= 0 && this.dugHoles.size > 0) {
      this.holeRefillTimer = 0.25;
      const nowMs = Date.now();
      const refillChunks = new Set<string>();
      for (const [id, h] of this.dugHoles.entries()) {
        if (!h.resetAt || !h.refillDurationMs) continue;
        const rem = h.resetAt - nowMs;
        if (rem < h.refillDurationMs) {
          const frac = Math.max(0, rem / h.refillDurationMs);
          const entry = this.dugHoleMeshes.get(id);
          if (entry) {
            entry.holeMesh.scale.set(0.65 + frac * 0.35, Math.max(0.02, frac), 0.65 + frac * 0.35);
          }
          const cx = Math.floor((h.x + CHUNK_SIZE * 0.5) / CHUNK_SIZE);
          const cz = Math.floor((h.z + CHUNK_SIZE * 0.5) / CHUNK_SIZE);
          refillChunks.add(`${cx}_${cz}`);
        }
      }
      for (const ck of refillChunks) this.recarveChunkTerrain(ck);
    }

    // Keep uncovered treasures subtle and grounded inside their carved sand holes
    for (const m of this.bossMeshes.values()) {
      if (!m.visible) continue;
      const core = m.getObjectByName('boss_core');
      if (core) core.rotation.y += dt * 1.9;
      const halo = m.getObjectByName('boss_halo');
      if (halo) halo.rotation.z += dt * 0.9;
    }
    for (const grp of this.buildingMeshes.values()) {
      const tr = grp.getObjectByName('teleport_ring');
      if (tr) tr.rotation.z += dt * 1.2;
      const wm = grp.getObjectByName('windmill_blades');
      if (wm) wm.rotation.z += dt * 0.9;
    }

    // Animate Storm Breaker lightning arcs in first-person hand
    if (this.currentToolMesh && this.currentToolId === 'storm_breaker') {
      const a1 = this.currentToolMesh.getObjectByName('storm_arc_1');
      const a2 = this.currentToolMesh.getObjectByName('storm_arc_2');
      if (a1) {
        a1.rotation.x += dt * 5.2;
        a1.rotation.y += dt * 3.1;
      }
      if (a2) {
        a2.rotation.z -= dt * 6.4;
      }
    }
  }

  private updatePlayer(dt: number): void {
    const b = this.controlPrefs.bindings;
    let f = this.mobileMove.y;
    let r = this.mobileMove.x;
    if (this.held.has(b.moveForward) || this.held.has('ArrowUp')) f += 1;
    if (this.held.has(b.moveBackward) || this.held.has('ArrowDown')) f -= 1;
    if (this.held.has(b.moveRight) || this.held.has('ArrowRight')) r += 1;
    if (this.held.has(b.moveLeft) || this.held.has('ArrowLeft')) r -= 1;

    const len = Math.hypot(f, r);
    if (len > 1) {
      f /= len;
      r /= len;
    }

    const mountId = this.profile?.mountedSpecies ?? null;
    const isStableCamel = Boolean(mountId && mountId.startsWith('camel:'));
    const stableCamelDef = isStableCamel && mountId ? STABLE_CAMEL_MAP[mountId.slice(6)] : null;
    const mounted = Boolean(mountId);
    const isVehicle = mountId === 'dune_buggy' || mountId === 'expedition_jeep' || mountId === 'hover_skiff';
    const transportDef = mountId && !isStableCamel ? TRANSPORT_MODES.find((t) => t.id === mountId) : null;
    const genBonus = 1 + Math.max(0, (this.profile?.mountGeneration ?? 1) - 1) * 0.08;
    const mountMult = stableCamelDef ? stableCamelDef.speedMult : transportDef ? transportDef.speedMult * genBonus : 1.0;

    // Water depth & wading physics: allow shallow ankle-deep wading near sandy bank; block deep center & vehicles!
    const depthHere = getWaterDepth(this.px, this.pz);
    const wading = !isVehicle && depthHere > 0.03 && depthHere <= SHALLOW_WADE_MAX_DEPTH + 0.06 && this.py < WATER_LEVEL + 0.1;
    const waterSlow = wading ? 0.72 : 1.0;

    const walkSlow = this.held.has(b.walkSlow);
    const crouchActive = this.controlPrefs.toggleCrouch ? this.crouching : (this.crouching || this.held.has(b.crouchHold));
    const sprintHeld = this.controlPrefs.toggleSprint ? this.sprintToggled : (this.held.has(b.sprint) || this.held.has('ShiftRight'));
    const sprinting = sprintHeld && !walkSlow && len > 0.1 && this.stamina > 8;
    const baseSpeed = ((transportDef || stableCamelDef)
      ? (sprinting ? 10.6 : walkSlow ? 3.8 : 7.0) * mountMult
      : crouchActive ? 3.8 : walkSlow ? 3.2 : sprinting ? 11.4 : 6.8) * waterSlow;

    // Smooth camera yaw/pitch interpolation
    const damp = Math.min(1, dt * Math.max(6, (1 - this.camSettings.smoothing) * 32));
    this.yaw += (this.targetYaw - this.yaw) * damp;
    this.pitch += (this.targetPitch - this.pitch) * damp;

    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    let vx: number;
    let vz: number;
    let vehSuspY = 0;
    if (isVehicle) {
      const massKg = mountId === 'expedition_jeep' ? 1650 : 920;
      const onRoad = isOnRoadOrClearway(this.px, this.pz, 0.5);
      const vp = stepVehiclePhysics(this.vehiclePhys, dt, f, r, this.yaw, baseSpeed, massKg, onRoad, this.px, this.pz);
      vx = vp.targetVx;
      vz = vp.targetVz;
      vehSuspY = vp.suspY;
    } else {
      vx = (-sinY * f + cosY * r) * baseSpeed;
      vz = (-cosY * f - sinY * r) * baseSpeed;
      this.vehiclePhys.vx = vx;
      this.vehiclePhys.vz = vz;
    }

    if (wading && this.py < WATER_LEVEL - SHALLOW_WADE_MAX_DEPTH) {
      this.vy = Math.max(-1.8, (WATER_LEVEL - SHALLOW_WADE_MAX_DEPTH - this.py) * 4.5);
    } else {
      this.vy -= 18.5 * dt;
    }

    let targetX = this.px + vx * dt;
    const targetY = this.py + this.vy * dt;
    let targetZ = this.pz + vz * dt;

    // Respect water collision: vehicles stay strictly out of water; non-swimming characters stay out of deep water center
    const wBlock = clampOutsideWater(targetX, targetZ, isVehicle ? 1.15 : 0.45, !isVehicle);
    if (wBlock.hitWater) {
      targetX = wBlock.x;
      targetZ = wBlock.z;
      if (isVehicle) {
        this.vehiclePhys.vx *= 0.25;
        this.vehiclePhys.vz *= 0.25;
      }
    }

    // Strict swept collision & anti-clipping!
    const colliders = this.getActiveColliders();
    const res = resolvePlayerMovement(this.px, this.py, this.pz, targetX, targetY, targetZ, colliders);
    if (res.collided && isVehicle) {
      this.vehiclePhys.vx *= 0.4;
      this.vehiclePhys.vz *= 0.4;
    }

    // Zero clipping against ALL people (remote players, NPCs, crowd, shopkeepers)!
    const peopleCaps: PersonCapsule[] = [];
    const myId = this.profile?.id;
    for (const rp of this.remoteSnapshots) {
      if (rp.id !== myId) peopleCaps.push({ x: rp.x, z: rp.z, radius: 0.44, y: rp.y });
    }
    for (const n of this.npcEntities) peopleCaps.push({ x: n.x, z: n.z, radius: 0.42 });
    for (const c of this.crowd) peopleCaps.push({ x: c.x, z: c.z, radius: 0.4 });
    for (const sk of this.shopkeeperEntities) peopleCaps.push({ x: sk.x, z: sk.z, radius: 0.44 });
    const sep = separateFromPeople(res.x, res.z, 0.44, peopleCaps, res.y);
    // Re-clamp after person separation so NPCs/crowds can NEVER shove the player into/through a solid wall!
    const finalRes = sep.pushed
      ? resolvePlayerMovement(res.x, res.y, res.z, sep.x, res.y, sep.z, colliders)
      : res;

    // Exact rendered sand-dune floor check so feet NEVER sink into curved dune triangles!
    const visualFloor = this.getVisualTerrainHeight(finalRes.x, finalRes.z);
    const effectiveGroundY = Math.max(finalRes.groundY, visualFloor);

    this.lastPlayerVx = (finalRes.x - this.px) / Math.max(0.001, dt);
    this.lastPlayerVz = (finalRes.z - this.pz) / Math.max(0.001, dt);
    this.speed = Math.hypot(this.lastPlayerVx, this.lastPlayerVz);
    this.px = finalRes.x;
    this.py = Math.max(effectiveGroundY, finalRes.y);
    this.pz = finalRes.z;

    if (this.py <= effectiveGroundY + 0.04) {
      if (!this.wasOnGround && this.vy < -5.5) {
        this.spawnBurst(this.px, this.py + 0.06, this.pz, 6, '#e2c590');
        this.shakeAmp = Math.min(0.14, Math.abs(this.vy) * 0.012);
      }
      this.py = effectiveGroundY;
      this.vy = 0;
      this.onGround = true;
    } else {
      this.onGround = false;
    }
    this.wasOnGround = this.onGround;

    // Advance dynamic rigid-body loose props (gravity, slopes, wind, pushing & solid collisions)
    const windSpeed = 0.6 + this.sandstormIntensity * 4.5;
    stepDynamicProps(
      this.dynamicBodies,
      dt,
      this.px,
      this.py,
      this.pz,
      this.lastPlayerVx,
      this.lastPlayerVz,
      isVehicle ? 1100 : 78,
      colliders,
      Math.cos(this.dayTime * 11) * windSpeed,
      Math.sin(this.dayTime * 11) * windSpeed,
    );
    for (const dp of this.dynamicProps) {
      if (dp.body.id === this.carriedPropId) {
        dp.body.x = this.px - Math.sin(this.yaw) * 1.45;
        dp.body.z = this.pz - Math.cos(this.yaw) * 1.45;
        dp.body.y = Math.max(getTerrainHeight(dp.body.x, dp.body.z) + 0.25, this.py + 1.05);
        dp.body.vx = 0;
        dp.body.vy = 0;
        dp.body.vz = 0;
        dp.body.sleeping = false;
      }
      dp.mesh.position.set(dp.body.x, dp.body.y, dp.body.z);
      dp.mesh.rotation.set(dp.body.tiltX, dp.body.rotY, dp.body.tiltZ);
    }

    // Shallow shoreline wading splashes, water ripples & refreshing thirst refill
    if (wading) {
      this.thirst = Math.min(100, this.thirst + dt * 6.5);
      this.splashTimer -= dt;
      if (this.speed > 0.6 && this.splashTimer <= 0) {
        this.splashTimer = 0.22;
        this.spawnBurst(this.px, WATER_LEVEL + 0.06, this.pz, 6, '#e0f7ff');
        this.realismSys?.spawnWaterRipple(this.px, this.pz);
      }
    }

    // Surface-based footsteps, realistic sand/gravel/grass/stone dust & dynamic footprints / steered tyre tracks
    if (this.onGround && this.speed > 0.8) {
      this.stepDist += this.speed * dt;
      const stride = isVehicle ? 1.05 : mounted ? 1.95 : sprinting ? 2.25 : 2.35;
      if (this.stepDist > stride) {
        this.stepDist = 0;
        const surface = this.detectSurfaceAt(this.px, this.pz, wading);
        const speedMult = sprinting ? 1.25 : crouchActive ? 0.65 : 1.0;
        if (!isVehicle) {
          desertAudio.playSurfaceFootstep(surface, speedMult, mounted ? 1.35 : 1.0);
        }
        // Surface-matched movement dust clouds
        const dustColor = surface === 'grass' ? '#86a656' : surface === 'gravel' ? '#a69a88' : surface === 'mud' ? '#7a6346' : surface === 'water_edge' ? '#d8f3ff' : '#e6c588';
        if (surface !== 'stone_floor' && surface !== 'ancient_tile' && surface !== 'wood_floor') {
          this.spawnBurst(this.px, this.py + 0.1, this.pz, isVehicle ? 5 : sprinting ? 3 : 1, dustColor);
        }
        // Dynamic footprints & curved vehicle tyre tracks
        if (this.realismSys && (surface === 'soft_sand' || surface === 'packed_sand' || surface === 'mud' || surface === 'gravel')) {
          if (isVehicle) {
            const perpX = Math.cos(this.yaw) * 0.78;
            const perpZ = -Math.sin(this.yaw) * 0.78;
            this.realismSys.spawnTrack(this.px + perpX, this.pz + perpZ, this.yaw, 'tyre', sprinting ? 1.2 : 0.9);
            this.realismSys.spawnTrack(this.px - perpX, this.pz - perpZ, this.yaw, 'tyre', sprinting ? 1.2 : 0.9);
          } else if (isStableCamel) {
            this.realismSys.spawnTrack(this.px + (Math.random() - 0.5) * 0.35, this.pz + (Math.random() - 0.5) * 0.35, this.yaw, 'camel_adult', 1.1);
          } else {
            const side = Math.sin(performance.now() * 0.01) > 0 ? 0.18 : -0.18;
            this.realismSys.spawnTrack(this.px + Math.cos(this.yaw) * side, this.pz - Math.sin(this.yaw) * side, this.yaw, sprinting ? 'boot' : 'sandal', sprinting ? 1.15 : 0.85);
          }
        }
      }
    } else {
      this.stepDist = 0;
      desertAudio.stopFootsteps();
    }

    // Survival decay (frozen in Free Roam; full real survival in Adventure!)
    if (this.isFreeRoamMode) {
      this.health = 100;
      this.hunger = 100;
      this.thirst = 100;
      this.stamina = 100;
    } else {
      this.hunger = Math.max(0, this.hunger - dt * 0.08);
      this.thirst = Math.max(0, this.thirst - dt * 0.11);
      if (sprinting) this.stamina = Math.max(0, this.stamina - dt * (mounted ? 7 : 11));
      else this.stamina = Math.min(100, this.stamina + dt * 14);
      if (this.hunger < 10 || this.thirst < 10) this.health = Math.max(5, this.health - dt * 0.6);
    }

    // Smooth camera eye height (crouching, digging kneel dip, mounted riding, standing)
    this.digKneelDip = Math.max(0, this.digKneelDip - dt * 2.8);
    const digOffset = Math.sin(this.digKneelDip * Math.PI) * 0.28;
    const waterBob = wading ? Math.sin(performance.now() * 0.004) * 0.045 : 0;
    const targetEye = (mounted ? PLAYER_EYE_HEIGHT + 0.82 : this.crouching ? 1.05 : PLAYER_EYE_HEIGHT) - digOffset + waterBob + vehSuspY;
    this.currentEyeHeight += (targetEye - this.currentEyeHeight) * Math.min(1, dt * 10);

    // Update visible local player avatar when in third-person mode
    if (this.localAvatarMesh) {
      this.localAvatarMesh.visible = this.camSettings.mode === 'third';
      if (this.camSettings.mode === 'third') {
        const rideLift = isStableCamel ? 1.52 : 0;
        this.localAvatarMesh.position.set(this.px, this.py + rideLift, this.pz);
        this.localAvatarMesh.rotation.y = this.yaw + Math.PI;
        const ud = this.localAvatarMesh.userData;
        const moving = this.speed > 0.6;
        const swing = !isStableCamel && moving ? Math.sin(performance.now() * 0.009) * 0.42 : 0;
        if (ud.leftLeg) ud.leftLeg.rotation.x = isStableCamel ? -0.45 : swing;
        if (ud.rightLeg) ud.rightLeg.rotation.x = isStableCamel ? -0.45 : -swing;
        if (ud.leftArm) ud.leftArm.rotation.x = -swing * 0.7;
        if (ud.rightArm) ud.rightArm.rotation.x = swing * 0.7;
      }
    }

    // Mounted live 3D camel beneath player with realistic gait & sand footprints!
    if (isStableCamel && stableCamelDef) {
      if (this.mountedCamelId !== stableCamelDef.id) {
        if (this.mountedCamelMesh) this.scene.remove(this.mountedCamelMesh);
        this.mountedCamelMesh = buildDetailedCamelMesh(stableCamelDef, this.mats, true, stableCamelDef.type === 'pack');
        this.mountedCamelId = stableCamelDef.id;
        this.scene.add(this.mountedCamelMesh);
      }
      if (this.mountedCamelMesh) {
        this.mountedCamelMesh.visible = true;
        this.mountedCamelMesh.position.set(this.px, this.py, this.pz);
        this.mountedCamelMesh.rotation.y = this.yaw + Math.PI;
        const ud = this.mountedCamelMesh.userData;
        const tSec = performance.now() * 0.001;
        const moving = this.speed > 0.4;
        if (Array.isArray(ud.legs)) {
          ud.legs.forEach((leg: THREE.Object3D, li: number) => {
            leg.rotation.x = moving ? Math.sin(tSec * (5.2 + this.speed * 0.45) + li * Math.PI * 0.5) * 0.48 : 0;
          });
        }
        if (ud.neckPivot) {
          (ud.neckPivot as THREE.Object3D).rotation.x = moving ? Math.sin(tSec * 5.2) * 0.08 : Math.sin(tSec * 1.4) * 0.04;
        }
        if (moving) {
          this.footprintTimer -= dt;
          if (this.footprintTimer <= 0) {
            this.footprintTimer = 0.28;
            this.addSandFootprint(this.px + (Math.random() - 0.5) * 0.45, this.pz + (Math.random() - 0.5) * 0.45, this.yaw, true);
          }
        }
      }
    } else if (this.mountedCamelMesh) {
      this.mountedCamelMesh.visible = false;
    }

    // Camera transform — First-person or Third-person chase arm with solid-AABB anti-clipping (zero roll!)
    this.shakeAmp = Math.max(0, this.shakeAmp - dt * 0.85);
    const bob = this.onGround && this.speed > 0.8 ? Math.sin(performance.now() * 0.011) * (mounted ? 0.085 : 0.055) : 0;
    const anchorX = this.px + (Math.random() - 0.5) * this.shakeAmp * 0.3;
    const anchorY = this.py + this.currentEyeHeight + (isStableCamel ? 1.15 : 0) + bob + (Math.random() - 0.5) * this.shakeAmp * 0.3;
    const anchorZ = this.pz;

    if (this.camSettings.mode === 'third') {
      const distGoal = Math.max(2.2, Math.min(9.0, this.camSettings.distance));
      const cp = Math.cos(this.pitch);
      const backX = Math.sin(this.yaw) * cp;
      const backY = -Math.sin(this.pitch) * 0.55 + 0.25;
      const backZ = Math.cos(this.yaw) * cp;
      let camDist = distGoal;
      for (let s = 1; s <= 20; s++) {
        const testD = (s / 20) * distGoal;
        const tx = anchorX + backX * testD;
        const ty = anchorY + backY * testD;
        const tz = anchorZ + backZ * testD;
        let blocked = false;
        for (const c of colliders) {
          if (!c.solid) continue;
          if (tx >= c.minX - 0.25 && tx <= c.maxX + 0.25 && tz >= c.minZ - 0.25 && tz <= c.maxZ + 0.25 && ty >= c.minY && ty <= c.maxY) {
            blocked = true;
            break;
          }
        }
        if (blocked) {
          camDist = Math.max(0.85, testD - 0.35);
          break;
        }
      }
      const camX = anchorX + backX * camDist;
      const camZ = anchorZ + backZ * camDist;
      const floorCam = Math.max(getTerrainHeight(camX, camZ), this.getVisualTerrainHeight(camX, camZ));
      const cy = Math.max(floorCam + 0.45, anchorY + backY * camDist);
      this.camera.position.set(camX, cy, camZ);
    } else {
      const floorCam = Math.max(getTerrainHeight(anchorX, anchorZ), this.getVisualTerrainHeight(anchorX, anchorZ));
      this.camera.position.set(anchorX, Math.max(floorCam + 0.38, anchorY), anchorZ);
    }
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.set(this.pitch, this.yaw, 0);

    // First-person smooth equip transition + tool swing + detector coil sweep
    this.toolEquipLerp = Math.min(1, this.toolEquipLerp + dt * 5.2);
    const equipEase = 1 - (1 - this.toolEquipLerp) * (1 - this.toolEquipLerp);
    const equipDrop = (1 - equipEase) * -0.26;
    this.toolSwing = Math.max(0, this.toolSwing - dt * 3.8);
    this.toolMount.rotation.x = -Math.sin(this.toolSwing * Math.PI) * 0.72 + (1 - equipEase) * -0.35;
    this.toolMount.position.y = -0.34 + bob * 0.35 + equipDrop;

    if (this.currentToolId === 'detector' || this.currentToolId === 'scanner') {
      const isDetector = this.currentToolId === 'detector';
      const scanRadius = isDetector ? 22 : 45;
      if (isDetector) {
        // Natural side-to-side sweeping motion of the detector search coil
        this.detectorSweepPhase += dt * (this.speed > 0.3 ? 3.2 : 1.7);
        const sweep = Math.sin(this.detectorSweepPhase) * (this.speed > 0.3 ? 0.19 : 0.11);
        this.toolMount.rotation.y = sweep;
      } else {
        this.toolMount.rotation.y = 0;
      }

      // Throttle expensive spatial scan to every 0.15s or >0.35m movement or tool/collection change
      this.scanCacheTimer -= dt;
      const movedDistSq = Number.isNaN(this.lastScanX)
        ? 999
        : (this.px - this.lastScanX) ** 2 + (this.pz - this.lastScanZ) ** 2;
      if (
        this.scanCacheTimer <= 0
        || movedDistSq > 0.1225
        || this.lastScanTool !== this.currentToolId
        || this.lastScanCollectedCount !== this.collectedTreasureIds.size
      ) {
        this.cachedScanHit = findBuriedTreasureNear(this.px, this.pz, scanRadius, this.collectedTreasureIds);
        this.lastScanX = this.px;
        this.lastScanZ = this.pz;
        this.lastScanTool = this.currentToolId;
        this.lastScanCollectedCount = this.collectedTreasureIds.size;
        this.scanCacheTimer = 0.15;
      }

      const hit = this.cachedScanHit;
      const d = hit ? Math.hypot(hit.x - this.px, hit.z - this.pz) : 99;
      const prox = hit ? Math.max(0.05, 1 - d / scanRadius) : 0;
      const label = isDetector
        ? (hit ? (d < 4.5 ? 'DIG HERE!' : d < 10 ? 'STRONG SIGNAL' : hit.category.toUpperCase()) : 'SCANNING...')
        : (hit ? hit.rarity : 'SWEEP');

      // Only redraw live tool LCD canvas when readout visibly changed
      const screenSig = `${this.currentToolId}:${Math.round(prox * 40)}:${Math.round(d * 2)}:${label}`;
      if (screenSig !== this.lastScanScreenSig) {
        this.lastScanScreenSig = screenSig;
        updateToolLiveScreen(this.currentToolMesh, prox, d, label);
      }

      if (isDetector) {
        this.detectorTimer -= dt;
        if (this.detectorTimer <= 0) {
          if (hit) {
            desertAudio.playDetectorPing(prox);
            this.detectorTimer = Math.max(0.22, 1.4 - prox * 1.15);
          } else {
            this.detectorTimer = 1.25;
          }
        }
      }
    } else {
      this.toolMount.rotation.y = 0;
      this.lastScanTool = this.currentToolId;
    }

    // Stream chunks dynamically as player traverses 64x64 km world
    this.chunkCheckTimer -= dt;
    if (this.chunkCheckTimer <= 0) {
      this.chunkCheckTimer = 0.8;
      this.streamChunksAround(this.px, this.pz);
    }

    // Network position sync (throttled to ~8 Hz)
    this.moveSyncTimer -= dt;
    if (this.moveSyncTimer <= 0) {
      this.moveSyncTimer = 0.12;
      this.cb.onMoveSync(this.px, this.py, this.pz, this.yaw, this.pitch, this.currentToolId);
    }

    this.survivalSyncTimer -= dt;
    if (this.survivalSyncTimer <= 0) {
      this.survivalSyncTimer = 2.0;
      this.cb.onSurvivalSync(this.health, this.hunger, this.thirst, this.stamina, this.inCombat);
    }

    // HUD telemetry update (~12 Hz when moving/changing state, ~4 Hz when standing idle to cut React churn)
    this.hudTimer -= dt;
    this.hudIdleElapsed += dt;
    if (this.hudTimer <= 0) {
      this.hudTimer = 0.085;
      const hudSig = `${Math.round(this.px * 10)},${Math.round(this.pz * 10)},${Math.round(this.yaw * 20)},${this.weather},${this.crouching ? 1 : 0},${this.digProgress.toFixed(2)},${this.activePrompt?.label ?? ''},${this.scannerText}`;
      const isDirty = hudSig !== this.lastHudSig;
      if (!isDirty && this.hudIdleElapsed < 0.25) return;
      this.lastHudSig = hudSig;
      this.hudIdleElapsed = 0;

      for (const mon of this.monumentGroup.children) {
        mon.visible = Math.hypot(mon.position.x - this.px, mon.position.z - this.pz) < 1100;
      }
      const reg = getRegionAt(this.px, this.pz);
      const isNight = Math.sin(this.dayTime * Math.PI * 2 - Math.PI * 0.5) < 0.0;
      let pirateAlert: HudTelemetry['pirateAlert'] = null;
      for (const pr of this.pirates) {
        const d = Math.hypot(pr.x - this.px, pr.z - this.pz);
        if (d < 20) {
          pirateAlert = { hp: pr.hp, maxHp: pr.maxHp, dist: d, attacking: pr.windup > 0 };
          break;
        }
      }
      this.bossLiveMap.clear();
      for (const lb of this.bosses) this.bossLiveMap.set(lb.id, lb);

      const nearestDigDist: number | null = null;
      let bossAlert: HudTelemetry['bossAlert'] = null;
      for (const b of GUARDIAN_BOSSES) {
        const live = this.bossLiveMap.get(b.id);
        if (live && !live.alive) continue;
        const d = Math.hypot(b.x - this.px, b.z - this.pz);
        if (d < 28) {
          bossAlert = {
            name: b.name,
            hp: live?.hp ?? b.maxHp,
            maxHp: b.maxHp,
            phase: live?.phase ?? 1,
            dist: d,
          };
          break;
        }
      }
      this.cb.onHudUpdate({
        x: this.px,
        y: this.py,
        z: this.pz,
        yaw: this.yaw,
        pitch: this.pitch,
        regionName: reg.name,
        regionDanger: reg.dangerLevel,
        speed: this.speed,
        isNight,
        dayTime01: this.dayTime,
        temperatureC: Math.round(
          26 + Math.sin(this.dayTime * Math.PI * 2 - Math.PI * 0.65) * 14
          - Math.max(0, this.py) * 0.14
          - (this.weather === 'rain' || this.weather === 'thunderstorm' ? 6 : 0)
          - (this.weather === 'fog' ? 3 : 0),
        ),
        sandstormIntensity: this.sandstormIntensity,
        weather: this.weather,
        mounted: Boolean(this.profile?.mountedSpecies),
        crouching: this.crouching,
        nearestDigDist,
        digProgress: this.digProgress,
        scannerText: this.scannerText,
        prompt: this.activePrompt,
        pointerLocked: this.pointerLocked,
        placementValid: this.placementValid,
        placementReason: this.placementReason,
        pirateAlert,
        bossAlert,
        nearbyDigSpots: [],
        nearbyPirates: this.pirates.map((p) => ({ x: p.x, z: p.z })),
        nearbyNpcs: this.npcEntities.map((n) => ({ id: n.def.id, name: n.def.name, x: n.x, z: n.z, rare: n.def.rare })),
        nearbyPortals: this.cachedPortalList,
        nearbyBosses: GUARDIAN_BOSSES.map((b) => {
          const live = this.bossLiveMap.get(b.id);
          return { id: b.id, name: b.name, x: b.x, z: b.z, alive: live ? live.alive : true };
        }),
      });
    }
  }

  private updatePlacementGhost(): void {
    if (!this.placementMode || !this.ghostGroup) return;
    if (this.placementMode.kind === 'blueprint') {
      const bp = PREBUILT_BLUEPRINT_MAP[this.placementMode.typeId];
      if (!bp) return;
      const dist = Math.max(bp.width, bp.depth) * 0.68 + 6.5;
      const gx = this.px - Math.sin(this.yaw) * dist;
      const gz = this.pz - Math.cos(this.yaw) * dist;
      const gy = getTerrainHeight(gx, gz);
      this.placementPos = { x: gx, y: gy, z: gz };
      this.ghostGroup.position.set(gx, gy, gz);
      this.ghostGroup.rotation.set(0, this.placementMode.rotY, 0);

      const box = buildOrientedAABB('bp_ghost', gx, gy, gz, bp.width, bp.wallHeight * bp.floors, bp.depth, this.placementMode.rotY, 'building', true);
      const check = validatePlacement(box, gx, gz, this.getActiveColliders(), this.remoteSnapshots, this.animals, false);
      let valid = check.valid;
      let reason = check.reason;
      // Extra strict terrain slope + oasis water + path clearance checks for full bases
      if (valid) {
        const h1 = getTerrainHeight(gx - bp.width * 0.4, gz - bp.depth * 0.4);
        const h2 = getTerrainHeight(gx + bp.width * 0.4, gz + bp.depth * 0.4);
        const h3 = getTerrainHeight(gx - bp.width * 0.4, gz + bp.depth * 0.4);
        const h4 = getTerrainHeight(gx + bp.width * 0.4, gz - bp.depth * 0.4);
        const slope = Math.max(h1, h2, h3, h4, gy) - Math.min(h1, h2, h3, h4, gy);
        if (slope > bp.maxSlope + 1.2) {
          valid = false;
          reason = `Slope too steep (${slope.toFixed(1)}m > ${(bp.maxSlope + 1.2).toFixed(1)}m)`;
        } else if (Math.hypot(gx - OASIS_POOL_CENTER.x, gz - OASIS_POOL_CENTER.z) < OASIS_POOL_CENTER.radius + Math.max(bp.width, bp.depth) * 0.45) {
          valid = false;
          reason = 'Cannot place base inside the Oasis lagoon';
        } else if (isInsidePathClearance(gx, gz, Math.max(bp.width, bp.depth) * 0.48, 2.5)) {
          valid = false;
          reason = 'Strict Path Clearance: cannot place base across trails or roads';
        }
      }
      this.placementValid = valid;
      const angleLabel = `${Math.round(((this.placementMode.rotY * 180) / Math.PI) % 360)}°`;
      this.placementReason = valid
        ? `READY · ${bp.width}×${bp.depth}m · ${angleLabel} · Click to Build`
        : `${reason ?? 'Blocked'} (${angleLabel})`;
      const color = valid ? '#22c55e' : '#ef4444';
      this.ghostGroup.traverse((child) => {
        if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshBasicMaterial) {
          child.material.color.set(color);
        }
      });
      return;
    }

    const dist = 5.5;
    const rawX = this.px - Math.sin(this.yaw) * dist;
    const rawZ = this.pz - Math.cos(this.yaw) * dist;
    const rawY = getTerrainHeight(rawX, rawZ) + (this.placementMode.elevationOffset ?? 0);
    const snapMode = this.placementMode.snapMode ?? 'auto';
    const snapped = this.placementMode.kind === 'building'
      ? computeSmartSnap(this.placementMode.typeId, rawX, rawY, rawZ, this.placementMode.rotY, snapMode, this.buildings)
      : { x: Math.round(rawX * 2) / 2, y: rawY, z: Math.round(rawZ * 2) / 2, snapped: false, snapLabel: undefined };
    const gx = snapped.x;
    const gz = snapped.z;
    const gy = snapped.snapped ? snapped.y + (this.placementMode.elevationOffset ?? 0) : getTerrainHeight(gx, gz) + (this.placementMode.elevationOffset ?? 0);
    this.placementPos = { x: gx, y: gy, z: gz };
    this.ghostGroup.position.set(gx, gy, gz);
    this.ghostGroup.rotation.set(this.placementMode.rotX ?? 0, this.placementMode.rotY, this.placementMode.rotZ ?? 0);

    const def = this.placementMode.kind === 'building'
      ? BUILDING_MAP[this.placementMode.typeId]
      : PROP_MAP[this.placementMode.typeId];
    if (!def) return;
    const box = buildOrientedAABB('ghost', gx, gy, gz, def.width, def.height, def.depth, this.placementMode.rotY, 'building', true);
    const check = validatePlacement(box, gx, gz, this.getActiveColliders(), this.remoteSnapshots, this.animals, this.placementMode.kind === 'prop');
    this.placementValid = check.valid;
    const angleLabel = `${Math.round(((this.placementMode.rotY * 180) / Math.PI) % 360)}°`;
    const snapInfo = `${snapMode.toUpperCase()}${snapped.snapLabel ? ` · ${snapped.snapLabel}` : ''} · ${angleLabel}`;
    this.placementReason = check.valid ? snapInfo : `${check.reason ?? 'Blocked'} (${snapInfo})`;
    const color = check.valid ? '#22c55e' : '#ef4444';
    this.ghostGroup.traverse((child) => {
      if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshBasicMaterial) {
        child.material.color.set(color);
      }
    });
  }

  private updateContextPrompt(): void {
    this.activePrompt = null;

    // 0a. Drop currently carried dynamic physics prop
    if (this.carriedPropId) {
      const carried = this.dynamicProps.find((d) => d.body.id === this.carriedPropId);
      if (carried) {
        this.activePrompt = {
          label: `[E] Drop ${carried.body.label}`,
          sublabel: `${carried.body.massKg} kg · Releases with real gravity & physics`,
          action: () => {
            carried.body.carried = false;
            carried.body.sleeping = false;
            carried.body.vx = -Math.sin(this.yaw) * 2.8 + this.lastPlayerVx * 0.35;
            carried.body.vy = 1.4;
            carried.body.vz = -Math.cos(this.yaw) * 2.8 + this.lastPlayerVz * 0.35;
            this.carriedPropId = null;
          },
        };
        return;
      }
      this.carriedPropId = null;
    }

    // 1. Storm Breaker Travelling Merchant
    if (this.stormEvent && this.stormEvent.active && !this.stormEvent.soldOut) {
      if (Math.hypot(this.px - this.stormEvent.merchantX, this.pz - this.stormEvent.merchantZ) < 6.5) {
        this.activePrompt = {
          label: '[E] Storm Breaker Merchant',
          sublabel: `1 Available · $${this.stormEvent.priceGold.toLocaleString()} + ${this.stormEvent.priceIngots} Ingot`,
          action: () => this.cb.onOpenPanel('storm'),
        };
        return;
      }
    }

    // 2. Doors & Teleport Pads & Raid Breach
    for (const b of this.buildings) {
      const d = Math.hypot(b.x - this.px, b.z - this.pz);
      const def = BUILDING_MAP[b.typeId];
      if (!def) continue;
      if (def.isTeleport && d < 3.4) {
        this.activePrompt = {
          label: '[E] Teleportation Platform',
          sublabel: 'Two-way travel to Home Base / Previous Spot',
          action: () => this.cb.onTeleportPad(),
        };
        return;
      }
      if (def.isDoor && d < 4.0) {
        if (this.currentToolId === 'storm_breaker' && b.ownerId !== this.profile?.id) {
          this.activePrompt = {
            label: `[E] Breach ${def.name}`,
            sublabel: 'Epic Storm Breaker (Sunday Raid Event)',
            action: () => this.cb.onStartBreach(b.id),
          };
        } else {
          this.activePrompt = {
            label: `[E] ${b.isOpen ? 'Close' : 'Open'} ${def.name}`,
            action: () => {
              desertAudio.playDoor();
              this.cb.onToggleDoor(b.id);
            },
          };
        }
        return;
      }
    }

    // 3. Uncovered 3D Treasure sitting in a dug sand hole (E to pick up, Right-Click to inspect!)
    for (const h of this.dugHoles.values()) {
      if (!h.treasure || h.pickedUp) continue;
      if (Math.hypot(h.x - this.px, h.z - this.pz) < 3.4) {
        this.activePrompt = {
          label: `[E] Pick up ${h.treasure.name}`,
          sublabel: `${h.treasure.rarity.toUpperCase()} · ${h.treasure.conditionLabel} · Right-Click to Inspect`,
          action: () => this.cb.onPickupTreasure(h.id),
        };
        return;
      }
    }

    // 4. Interactive Base Props
    for (const p of this.props) {
      const def = PROP_MAP[p.typeId];
      if (!def?.interactive) continue;
      if (Math.hypot(p.x - this.px, p.z - this.pz) < 3.4) {
        this.activePrompt = {
          label: `[E] Use ${def.name}`,
          action: () => this.cb.onInteractProp(p.id),
        };
        return;
      }
    }

    // 5. Farm Plots
    for (const fp of this.farmPlots) {
      if (Math.hypot(fp.x - this.px, fp.z - this.pz) < 3.0) {
        if (fp.stage >= 4) {
          this.activePrompt = { label: '[E] Harvest Crop', action: () => this.cb.onFarmAction('harvest', fp.id) };
        } else if (fp.cropId) {
          this.activePrompt = { label: '[E] Water Crop', sublabel: `Moisture ${Math.round(fp.moisture)}%`, action: () => this.cb.onFarmAction('water', fp.id) };
        } else {
          this.activePrompt = { label: '[E] Manage Farm Plot', action: () => this.cb.onOpenPanel('farm') };
        }
        return;
      }
    }

    // 6. Animals
    for (const a of this.animals) {
      if (Math.hypot(a.x - this.px, a.z - this.pz) < 3.2) {
        if (a.productReady >= 1) {
          this.activePrompt = { label: `[E] Collect from ${a.name}`, action: () => this.cb.onAnimalAction('collect', a.id) };
        } else {
          this.activePrompt = { label: `[E] Feed ${a.name}`, action: () => this.cb.onAnimalAction('feed', a.id) };
        }
        return;
      }
    }

    // 6.5 Discoverable & Rare Legendary NPCs
    for (const n of this.npcEntities) {
      if (Math.hypot(n.x - this.px, n.z - this.pz) < 4.5) {
        this.activePrompt = {
          label: `[E] Speak with ${n.def.name}`,
          sublabel: `${n.def.rare ? 'RARE LEGEND · ' : ''}${n.def.profession}`,
          action: () => this.cb.onInteractNpc(n.def.id),
        };
        return;
      }
    }

    // 6.6 Secret Underground Civilization Portals
    for (const ug of UNDERGROUND_CIVILIZATIONS) {
      if (Math.hypot(ug.entranceX - this.px, ug.entranceZ - this.pz) < 5.5) {
        this.activePrompt = {
          label: `[E] Enter ${ug.name}`,
          sublabel: `Underground Civilization · Danger ${ug.dangerLevel}`,
          action: () => this.cb.onEnterUnderground(ug.id),
        };
        return;
      }
    }

    // 6.7 Ancient Guardian Bosses
    for (const b of GUARDIAN_BOSSES) {
      const live = this.bosses.find((lb) => lb.id === b.id);
      if (live && !live.alive) continue;
      if (Math.hypot(b.x - this.px, b.z - this.pz) < 7.2) {
        this.activePrompt = {
          label: `[E] Strike ${b.name}`,
          sublabel: `${b.title} · HP ${live?.hp ?? b.maxHp}/${b.maxHp}`,
          action: () => this.cb.onAttackBoss(b.id, this.currentToolId === 'storm_breaker' ? 120 : 55),
        };
        return;
      }
    }

    // 6.75 Master World Landmarks
    for (const lm of MASTER_LANDMARKS) {
      if (Math.hypot(lm.x - this.px, lm.z - this.pz) < 9.5) {
        const known = this.profile?.discoveredLandmarks?.includes(lm.id);
        this.activePrompt = {
          label: known ? `[E] Inspect ${lm.name}` : `[E] Survey ${lm.name}`,
          sublabel: `${lm.regionName} · +$${lm.rewardGold} / +${lm.rewardXp} XP`,
          action: () => this.cb.onDiscoverLandmark(lm.id),
        };
        return;
      }
    }

    // 7. Physical Shopkeeper NPCs inside Great Oasis mud-brick shops (NO floating market prompt!)
    for (const sk of this.shopkeeperEntities) {
      if (Math.hypot(sk.x - this.px, sk.z - this.pz) < 4.2) {
        this.activePrompt = {
          label: `[E] Talk to ${sk.name}`,
          sublabel: `${sk.role} · Trade & Browse Shop`,
          action: () => this.cb.onOpenShop(sk.shopId),
        };
        return;
      }
    }

    // 7.2 Designated Water Collection Points (accessible shoreline steps, town well, stable cistern)
    if (this.cb.onOpenWaterStation) {
      for (const wc of WATER_COLLECTION_POINTS) {
        if (Math.hypot(wc.x - this.px, wc.z - this.pz) < wc.interactRadius) {
          this.activePrompt = {
            label: `[E] Collect Water`,
            sublabel: `${wc.name} · ${wc.waterQuality} water`,
            action: () => this.cb.onOpenWaterStation?.(wc),
          };
          return;
        }
      }
    }

    // 7.4 Camel Stable Keeper & Stable Workers / Office
    if (this.cb.onOpenCamelStable) {
      for (const sw of this.stableWorkers) {
        if (Math.hypot(sw.x - this.px, sw.z - this.pz) < 3.6) {
          this.activePrompt = {
            label: `[E] Speak with ${sw.def.name}`,
            sublabel: `Royal Camel Stable · ${sw.def.role.replace('_', ' ')}`,
            action: () => this.cb.onOpenCamelStable?.(null),
          };
          return;
        }
      }
      // Also allow interacting directly with any stable camel
      for (const c of this.stableCamels) {
        if (Math.hypot(c.x - this.px, c.z - this.pz) < 3.2) {
          this.activePrompt = {
            label: `[E] Interact with ${c.def.name}`,
            sublabel: `${c.def.type} camel · Care, Ride & Pack Cargo`,
            action: () => this.cb.onOpenCamelStable?.(c.def.id),
          };
          return;
        }
      }
    }

    // 7.8 Place or Pick Up Movable Furniture (chairs, tables, benches, crates, barrels, pots)
    if (this.carriedFurnitureId) {
      const fItem = this.furnitureItems.find((f) => f.id === this.carriedFurnitureId);
      if (fItem) {
        this.activePrompt = {
          label: `[E] Place ${fItem.label}`,
          sublabel: `[R] Rotate · ${fItem.massKg} kg`,
          action: () => {
            const fMesh = this.furnitureMeshes.get(fItem.id);
            const fy = getTerrainHeight(fItem.x, fItem.z);
            fItem.y = fy;
            if (fMesh) {
              fMesh.position.set(fItem.x, fy, fItem.z);
              fMesh.rotation.y = fItem.rotY;
            }
            saveMovableFurnitureState(this.furnitureItems);
            this.cb.onMoveFurniture?.({ id: fItem.id, x: fItem.x, y: fItem.y, z: fItem.z, rotY: fItem.rotY });
            this.carriedFurnitureId = null;
            desertAudio.playFurnitureMove();
          },
        };
        return;
      }
    }
    for (const fi of this.furnitureItems) {
      if (Math.hypot(fi.x - this.px, fi.z - this.pz) < 2.2) {
        this.activePrompt = {
          label: `[E] Move ${fi.label}`,
          sublabel: `${fi.massKg} kg · Press R to rotate`,
          action: () => {
            this.carriedFurnitureId = fi.id;
            desertAudio.playFurnitureMove();
          },
        };
        return;
      }
    }

    // 8. Pick up nearby movable loose physics props (lower priority than doors, treasures & NPCs)
    for (const dp of this.dynamicProps) {
      if (dp.body.massKg > 55) continue;
      if (Math.hypot(dp.body.x - this.px, dp.body.z - this.pz) < 1.95) {
        this.activePrompt = {
          label: `[E] Pick up ${dp.body.label}`,
          sublabel: `${dp.body.massKg} kg`,
          action: () => {
            dp.body.carried = true;
            dp.body.sleeping = false;
            this.carriedPropId = dp.body.id;
          },
        };
        return;
      }
    }

    // 9. Colossal Ancient Monuments discovery, photography, puzzle & restoration inspection
    for (const mon of ANCIENT_MONUMENTS) {
      if (Math.hypot(mon.x - this.px, mon.z - this.pz) < mon.radius + 8) {
        const known = this.profile?.discoveredLandmarks?.includes(mon.id);
        this.activePrompt = {
          label: known ? `[E] Explore ${mon.name}` : `[E] Survey ${mon.name}`,
          sublabel: `${mon.interiorLabel} · Puzzle & Restoration`,
          action: () => {
            if (this.cb.onOpenMonument) {
              this.cb.onOpenMonument(mon);
            } else {
              this.cb.onDiscoverLandmark(mon.id);
            }
          },
        };
        return;
      }
    }
  }

  private updateEntities(dt: number): void {
    const t = performance.now() * 0.001;
    // Shared full solid world colliders (walls, buildings, mountains, mesas, spires, temples, pillars, tents, landmarks, trees)
    const entityColliders = this.getActiveColliders();

    // Ambient desert wildlife: resting/grazing, fleeing leaps, sandstorm hunkering, slither, wing-flap, breathing, FULL wall/cliff/dune/water collision, herd separation & footprints
    const stormHunker = this.sandstormIntensity > 0.65;
    this.wildlifeCallTimer -= dt;
    const wildlifeCaps: PersonCapsule[] = [{ x: this.px, z: this.pz, radius: 0.46 }];
    for (const w of this.wildlife) {
      const distPlayer = Math.hypot(w.x - this.px, w.z - this.pz);
      const isFleeing = !w.isFlying && distPlayer < 9.5 && w.speciesId !== 'tortoise' && w.speciesId !== 'beetle';
      if (isFleeing) {
        w.resting = false;
        const fx = (w.x - this.px) / Math.max(0.1, distPlayer);
        const fz = (w.z - this.pz) / Math.max(0.1, distPlayer);
        const fleeSpd = w.speciesId === 'gazelle' ? 5.6 : w.speciesId === 'hare' ? 4.9 : 4.2;
        w.vx = fx * fleeSpd;
        w.vz = fz * fleeSpd;
        w.timer = 1.4;
        if (w.speciesId === 'gazelle' || w.speciesId === 'hare') {
          w.leapPhase += dt * 7.8;
        }
      } else if (!w.isFlying && stormHunker) {
        w.resting = true;
        w.vx *= Math.max(0, 1 - dt * 3.5);
        w.vz *= Math.max(0, 1 - dt * 3.5);
        w.leapPhase = 0;
      } else if (w.resting && !w.isFlying) {
        w.restTimer -= dt;
        w.vx *= Math.max(0, 1 - dt * 4.0);
        w.vz *= Math.max(0, 1 - dt * 4.0);
        w.leapPhase = 0;
        if (w.restTimer <= 0) {
          w.resting = false;
          w.timer = 2.6 + Math.random() * 4.2;
          const a = Math.random() * Math.PI * 2;
          const spd = w.speciesId === 'tortoise' || w.speciesId === 'beetle' ? 0.55 : w.speciesId === 'snake' ? 1.15 : 1.55;
          w.vx = Math.cos(a) * spd;
          w.vz = Math.sin(a) * spd;
        }
      } else {
        w.leapPhase = Math.max(0, w.leapPhase - dt * 6);
        w.timer -= dt;
        if (w.timer <= 0) {
          if (!w.isFlying && Math.random() < 0.28) {
            w.resting = true;
            w.restTimer = 2.2 + Math.random() * 4.5;
          } else {
            w.timer = 2.5 + Math.random() * 4.0;
            const a = Math.random() * Math.PI * 2;
            const spd = w.isFlying ? 4.8 : w.speciesId === 'tortoise' || w.speciesId === 'beetle' ? 0.55 : w.speciesId === 'snake' ? 1.15 : 1.55;
            w.vx = Math.cos(a) * spd;
            w.vz = Math.sin(a) * spd;
          }
        }
      }

      const prevX = w.x;
      const prevZ = w.z;
      const nxW = w.x + w.vx * dt;
      const nzW = w.z + w.vz * dt;
      if (!w.isFlying && isInWaterNavRestriction(nxW, nzW, 0.25)) {
        const clamped = clampOutsideWater(nxW, nzW, 1.35, false);
        const wRes = resolveEntityMovement(w.x, w.z, clamped.x, clamped.z, entityColliders, 0.45, 1.2);
        w.x = wRes.x;
        w.z = wRes.z;
        w.vx = clamped.normalX * 1.4;
        w.vz = clamped.normalZ * 1.4;
        w.timer = 1.8;
      } else if (!w.isFlying) {
        const wRad = w.speciesId === 'camel' ? 0.72 : w.speciesId === 'gazelle' ? 0.48 : 0.36;
        const wRes = resolveEntityMovement(w.x, w.z, nxW, nzW, entityColliders, wRad, 1.4);
        if (wRes.collided) {
          // Reflect smoothly away from solid wall/cliff/pillar/tent
          if (wRes.normalX !== 0) w.vx = Math.abs(w.vx) * wRes.normalX * 0.9;
          if (wRes.normalZ !== 0) w.vz = Math.abs(w.vz) * wRes.normalZ * 0.9;
          if (wRes.normalX === 0 && wRes.normalZ === 0) { w.vx = -w.vx; w.vz = -w.vz; }
          w.timer = 1.4;
        }
        // Keep wildlife from stacking inside player or herd mates, re-clamping against solid walls!
        const sepW = separateFromPeople(wRes.x, wRes.z, wRad, wildlifeCaps);
        if (sepW.pushed) {
          const re = resolveEntityMovement(wRes.x, wRes.z, sepW.x, sepW.z, entityColliders, wRad, 1.4);
          w.x = re.x;
          w.z = re.z;
        } else {
          w.x = wRes.x;
          w.z = wRes.z;
        }
        wildlifeCaps.push({ x: w.x, z: w.z, radius: wRad });
      } else {
        w.x = nxW;
        w.z = nzW;
      }

      const spdNow = Math.hypot(w.vx, w.vz);
      const movedDist = Math.hypot(w.x - prevX, w.z - prevZ);
      const leapY = !w.isFlying && isFleeing && (w.speciesId === 'gazelle' || w.speciesId === 'hare')
        ? Math.abs(Math.sin(w.leapPhase)) * (w.speciesId === 'gazelle' ? 0.68 : 0.34)
        : 0;
      const bobY = w.isFlying ? Math.sin(t * 1.4 + w.phase) * 0.8 : leapY;
      const hunkerOffset = !w.isFlying && stormHunker ? -0.06 * w.ageScale : 0;
      const visGround = Math.max(getTerrainHeight(w.x, w.z), this.getVisualTerrainHeight(w.x, w.z));
      const groundY = w.isFlying ? Math.max(WATER_LEVEL + 0.5, visGround) : visGround;
      w.mesh.position.set(w.x, groundY + w.altOffset + bobY + hunkerOffset, w.z);

      const moveYaw = spdNow > 0.05 ? Math.atan2(w.vx, w.vz) : w.mesh.rotation.y;
      if (spdNow > 0.05) {
        w.mesh.rotation.y = w.speciesId === 'snake'
          ? moveYaw + Math.sin(t * 6.5 + w.phase) * 0.16
          : moveYaw;
      }

      // Species-matched footprints within 45m (lean, throttled)
      if (!w.isFlying && distPlayer < 45 && movedDist > 0.002 && this.realismSys) {
        w.stepDist += movedDist;
        const stepEvery = w.speciesId === 'camel' ? 1.45 : w.speciesId === 'gazelle' ? 1.25 : 1.55;
        if (w.stepDist >= stepEvery) {
          w.stepDist = 0;
          if (w.speciesId === 'camel') {
            this.realismSys.spawnTrack(w.x, w.z, moveYaw, w.ageScale < 0.85 ? 'camel_young' : 'camel_adult', 0.9);
          } else if (w.speciesId === 'gazelle' || w.speciesId === 'fox') {
            this.realismSys.spawnTrack(w.x, w.z, moveYaw, 'sandal', 0.48);
          }
        }
      }

      // Occasional species-specific ambient calls when player is near
      if (distPlayer < 28 && this.wildlifeCallTimer <= 0) {
        w.callTimer -= dt;
        if (w.callTimer <= 0) {
          if (w.speciesId === 'fox') {
            desertAudio.playFoxCall();
            w.callTimer = 22 + Math.random() * 20;
            this.wildlifeCallTimer = 9;
          } else if (w.speciesId === 'gazelle') {
            desertAudio.playGazelleCall();
            w.callTimer = 24 + Math.random() * 22;
            this.wildlifeCallTimer = 9;
          } else if (w.speciesId === 'camel') {
            desertAudio.playCamelCall();
            w.callTimer = 26 + Math.random() * 24;
            this.wildlifeCallTimer = 9;
          }
        }
      }

      if (distPlayer < 90) {
        const breath = 1 + Math.sin(t * 2.4 + w.phase) * 0.025;
        w.mesh.scale.y = w.ageScale * (stormHunker && !w.isFlying ? 0.86 : 1) * breath;
        const ud = w.mesh.userData;
        if (ud.leftWing && ud.rightWing) {
          const flap = Math.sin(t * 7.8 + w.phase) * 0.65;
          ud.leftWing.rotation.z = flap;
          ud.rightWing.rotation.z = -flap;
        }
        if (Array.isArray(ud.legs)) {
          for (let li = 0; li < ud.legs.length; li++) {
            const leg = ud.legs[li] as THREE.Object3D;
            leg.rotation.x = spdNow > 0.08
              ? Math.sin(t * (3.5 + spdNow * 2.2) + li * Math.PI * 0.5 + w.phase) * Math.min(0.55, spdNow * 0.16)
              : leg.rotation.x * Math.max(0, 1 - dt * 5);
          }
        }
        if (ud.tail) ud.tail.rotation.y = Math.sin(t * (w.speciesId === 'snake' ? 7.0 : 4.2) + w.phase) * 0.35;
        if (ud.headGroup) {
          ud.headGroup.rotation.y = Math.sin(t * 1.3 + w.phase) * 0.25;
          ud.headGroup.rotation.x = w.resting && !w.isFlying ? 0.22 + Math.sin(t * 1.8 + w.phase) * 0.08 : 0;
        }
      }
    }

    // Pirate patrol & attack AI
    let anyCombat = false;
    for (const pr of this.pirates) {
      const dist = Math.hypot(this.px - pr.x, this.pz - pr.z);
      if (dist < 19 && Math.hypot(this.px, this.pz) > 54) {
        anyCombat = true;
        const dirX = (this.px - pr.x) / Math.max(0.01, dist);
        const dirZ = (this.pz - pr.z) / Math.max(0.01, dist);
        if (dist > 2.3) {
          const detour = steerAroundWater(pr.x, pr.z, this.px, this.pz, 0.3);
          const pDx = detour.x - pr.x;
          const pDz = detour.z - pr.z;
          const pD = Math.hypot(pDx, pDz) || 0.01;
          const nextPx = pr.x + (pDx / pD) * 3.8 * dt;
          const nextPz = pr.z + (pDz / pD) * 3.8 * dt;
          const pSafe = clampOutsideWater(nextPx, nextPz, 0.4, true);
          const pRes = resolveEntityMovement(pr.x, pr.z, pSafe.x, pSafe.z, entityColliders, 0.44, 1.78);
          pr.x = pRes.x;
          pr.z = pRes.z;
          pr.y = Math.max(pRes.groundY, this.getVisualTerrainHeight(pr.x, pr.z));
          pr.mesh.position.set(pr.x, pr.y, pr.z);
          pr.mesh.rotation.y = Math.atan2(pDx, pDz);
        } else {
          pr.cooldown -= dt;
          if (pr.cooldown <= 0) {
            pr.cooldown = 1.9;
            this.health = Math.max(0, this.health - 11);
            this.shakeAmp = 0.2;
            this.spawnBurst(this.px, this.py + 1.3, this.pz, 10, '#ef4444');
            if (this.health <= 0) {
              this.health = 65;
              this.cb.onPirateOutcome(false);
            }
          }
        }
      }
    }
    this.inCombat = anyCombat;

    // Shared person capsules for mutual NPC/crowd non-clipping
    const allCrowdCaps: PersonCapsule[] = [
      { x: this.px, z: this.pz, radius: 0.44, y: this.py },
      ...this.shopkeeperEntities.map((sk) => ({ x: sk.x, z: sk.z, radius: 0.44 })),
      ...this.npcEntities.map((n) => ({ x: n.x, z: n.z, radius: 0.42 })),
    ];

    // Animate Living Civilization Crowd (strict water-volume navigation, road-safe strolling, detour steering, anti-stuck recovery)
    const crowdRng = Math.random;
    for (let ci = 0; ci < this.crowd.length; ci++) {
      const c = this.crowd[ci];
      const distPlayer = Math.hypot(c.x - this.px, c.z - this.pz);
      if (c.pauseTimer > 0) {
        c.pauseTimer -= dt;
        if (c.pauseTimer <= 0) {
          const next = pickSafeLandPoint(0, 4, 10, 28, STATIC_WORLD_COLLIDERS, crowdRng, true, 0.9);
          c.targetX = next.x;
          c.targetZ = next.z;
          c.stuckTimer = 0;
          c.lastProgressX = c.x;
          c.lastProgressZ = c.z;
        }
      } else {
        const dxRaw = c.targetX - c.x;
        const dzRaw = c.targetZ - c.z;
        if (Math.hypot(dxRaw, dzRaw) < 0.9) {
          c.pauseTimer = 2.0 + Math.random() * 4.5;
        } else {
          // Steer cleanly around oasis lagoon if straight path would enter water
          const goal = steerAroundWater(c.x, c.z, c.targetX, c.targetZ, 0.5);
          const dx = goal.x - c.x;
          const dz = goal.z - c.z;
          const d = Math.hypot(dx, dz) || 0.01;
          let nx = c.x + (dx / d) * c.speed * dt;
          let nz = c.z + (dz / d) * c.speed * dt;

          // Hard water boundary check: pedestrians must NEVER step into water!
          if (isInWaterNavRestriction(nx, nz, 0.0)) {
            const safeW = clampOutsideWater(nx, nz, 1.45, false);
            nx = safeW.x;
            nz = safeW.z;
            const next = pickSafeLandPoint(0, 4, 10, 28, STATIC_WORLD_COLLIDERS, crowdRng, true, 0.9);
            c.targetX = next.x;
            c.targetZ = next.z;
          }

          const cRes = resolveEntityMovement(c.x, c.z, nx, nz, entityColliders, 0.42, 1.72);
          if (!cRes.collided) {
            const sep = separateFromPeople(cRes.x, cRes.z, 0.4, allCrowdCaps);
            const sepSafe = clampOutsideWater(sep.x, sep.z, 1.25, false);
            const re = sep.pushed
              ? resolveEntityMovement(cRes.x, cRes.z, sepSafe.x, sepSafe.z, entityColliders, 0.42, 1.72)
              : { x: sepSafe.x, z: sepSafe.z };
            c.x = re.x;
            c.z = re.z;
            c.mesh.rotation.y = Math.atan2(dx, dz);
          } else {
            c.x = cRes.x;
            c.z = cRes.z;
            const next = pickSafeLandPoint(0, 4, 10, 28, STATIC_WORLD_COLLIDERS, crowdRng, true, 0.9);
            c.targetX = next.x;
            c.targetZ = next.z;
            c.pauseTimer = 0.35;
          }

          // Anti-stuck recovery so pedestrians never freeze against banks or walls
          c.stuckTimer += dt;
          if (c.stuckTimer > 1.3) {
            if (Math.hypot(c.x - c.lastProgressX, c.z - c.lastProgressZ) < 0.25) {
              const next = pickSafeLandPoint(0, 4, 10, 28, STATIC_WORLD_COLLIDERS, crowdRng, true, 0.9);
              c.targetX = next.x;
              c.targetZ = next.z;
            }
            c.lastProgressX = c.x;
            c.lastProgressZ = c.z;
            c.stuckTimer = 0;
          }
        }
      }
      allCrowdCaps.push({ x: c.x, z: c.z, radius: 0.4 });
      c.mesh.position.set(c.x, Math.max(getTerrainHeight(c.x, c.z), this.getVisualTerrainHeight(c.x, c.z)), c.z);
      if (distPlayer < 48) {
        const ud = c.mesh.userData;
        const walking = c.pauseTimer <= 0;
        const swing = walking ? Math.sin(t * 6.5 + c.phase) * 0.42 : Math.sin(t * 2.1 + c.phase) * 0.06;
        if (ud.leftLeg) ud.leftLeg.rotation.x = swing;
        if (ud.rightLeg) ud.rightLeg.rotation.x = -swing;
        if (ud.leftArm) ud.leftArm.rotation.x = -swing * 0.8;
        if (ud.rightArm) ud.rightArm.rotation.x = swing * 0.8;
        if (ud.torsoGroup) ud.torsoGroup.position.y = 0.88 + Math.sin(t * 2.4 + c.phase) * 0.015;
        const cloak = c.mesh.getObjectByName('cloak_tail');
        if (cloak) cloak.rotation.x = 0.08 + Math.sin(t * 3.1 + c.phase) * (0.06 + this.sandstormIntensity * 0.14);
        if (ud.blinkMeshes && ud.blinkMeshes.length > 0) {
          c.blinkTimer -= dt;
          const closed = c.blinkTimer < 0.14;
          if (c.blinkTimer <= 0) c.blinkTimer = 2.8 + Math.random() * 4.0;
          for (const lid of ud.blinkMeshes) lid.scale.y = closed ? 1.0 : 0.1;
        }
      }
    }

    // Animate Discoverable & Rare NPCs (strict water avoidance, detour steering, anti-stuck, gaze toward player, blinking)
    for (const n of this.npcEntities) {
      const distPlayer = Math.hypot(n.x - this.px, n.z - this.pz);
      if (distPlayer > 110) continue;
      if (distPlayer < 6.0) {
        const targetYaw = Math.atan2(this.px - n.x, this.pz - n.z);
        n.mesh.rotation.y = targetYaw;
        n.talking = true;
      } else {
        n.talking = false;
        if (n.pauseTimer > 0) {
          n.pauseTimer -= dt;
          if (n.pauseTimer <= 0) {
            const safePt = pickSafeLandPoint(n.def.x, n.def.z, 0.5, Math.max(2, n.def.patrolRadius), STATIC_WORLD_COLLIDERS, Math.random, false, 0.8);
            n.targetX = safePt.x;
            n.targetZ = safePt.z;
          }
        } else {
          const rawDist = Math.hypot(n.targetX - n.x, n.targetZ - n.z);
          if (rawDist < 0.55) n.pauseTimer = 3 + Math.random() * 4;
          else {
            const goal = steerAroundWater(n.x, n.z, n.targetX, n.targetZ, 0.45);
            const dx = goal.x - n.x;
            const dz = goal.z - n.z;
            const d = Math.hypot(dx, dz) || 0.01;
            let nx = n.x + (dx / d) * 1.15 * dt;
            let nz = n.z + (dz / d) * 1.15 * dt;
            if (isInWaterNavRestriction(nx, nz, 0.0)) {
              const safeW = clampOutsideWater(nx, nz, 1.45, false);
              nx = safeW.x;
              nz = safeW.z;
              const alt = pickSafeLandPoint(n.def.x, n.def.z, 0.5, Math.max(2, n.def.patrolRadius), STATIC_WORLD_COLLIDERS, Math.random, false, 0.8);
              n.targetX = alt.x;
              n.targetZ = alt.z;
            }
            const nRes = resolveEntityMovement(n.x, n.z, nx, nz, entityColliders, 0.44, 1.72);
            const sep = separateFromPeople(nRes.x, nRes.z, 0.42, [{ x: this.px, z: this.pz, radius: 0.44, y: this.py }]);
            const sepSafe = clampOutsideWater(sep.x, sep.z, 1.25, false);
            const re = sep.pushed
              ? resolveEntityMovement(nRes.x, nRes.z, sepSafe.x, sepSafe.z, entityColliders, 0.44, 1.72)
              : { x: sepSafe.x, z: sepSafe.z };
            n.x = re.x;
            n.z = re.z;
            n.mesh.rotation.y = Math.atan2(dx, dz);

            n.stuckTimer += dt;
            if (n.stuckTimer > 1.5) {
              if (Math.hypot(n.x - n.lastProgressX, n.z - n.lastProgressZ) < 0.2) {
                const alt = pickSafeLandPoint(n.def.x, n.def.z, 0.5, Math.max(2, n.def.patrolRadius), STATIC_WORLD_COLLIDERS, Math.random, false, 0.8);
                n.targetX = alt.x;
                n.targetZ = alt.z;
              }
              n.lastProgressX = n.x;
              n.lastProgressZ = n.z;
              n.stuckTimer = 0;
            }
          }
        }
      }
      n.mesh.position.set(n.x, Math.max(getTerrainHeight(n.x, n.z), this.getVisualTerrainHeight(n.x, n.z)), n.z);
      const ud = n.mesh.userData;
      const walking = !n.talking && n.pauseTimer <= 0;
      const swing = walking ? Math.sin(t * 5.2 + n.phase) * 0.36 : 0;
      if (ud.leftLeg) ud.leftLeg.rotation.x = swing;
      if (ud.rightLeg) ud.rightLeg.rotation.x = -swing;
      if (ud.leftArm) ud.leftArm.rotation.x = n.talking ? -0.35 + Math.sin(t * 4.5) * 0.2 : -swing * 0.7;
      if (ud.rightArm) ud.rightArm.rotation.x = n.talking ? -0.25 + Math.cos(t * 3.8) * 0.18 : swing * 0.7;
      if (ud.torsoGroup) ud.torsoGroup.position.y = 0.88 + Math.sin(t * 2.2 + n.phase) * 0.018;
      const cloak = n.mesh.getObjectByName('cloak_tail');
      if (cloak) cloak.rotation.x = 0.08 + Math.sin(t * 2.9 + n.phase) * (0.06 + this.sandstormIntensity * 0.14);
      if (ud.mouthMesh) {
        ud.mouthMesh.scale.y = n.talking ? 1.0 + Math.abs(Math.sin(t * 14)) * 1.9 : 1.0;
      }
      if (ud.blinkMeshes && ud.blinkMeshes.length > 0) {
        n.blinkTimer -= dt;
        const closed = n.blinkTimer < 0.13;
        if (n.blinkTimer <= 0) n.blinkTimer = 2.4 + Math.random() * 3.6;
        for (const lid of ud.blinkMeshes) lid.scale.y = closed ? 1.0 : 0.1;
      }
    }

    // Update Stable Workers daily routines
    for (const sw of this.stableWorkers) {
      const wp = sw.def.waypoints[sw.wpIndex % sw.def.waypoints.length];
      const dx = wp.x - sw.x;
      const dz = wp.z - sw.z;
      const dist = Math.hypot(dx, dz);
      if (sw.pauseTimer > 0) {
        sw.pauseTimer -= dt;
        if (sw.pauseTimer <= 0) {
          sw.wpIndex = (sw.wpIndex + 1) % sw.def.waypoints.length;
        }
      } else if (dist < 0.75) {
        sw.pauseTimer = 3.5 + Math.random() * 4.5;
      } else {
        const goal = steerAroundWater(sw.x, sw.z, wp.x, wp.z, 0.5);
        const gx = goal.x - sw.x;
        const gz = goal.z - sw.z;
        const gd = Math.hypot(gx, gz) || 0.01;
        const safe = clampOutsideWater(sw.x + (gx / gd) * 1.45 * dt, sw.z + (gz / gd) * 1.45 * dt, 1.35, false);
        const swRes = resolveEntityMovement(sw.x, sw.z, safe.x, safe.z, entityColliders, 0.42, 1.72);
        sw.x = swRes.x;
        sw.z = swRes.z;
        sw.mesh.rotation.y = Math.atan2(gx, gz);
      }
      sw.mesh.position.set(sw.x, Math.max(getTerrainHeight(sw.x, sw.z), this.getVisualTerrainHeight(sw.x, sw.z)), sw.z);
      const ud = sw.mesh.userData;
      const walking = sw.pauseTimer <= 0;
      const swing = walking ? Math.sin(t * 5.8 + sw.phase) * 0.36 : Math.sin(t * 2.5 + sw.phase) * 0.14;
      if (ud.leftLeg) ud.leftLeg.rotation.x = walking ? swing : 0;
      if (ud.rightLeg) ud.rightLeg.rotation.x = walking ? -swing : 0;
      if (ud.leftArm) ud.leftArm.rotation.x = -swing * 0.85;
      if (ud.rightArm) ud.rightArm.rotation.x = swing * 0.85;
    }

    // Update Living Camels (walk, sit, rise, eat hay, drink trough, turn head, react to player, call, footprints!)
    for (const c of this.stableCamels) {
      const distPlayer = Math.hypot(c.x - this.px, c.z - this.pz);
      if (distPlayer > 110) continue;

      c.timer -= dt;
      if (c.timer <= 0) {
        const roll = Math.random();
        if (roll < 0.34) {
          c.state = 'walk';
          c.timer = 4.0 + Math.random() * 4.0;
          if (c.def.homeZone === 'stall') {
            c.targetX = c.def.defaultX + (Math.random() - 0.5) * 1.6;
            c.targetZ = c.def.defaultZ + (Math.random() - 0.5) * 1.4;
          } else {
            c.targetX = 48.2 + Math.random() * 7.8;
            c.targetZ = -4.8 + Math.random() * 13.4;
          }
        } else if (roll < 0.52) {
          c.state = 'eat';
          c.timer = 4.2 + Math.random() * 3.0;
        } else if (roll < 0.68) {
          c.state = 'drink';
          c.timer = 3.8 + Math.random() * 2.8;
        } else if (roll < 0.84) {
          c.state = 'sit';
          c.timer = 5.0 + Math.random() * 4.0;
        } else {
          c.state = 'idle';
          c.timer = 3.2 + Math.random() * 3.5;
        }
      }

      const ud = c.mesh.userData;
      const bodyRoot = ud.bodyRoot as THREE.Object3D | undefined;
      const neckPivot = ud.neckPivot as THREE.Object3D | undefined;
      const headGrp = ud.headGrp as THREE.Object3D | undefined;
      const tailPivot = ud.tailPivot as THREE.Object3D | undefined;
      const legs = ud.legs as THREE.Object3D[] | undefined;

      let walking = false;
      if (c.state === 'walk') {
        const dx = c.targetX - c.x;
        const dz = c.targetZ - c.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.35) {
          walking = true;
          const spd = c.def.type === 'young' ? 1.15 : 0.88;
          const nextCx = c.x + (dx / d) * spd * dt;
          const nextCz = c.z + (dz / d) * spd * dt;
          const cSafe = clampOutsideWater(nextCx, nextCz, 1.25, false);
          const camRes = resolveEntityMovement(c.x, c.z, cSafe.x, cSafe.z, entityColliders, 0.72, 1.9);
          c.x = camRes.x;
          c.z = camRes.z;
          if (camRes.collided) c.state = 'idle';
          const targetYaw = Math.atan2(dx, dz);
          let diff = targetYaw - c.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          c.yaw += diff * Math.min(1, dt * 3.0);
          c.stepDist += spd * dt;
          if (c.stepDist > 1.4 && distPlayer < 40) {
            c.stepDist = 0;
            this.realismSys?.spawnTrack(c.x, c.z, c.yaw, c.def.type === 'young' ? 'camel_young' : 'camel_adult', 1.0);
          }
        } else {
          c.state = 'idle';
        }
      }

      // Smoothly lower/raise camel body when sitting vs standing
      const targetBodyY = c.state === 'sit' ? 0.68 : 1.48;
      if (bodyRoot) bodyRoot.position.y += (targetBodyY - bodyRoot.position.y) * Math.min(1, dt * 3.5);
      // Neck nod down for eating hay / drinking from troughs
      const targetNeckX = c.state === 'eat' || c.state === 'drink'
        ? 0.92 + Math.sin(t * 2.8 + c.phase) * 0.1
        : Math.sin(t * 1.1 + c.phase) * 0.05;
      if (neckPivot) neckPivot.rotation.x += (targetNeckX - neckPivot.rotation.x) * Math.min(1, dt * 4.0);
      // Turn head gently toward nearby player
      if (headGrp) {
        let lookY = Math.sin(t * 0.8 + c.phase) * 0.22;
        if (distPlayer < 8.5) {
          const toP = Math.atan2(this.px - c.x, this.pz - c.z) - c.yaw;
          lookY = Math.max(-0.75, Math.min(0.75, Math.sin(toP)));
        }
        headGrp.rotation.y += (lookY - headGrp.rotation.y) * Math.min(1, dt * 3.0);
      }
      if (tailPivot) tailPivot.rotation.z = Math.sin(t * 2.6 + c.phase) * 0.22;
      if (legs) {
        legs.forEach((leg, li) => {
          const ang = c.state === 'sit'
            ? (li < 2 ? -1.15 : 1.15)
            : walking ? Math.sin(t * 4.6 + li * Math.PI * 0.5 + c.phase) * 0.36 : 0;
          leg.rotation.x += (ang - leg.rotation.x) * Math.min(1, dt * 5.0);
        });
      }
      c.mesh.position.set(c.x, Math.max(getTerrainHeight(c.x, c.z), this.getVisualTerrainHeight(c.x, c.z)), c.z);
      c.mesh.rotation.y = c.yaw;

      // Occasional natural camel vocalization when nearby
      if (distPlayer < 16) {
        c.callTimer -= dt;
        if (c.callTimer <= 0) {
          c.callTimer = 18 + Math.random() * 20;
          desertAudio.playCamelCall();
        }
      }
    }

    // Update Water-Carrying NPCs (strictly dry land, carry clay jars/buckets, realistic stoop & fill splash!)
    for (const wc of this.waterCarriers) {
      const distPlayer = Math.hypot(wc.x - this.px, wc.z - this.pz);
      if (distPlayer > 110) continue;
      const ud = wc.mesh.userData;
      if (wc.phase === 'collecting') {
        wc.timer -= dt;
        wc.mesh.rotation.y = Math.atan2(wc.station.faceX - wc.x, wc.station.faceZ - wc.z);
        if (ud.torsoGroup) (ud.torsoGroup as THREE.Object3D).rotation.x = 0.48 + Math.sin(t * 5.0 + wc.animPhase) * 0.08;
        if (Math.random() < dt * 2.5 && distPlayer < 35) {
          this.spawnBurst(wc.station.faceX * 0.15 + wc.x * 0.85, getTerrainHeight(wc.x, wc.z) + 0.35, wc.station.faceZ * 0.15 + wc.z * 0.85, 2, '#7dd3fc');
        }
        if (wc.timer <= 0) {
          if (ud.torsoGroup) (ud.torsoGroup as THREE.Object3D).rotation.x = 0;
          wc.phase = 'to_home';
        }
      } else if (wc.phase === 'resting') {
        wc.timer -= dt;
        if (wc.timer <= 0) wc.phase = 'to_water';
      } else {
        const tx = wc.phase === 'to_water' ? wc.station.x : wc.homeX;
        const tz = wc.phase === 'to_water' ? wc.station.z : wc.homeZ;
        const dRaw = Math.hypot(tx - wc.x, tz - wc.z);
        if (dRaw < 0.85) {
          if (wc.phase === 'to_water') {
            wc.phase = 'collecting';
            wc.timer = 4.2;
          } else {
            wc.phase = 'resting';
            wc.timer = 5.0 + Math.random() * 4.0;
          }
        } else {
          const goal = steerAroundWater(wc.x, wc.z, tx, tz, 0.55);
          const dx = goal.x - wc.x;
          const dz = goal.z - wc.z;
          const d = Math.hypot(dx, dz) || 0.01;
          const nx = wc.x + (dx / d) * 1.25 * dt;
          const nz = wc.z + (dz / d) * 1.25 * dt;
          const safe = clampOutsideWater(nx, nz, 1.35, false);
          const wcRes = resolveEntityMovement(wc.x, wc.z, safe.x, safe.z, entityColliders, 0.42, 1.72);
          wc.x = wcRes.x;
          wc.z = wcRes.z;
          wc.mesh.rotation.y = Math.atan2(dx, dz);
          const swing = Math.sin(t * 5.2 + wc.animPhase) * 0.34;
          if (ud.leftLeg) ud.leftLeg.rotation.x = swing;
          if (ud.rightLeg) ud.rightLeg.rotation.x = -swing;
          if (ud.leftArm) ud.leftArm.rotation.x = -swing * 0.5;
          if (ud.rightArm) ud.rightArm.rotation.x = -0.55; // steady carried jar/bucket
        }
      }
      wc.mesh.position.set(wc.x, Math.max(getTerrainHeight(wc.x, wc.z), this.getVisualTerrainHeight(wc.x, wc.z)), wc.z);
      // Raise carried filled jar cleanly toward shoulder on return trip
      wc.prop.position.set(0.28, wc.phase === 'to_home' ? 1.02 : 0.78, 0.24);
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.vy -= 9.5 * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.z += pt.vz * dt;
    }
    for (let i = 0; i < this.maxParticles; i++) {
      if (i < this.particles.length) {
        this.particlePositions[i * 3] = this.particles[i].x;
        this.particlePositions[i * 3 + 1] = this.particles[i].y;
        this.particlePositions[i * 3 + 2] = this.particles[i].z;
      } else {
        this.particlePositions[i * 3 + 1] = -999;
      }
    }
    this.particlePoints.geometry.attributes.position.needsUpdate = true;

    // Weather-reactive dust / rain particle stream
    const count = this.sandPositions.length / 3;
    const isRain = this.weather === 'rain' || this.weather === 'thunderstorm';
    const wind = isRain ? 2.0 : 3.2 + this.sandstormIntensity * 18;
    const fall = isRain ? 22.0 : 0.25;
    for (let i = 0; i < count; i++) {
      let sx = this.sandPositions[i * 3] + wind * dt;
      let sy = this.sandPositions[i * 3 + 1] - fall * dt;
      if (sx > 45) sx -= 90;
      if (sy < 0) sy += 18;
      this.sandPositions[i * 3] = sx;
      this.sandPositions[i * 3 + 1] = sy;
    }
    this.sandPoints.position.set(this.px, this.py, this.pz);
    const spMat = this.sandPoints.material as THREE.PointsMaterial;
    spMat.color.set(isRain ? '#a9d1f5' : '#ebd3a2');
    spMat.opacity = isRain ? 0.62 : 0.22 + this.sandstormIntensity * 0.55;
    this.sandPoints.geometry.attributes.position.needsUpdate = true;
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.cleanupListeners();
    if (this.currentToolMesh) {
      disposeToolObject(this.currentToolMesh);
      this.currentToolMesh = null;
    }
    this.starPoints?.geometry?.dispose();
    (this.starPoints?.material as THREE.Material | undefined)?.dispose();
    this.particlePoints?.geometry?.dispose();
    (this.particlePoints?.material as THREE.Material | undefined)?.dispose();
    this.sandPoints?.geometry?.dispose();
    (this.sandPoints?.material as THREE.Material | undefined)?.dispose();
    this.realismSys?.dispose();
    this.mountainWorld?.dispose();
    this.livingWorld?.dispose();
    this.atmosphereSys?.dispose();
    this.megaTemples?.dispose();
    this.mats.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
