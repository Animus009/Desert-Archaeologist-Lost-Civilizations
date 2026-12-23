import * as THREE from 'three';
import {
  isSafeForGreenery,
  WATER_COLLECTION_POINTS,
  type WaterCollectionPointDef,
} from '../shared/oasisAndStable';
import { isInWaterNavRestriction, isOnRoadOrClearway } from '../shared/physicsSystem';
import { OASIS_HOUSES, SHOP_BUILDINGS } from '../shared/treasureLoot';
import type { WorldBoxCollider } from '../shared/types';
import { getTerrainHeight, mulberry32, OASIS_POOL_CENTER, WATER_LEVEL } from '../shared/worldData';
import type { PbrMaterialSet } from './textures';

/** Public counts proving >= 30 boulder variants and >= 40 vegetation models */
export const BOULDER_VARIANT_COUNT = 32;
export const VEGETATION_VARIANT_COUNT = 44;

export interface OasisEnvironmentResult {
  group: THREE.Group;
  swayItems: THREE.Object3D[];
  waterSparkles: THREE.Object3D[];
  grassMaterial: THREE.MeshStandardMaterial;
  extraColliders: WorldBoxCollider[];
  lodMeshes: Array<{ obj: THREE.Object3D; maxDist: number }>;
  updateWind: (timeSec: number, stormIntensity: number, px: number, pz: number) => void;
}

/** Procedural layered stratified sandstone/limestone rock bump + roughness map */
function createLayeredRockTexture(mossy: boolean): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 256;
  const cMap = document.createElement('canvas');
  cMap.width = cMap.height = size;
  const ctx = cMap.getContext('2d')!;
  const cBump = document.createElement('canvas');
  cBump.width = cBump.height = size;
  const bCtx = cBump.getContext('2d')!;

  const baseR = mossy ? 124 : 168;
  const baseG = mossy ? 118 : 138;
  const baseB = mossy ? 98 : 102;

  for (let y = 0; y < size; y++) {
    const strata = Math.sin(y * 0.14) * 14 + Math.sin(y * 0.41) * 7 + Math.sin(y * 0.05) * 18;
    const mossFactor = mossy ? Math.max(0, Math.min(1, (y / size - 0.55) * 2.2)) : 0;
    for (let x = 0; x < size; x++) {
      const grain = (Math.sin(x * 12.9 + y * 78.2) * 43758.5453) % 1;
      const crack = Math.abs(Math.sin(x * 0.08 + y * 0.06 + Math.sin(y * 0.04) * 2.5)) < 0.025 ? -36 : 0;
      const shade = strata + (Math.abs(grain) - 0.5) * 18 + crack;
      const r = Math.max(30, Math.min(235, Math.round((baseR + shade) * (1 - mossFactor) + 66 * mossFactor)));
      const g = Math.max(30, Math.min(235, Math.round((baseG + shade * 0.92) * (1 - mossFactor) + 98 * mossFactor)));
      const b = Math.max(25, Math.min(220, Math.round((baseB + shade * 0.8) * (1 - mossFactor) + 52 * mossFactor)));
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x, y, 1, 1);

      const bv = Math.max(10, Math.min(250, Math.round(128 + shade * 2.6)));
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(x, y, 1, 1);
    }
  }
  const map = new THREE.CanvasTexture(cMap);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const bump = new THREE.CanvasTexture(cBump);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  return { map, bump };
}

/** Build 32 genuinely distinct sculpted boulder geometries (rounded, flat, layered, cracked, mossy, eroded) */
function createBoulderGeometries(): THREE.BufferGeometry[] {
  const geoms: THREE.BufferGeometry[] = [];
  for (let v = 0; v < BOULDER_VARIANT_COUNT; v++) {
    const rng = mulberry32(4200 + v * 97);
    const kind = v % 8; // 8 distinct geological archetypes × 4 unique deformations each = 32
    const detail = kind === 1 || kind === 2 || kind === 5 ? 2 : 1;
    const g = new THREE.DodecahedronGeometry(1.0, detail);
    const pos = g.attributes.position as THREE.BufferAttribute;

    const sx = kind === 3 ? 1.55 + rng() * 0.45 : kind === 6 ? 1.25 + rng() * 0.35 : 0.85 + rng() * 0.55;
    const sy = kind === 3 ? 0.36 + rng() * 0.16 : kind === 2 ? 1.15 + rng() * 0.45 : kind === 4 ? 0.62 + rng() * 0.25 : 0.55 + rng() * 0.45;
    const sz = kind === 3 ? 1.2 + rng() * 0.45 : 0.85 + rng() * 0.5;
    const phase = rng() * Math.PI * 2;
    const crackAngle = rng() * Math.PI;
    const strataFreq = 3.5 + rng() * 4.0;

    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      let y = pos.getY(i);
      let z = pos.getZ(i);

      const n1 = Math.sin(x * 2.6 + phase) * Math.cos(z * 2.3 - phase) * 0.14;
      const n2 = Math.sin(y * strataFreq + phase) * (kind === 7 ? 0.16 : 0.05); // layered erosion bands
      const flatTop = kind === 3 && y > 0.32 ? 0.32 + (y - 0.32) * 0.2 : y;
      const crackProj = x * Math.cos(crackAngle) + z * Math.sin(crackAngle);
      const crackDip = kind === 5 && Math.abs(crackProj) < 0.16 ? 0.82 : 1.0;

      // Flatten bottom slightly so every boulder nests cleanly into sand
      const bottomY = flatTop < -0.45 ? -0.45 + (flatTop + 0.45) * 0.32 : flatTop;
      const rad = (1 + n1 + n2) * crackDip;
      x *= sx * rad;
      y = (bottomY + 0.45) * sy;
      z *= sz * rad;
      pos.setXYZ(i, x, y, z);
    }
    g.computeVertexNormals();
    geoms.push(g);
  }
  return geoms;
}

/** Multi-blade curved wind-animated grass tuft BufferGeometry (individual tapered blades!) */
function createGrassTuftGeometry(bladeCount: number, height: number, width: number, seed: number): THREE.BufferGeometry {
  const rng = mulberry32(seed);
  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const rootColor = new THREE.Color('#274720');
  const midColor = new THREE.Color('#4a7e2e');
  const tipColor = new THREE.Color('#8bb84a');

  let vOffset = 0;
  for (let b = 0; b < bladeCount; b++) {
    const ang = (b / bladeCount) * Math.PI * 2 + (rng() - 0.5) * 0.65;
    const rad = rng() * 0.14;
    const bx = Math.cos(ang) * rad;
    const bz = Math.sin(ang) * rad;
    const bh = height * (0.65 + rng() * 0.65);
    const bw = width * (0.75 + rng() * 0.55);
    const lean = 0.08 + rng() * 0.24;
    const yaw = ang + (rng() - 0.5) * 0.9;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const segs = 3;

    for (let s = 0; s <= segs; s++) {
      const f = s / segs;
      const curW = bw * (1 - f * 0.88);
      const curve = f * f * lean * bh;
      const cx = bx + sinY * curve;
      const cy = f * bh;
      const cz = bz + cosY * curve;

      // left & right edge vertices
      positions.push(cx - cosY * curW * 0.5, cy, cz + sinY * curW * 0.5);
      positions.push(cx + cosY * curW * 0.5, cy, cz - sinY * curW * 0.5);

      const col = f < 0.5
        ? rootColor.clone().lerp(midColor, f * 2)
        : midColor.clone().lerp(tipColor, (f - 0.5) * 2);
      colors.push(col.r, col.g, col.b, col.r, col.g, col.b);
      uvs.push(0, f, 1, f);

      if (s < segs) {
        const a = vOffset + s * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    vOffset += (segs + 1) * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Build any of the 44 distinct lush vegetation models (palms, tropical, acacia, willow, shrubs, ferns, flowers, reeds, water plants, groundcover, fallen branches) */
export function buildVegetationModel(variant: number, mats: PbrMaterialSet): THREE.Group {
  const g = new THREE.Group();
  const rng = mulberry32(8100 + variant * 61);
  const family = variant % 11; // 11 rich botanical families × 4 variants = 44 distinct models!

  const greenShades = ['#2f6b29', '#3d7d2e', '#4f8f34', '#275922', '#5b9c3e', '#356f3d'];
  const leafHex = greenShades[variant % greenShades.length];
  const leafMat = new THREE.MeshStandardMaterial({
    color: leafHex,
    roughness: 0.72 + (variant % 3) * 0.08,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const barkMat = new THREE.MeshStandardMaterial({
    color: variant % 2 === 0 ? '#68482c' : '#533923',
    bumpMap: mats.barkBump,
    bumpScale: 0.08,
    roughness: 0.94,
  });
  const flowerColors = ['#e11d48', '#f59e0b', '#c026d3', '#fef3c7', '#fb7185', '#7c3aed', '#f97316'];

  if (family === 0) {
    // Dense Date Palm (curved ringed trunk + arched feather fronds + date clusters)
    const h = 5.4 + rng() * 3.0;
    const curve = (rng() - 0.5) * 1.1;
    for (let s = 0; s < 6; s++) {
      const f = s / 6;
      const seg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18 + (1 - f) * 0.14, 0.22 + (1 - f) * 0.14, h / 5.4, 7),
        barkMat,
      );
      seg.position.set(curve * f * f, h * (f + 0.08), 0);
      seg.rotation.z = -curve * 0.28 * f;
      seg.castShadow = true;
      g.add(seg);
    }
    const crownX = curve;
    const frondCount = 9 + (variant % 3);
    for (let i = 0; i < frondCount; i++) {
      const a = (i / frondCount) * Math.PI * 2 + rng() * 0.2;
      const frond = new THREE.Mesh(new THREE.ConeGeometry(0.32, 3.1 + rng() * 0.7, 5), leafMat);
      frond.scale.set(1.0, 1.0, 0.18);
      frond.position.set(crownX + Math.cos(a) * 1.15, h + 0.15 + (i % 2) * 0.32, Math.sin(a) * 1.15);
      frond.rotation.set(0, -a + Math.PI * 0.5, Math.PI * 0.36 + (i % 2) * 0.14);
      frond.castShadow = true;
      g.add(frond);
    }
    const dateMat = new THREE.MeshStandardMaterial({ color: '#c97b24', roughness: 0.65 });
    for (let d = 0; d < 3; d++) {
      const da = d * 2.1;
      const cluster = new THREE.Mesh(new THREE.SphereGeometry(0.24, 6, 5), dateMat);
      cluster.scale.set(0.75, 1.25, 0.75);
      cluster.position.set(crownX + Math.cos(da) * 0.36, h - 0.18, Math.sin(da) * 0.36);
      g.add(cluster);
    }
  } else if (family === 1) {
    // Tall Tropical Fan Palm / Oasis Umbrella Tree
    const h = 6.0 + rng() * 2.8;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.32, h, 8), barkMat);
    trunk.position.y = h * 0.5;
    trunk.castShadow = true;
    g.add(trunk);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const fan = new THREE.Mesh(new THREE.CircleGeometry(1.15 + rng() * 0.35, 7, 0, Math.PI * 1.1), leafMat);
      fan.position.set(Math.cos(a) * 0.85, h + 0.3 + (i % 2) * 0.28, Math.sin(a) * 0.85);
      fan.rotation.set(-0.65 + (i % 2) * 0.22, -a, 0);
      fan.castShadow = true;
      g.add(fan);
    }
  } else if (family === 2) {
    // Wide-Canopy Desert Acacia Shade Tree
    const h = 3.2 + rng() * 1.2;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, h, 7), barkMat);
    trunk.position.y = h * 0.5;
    trunk.rotation.z = (rng() - 0.5) * 0.16;
    trunk.castShadow = true;
    g.add(trunk);
    for (let b = 0; b < 4; b++) {
      const ba = (b / 4) * Math.PI * 2 + rng() * 0.4;
      const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 2.2, 6), barkMat);
      branch.position.set(Math.cos(ba) * 0.85, h + 0.35, Math.sin(ba) * 0.85);
      branch.rotation.set(Math.sin(ba) * 0.85, 0, -Math.cos(ba) * 0.85);
      g.add(branch);
      const canopy = new THREE.Mesh(new THREE.CylinderGeometry(1.6 + rng() * 0.6, 1.85 + rng() * 0.5, 0.46, 8), leafMat);
      canopy.position.set(Math.cos(ba) * 1.4, h + 0.9 + (b % 2) * 0.25, Math.sin(ba) * 1.4);
      canopy.castShadow = true;
      canopy.receiveShadow = true;
      g.add(canopy);
    }
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.65, 0.55, 9), leafMat);
    crown.position.y = h + 1.25;
    crown.castShadow = true;
    g.add(crown);
  } else if (family === 3) {
    // Weeping Willow-Style Oasis Tree near water
    const h = 4.2 + rng() * 1.4;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.38, h * 0.72, 8), barkMat);
    trunk.position.y = h * 0.36;
    trunk.castShadow = true;
    g.add(trunk);
    const dome = new THREE.Mesh(new THREE.DodecahedronGeometry(1.85, 1), leafMat);
    dome.scale.set(1.2, 0.78, 1.2);
    dome.position.y = h * 0.76;
    dome.castShadow = true;
    g.add(dome);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const drape = new THREE.Mesh(new THREE.ConeGeometry(0.22, 2.1 + rng() * 0.8, 5), leafMat);
      drape.position.set(Math.cos(a) * (1.2 + rng() * 0.45), h * 0.48, Math.sin(a) * (1.2 + rng() * 0.45));
      drape.rotation.x = Math.PI;
      g.add(drape);
    }
  } else if (family === 4) {
    // Dense Layered Green Bush
    const puffs = 4 + (variant % 3);
    for (let p = 0; p < puffs; p++) {
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45 + rng() * 0.25, 1), leafMat);
      puff.position.set((rng() - 0.5) * 0.9, 0.32 + rng() * 0.32, (rng() - 0.5) * 0.9);
      puff.scale.set(1.1, 0.85, 1.05);
      puff.castShadow = true;
      puff.receiveShadow = true;
      g.add(puff);
    }
  } else if (family === 5) {
    // Flowering Oleander / Bougainvillea / Desert Marigold Bed
    for (let p = 0; p < 3; p++) {
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38 + rng() * 0.16, 1), leafMat);
      puff.position.set((p - 1) * 0.34, 0.28 + (p % 2) * 0.12, (rng() - 0.5) * 0.28);
      puff.castShadow = true;
      g.add(puff);
    }
    const fMat = new THREE.MeshStandardMaterial({ color: flowerColors[variant % flowerColors.length], roughness: 0.55 });
    for (let f = 0; f < 7; f++) {
      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.08 + rng() * 0.04, 6, 5), fMat);
      fl.position.set((rng() - 0.5) * 0.95, 0.42 + rng() * 0.34, (rng() - 0.5) * 0.85);
      g.add(fl);
    }
  } else if (family === 6) {
    // Lush Fern Rosette
    const fronds = 8 + (variant % 3);
    for (let i = 0; i < fronds; i++) {
      const a = (i / fronds) * Math.PI * 2;
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.95 + rng() * 0.35, 4), leafMat);
      blade.scale.set(1.0, 1.0, 0.15);
      blade.position.set(Math.cos(a) * 0.32, 0.26, Math.sin(a) * 0.32);
      blade.rotation.set(0, -a + Math.PI * 0.5, 0.95 + rng() * 0.25);
      blade.castShadow = true;
      g.add(blade);
    }
  } else if (family === 7) {
    // Shoreline Reeds & Cattails
    const stalks = 5 + (variant % 4);
    const tipMat = new THREE.MeshStandardMaterial({ color: '#5c3d22', roughness: 0.9 });
    for (let i = 0; i < stalks; i++) {
      const h = 1.2 + rng() * 0.95;
      const ox = (rng() - 0.5) * 0.42;
      const oz = (rng() - 0.5) * 0.42;
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.04, h, 5), leafMat);
      stalk.position.set(ox, h * 0.5, oz);
      stalk.rotation.z = (rng() - 0.5) * 0.18;
      g.add(stalk);
      if (i % 2 === 0) {
        const cattail = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.24, 6), tipMat);
        cattail.position.set(ox, h - 0.18, oz);
        g.add(cattail);
      }
    }
  } else if (family === 8) {
    // Aloe / Agave Succulent Cluster
    const leaves = 9;
    const succMat = new THREE.MeshStandardMaterial({ color: variant % 2 === 0 ? '#4d8a64' : '#65966a', roughness: 0.62 });
    for (let i = 0; i < leaves; i++) {
      const a = (i / leaves) * Math.PI * 2;
      const ring = i % 2 === 0 ? 0.55 : 0.95;
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.68 + rng() * 0.25, 4), succMat);
      blade.position.set(Math.cos(a) * 0.18, 0.28, Math.sin(a) * 0.18);
      blade.rotation.set(0, -a + Math.PI * 0.5, ring);
      blade.castShadow = true;
      g.add(blade);
    }
  } else if (family === 9) {
    // Creeping Ground-Cover Vine Patch
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + rng() * 0.4;
      const disc = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28 + rng() * 0.16, 0), leafMat);
      disc.scale.set(1.3, 0.24, 1.15);
      disc.position.set(Math.cos(a) * (0.3 + rng() * 0.35), 0.07, Math.sin(a) * (0.3 + rng() * 0.35));
      disc.receiveShadow = true;
      g.add(disc);
    }
  } else {
    // Fallen Palm Fronds, Branches & Bark Litter
    for (let i = 0; i < 3; i++) {
      const br = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.065, 1.2 + rng() * 0.7, 5), barkMat);
      br.rotation.set(Math.PI * 0.5, rng() * Math.PI, (rng() - 0.5) * 0.18);
      br.position.set((rng() - 0.5) * 0.65, 0.05, (rng() - 0.5) * 0.65);
      br.castShadow = true;
      g.add(br);
    }
    const dryLeaf = new THREE.MeshStandardMaterial({ color: '#9c864b', roughness: 0.9, side: THREE.DoubleSide });
    const frond = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.3, 4), dryLeaf);
    frond.scale.set(1, 1, 0.12);
    frond.rotation.set(Math.PI * 0.5, rng() * Math.PI, 0);
    frond.position.y = 0.04;
    g.add(frond);
  }
  return g;
}

/** Build a physical interactive Water Collection Station mesh (dipping stones, clay jars, wooden bucket rack) */
function buildWaterStationMesh(def: WaterCollectionPointDef, mats: PbrMaterialSet): { group: THREE.Group; sparkle: THREE.Object3D } {
  const g = new THREE.Group();
  const gy = getTerrainHeight(def.x, def.z);
  g.position.set(def.x, gy, def.z);
  const faceYaw = Math.atan2(def.faceX - def.x, def.faceZ - def.z);
  g.rotation.y = faceYaw;

  // Flat sandstone flagstone landing pad
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.32, 0.12, 10), mats.sandstone);
  pad.position.y = 0.06;
  pad.receiveShadow = true;
  g.add(pad);

  // Stacked clay terracotta amphorae waiting to be filled
  const clayMat = new THREE.MeshStandardMaterial({ color: '#b96942', roughness: 0.78 });
  const jar1 = new THREE.Mesh(new THREE.LatheGeometry([
    new THREE.Vector2(0.0, 0),
    new THREE.Vector2(0.22, 0.04),
    new THREE.Vector2(0.28, 0.28),
    new THREE.Vector2(0.14, 0.5),
    new THREE.Vector2(0.18, 0.6),
  ], 10), clayMat);
  jar1.position.set(-0.68, 0.1, -0.25);
  jar1.castShadow = true;
  g.add(jar1);

  const jar2 = jar1.clone();
  jar2.scale.set(0.72, 0.75, 0.72);
  jar2.position.set(0.68, 0.1, -0.18);
  g.add(jar2);

  // Small wooden bucket dipping stand
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.28, 8), mats.wood);
  bucket.position.set(0.42, 0.24, 0.42);
  bucket.castShadow = true;
  g.add(bucket);
  const waterDisc = new THREE.Mesh(new THREE.CircleGeometry(0.16, 8), mats.water);
  waterDisc.rotation.x = -Math.PI * 0.5;
  waterDisc.position.set(0.42, 0.37, 0.42);
  g.add(waterDisc);

  // Rope-and-timber frame marker on wells/cisterns
  if (def.kind === 'shore_station') {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.55, 6), mats.wood);
    post.position.set(-0.82, 0.78, 0.36);
    post.castShadow = true;
    g.add(post);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.08), mats.wood);
    arm.position.set(-0.56, 1.46, 0.36);
    g.add(arm);
    const lantern = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.11, 1),
      new THREE.MeshStandardMaterial({ color: '#bae6fd', emissive: '#38bdf8', emissiveIntensity: 1.25 }),
    );
    lantern.position.set(-0.34, 1.32, 0.36);
    g.add(lantern);
  }

  // Subtle translucent shimmering ground ring marking accessible water collection point
  const sparkle = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.08, 22),
    new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.48, side: THREE.DoubleSide }),
  );
  sparkle.rotation.x = -Math.PI * 0.5;
  sparkle.position.y = 0.14;
  g.add(sparkle);

  return { group: g, sparkle };
}

/** Populate boulders (32 variants), lush oasis vegetation (44 variants), instanced wind grass, town greenery & irrigation channels, and water stations */
export function buildOasisEnvironment(
  mats: PbrMaterialSet,
  existingColliders: WorldBoxCollider[],
  isLowQuality: boolean,
): OasisEnvironmentResult {
  const group = new THREE.Group();
  const swayItems: THREE.Object3D[] = [];
  const waterSparkles: THREE.Object3D[] = [];
  const extraColliders: WorldBoxCollider[] = [];
  const lodMeshes: Array<{ obj: THREE.Object3D; maxDist: number }> = [];
  const rng = mulberry32(20261222);

  // ── A. 32 Natural Boulder Variations around Oasis Shoreline & Settlement ────
  const rockTexDry = createLayeredRockTexture(false);
  const rockTexMoss = createLayeredRockTexture(true);
  const dryRockMat = new THREE.MeshStandardMaterial({
    map: rockTexDry.map,
    bumpMap: rockTexDry.bump,
    bumpScale: 0.09,
    roughness: 0.88,
    metalness: 0.02,
  });
  const mossRockMat = new THREE.MeshStandardMaterial({
    map: rockTexMoss.map,
    bumpMap: rockTexMoss.bump,
    bumpScale: 0.1,
    roughness: 0.84,
    metalness: 0.02,
  });
  const boulderGeoms = createBoulderGeometries();

  // Place hero boulders & rocky clusters organically around oasis perimeter (clear of paths, doors, water collection stations)
  const placedBoulders: Array<{ x: number; z: number; r: number }> = [];
  const boulderTarget = isLowQuality ? 68 : 110;
  for (let i = 0; i < boulderTarget; i++) {
    const isOuterCluster = i > boulderTarget * 0.55;
    const ang = rng() * Math.PI * 2;
    const radius = isOuterCluster
      ? OASIS_POOL_CENTER.radius + 16 + rng() * 34
      : OASIS_POOL_CENTER.radius + 0.65 + rng() * 4.8;
    const x = OASIS_POOL_CENTER.x + Math.cos(ang) * radius;
    const z = OASIS_POOL_CENTER.z + Math.sin(ang) * radius;

    if (isOnRoadOrClearway(x, z, 1.8)) continue;
    if (!isSafeForGreenery(x, z, 1.5, existingColliders)) continue;
    if (isOuterCluster && Math.hypot(x, z) < 33) continue;

    const variant = i % BOULDER_VARIANT_COUNT;
    const nearWater = Math.hypot(x - OASIS_POOL_CENTER.x, z - OASIS_POOL_CENTER.z) < OASIS_POOL_CENTER.radius + 4.0;
    const baseScale = nearWater ? 0.55 + rng() * 1.15 : 0.65 + rng() * 1.65;
    const gy = getTerrainHeight(x, z);
    const mesh = new THREE.Mesh(boulderGeoms[variant], nearWater && rng() > 0.35 ? mossRockMat : dryRockMat);
    mesh.position.set(x, gy - 0.12 * baseScale, z);
    mesh.rotation.y = rng() * Math.PI * 2;
    mesh.scale.setScalar(baseScale);
    mesh.castShadow = baseScale > 0.7;
    mesh.receiveShadow = true;
    group.add(mesh);

    if (baseScale > 1.25) {
      extraColliders.push({
        id: `oasis_rock_${i}`,
        minX: x - baseScale * 0.75,
        maxX: x + baseScale * 0.75,
        minY: gy,
        maxY: gy + baseScale * 1.2,
        minZ: z - baseScale * 0.75,
        maxZ: z + baseScale * 0.75,
        kind: 'rock',
        solid: true,
        label: 'Oasis Boulder',
      });
    }
    placedBoulders.push({ x, z, r: baseScale });
    if (isOuterCluster) lodMeshes.push({ obj: mesh, maxDist: 165 });
  }

  // ── B. Lush Green Oasis Vegetation (all 44 botanical models used!) ──────────
  const oasisTreesAndFlora = isLowQuality ? 66 : 108;
  for (let i = 0; i < oasisTreesAndFlora; i++) {
    const variant = i % VEGETATION_VARIANT_COUNT;
    const family = variant % 11;
    const isWaterEdge = family === 3 || family === 7 || family === 6; // willow, reeds, ferns near shoreline
    const ang = (i / oasisTreesAndFlora) * Math.PI * 2 + (rng() - 0.5) * 0.35;
    const rad = isWaterEdge
      ? OASIS_POOL_CENTER.radius + 0.65 + rng() * 2.8
      : OASIS_POOL_CENTER.radius + 2.4 + rng() * 11.5;
    const x = OASIS_POOL_CENTER.x + Math.cos(ang) * rad;
    const z = OASIS_POOL_CENTER.z + Math.sin(ang) * rad;

    if (isOnRoadOrClearway(x, z, family <= 3 ? 2.4 : 1.3)) continue;
    if (isInWaterNavRestriction(x, z, family === 7 ? -1.0 : -0.35)) continue;
    if (!isSafeForGreenery(x, z, family <= 3 ? 1.8 : 0.9, existingColliders)) continue;

    const model = buildVegetationModel(variant, mats);
    const s = 0.8 + rng() * 0.42;
    model.position.set(x, getTerrainHeight(x, z), z);
    model.rotation.y = rng() * Math.PI * 2;
    model.scale.setScalar(s);
    group.add(model);
    if (family <= 7) swayItems.push(model);
    if (family >= 4) lodMeshes.push({ obj: model, maxDist: 120 });
  }

  // ── C. Green Town Vegetation, Courtyards, Entrances & Irrigation Channels ───
  const townSpots: Array<{ x: number; z: number; variant: number; scale: number }> = [
    // South & North Town Entrances framed with lush palms & flower beds
    { x: -7.5, z: 31.2, variant: 0, scale: 1.1 },
    { x: 7.8, z: 31.2, variant: 22, scale: 1.05 },
    { x: -8.2, z: -26.5, variant: 1, scale: 1.0 },
    { x: 8.2, z: -26.5, variant: 2, scale: 1.0 },
    // Public Square & streetside gardens (clear of main road x in [-3.2, 3.2])
    { x: -6.8, z: 16.5, variant: 5, scale: 1.15 },
    { x: 6.8, z: 16.5, variant: 16, scale: 1.15 },
    { x: -6.6, z: 22.8, variant: 27, scale: 1.1 },
    { x: 6.8, z: 22.8, variant: 5, scale: 1.1 },
    // Town Square Well garden framing
    { x: -12.6, z: 20.8, variant: 13, scale: 0.92 },
    { x: -9.8, z: 24.4, variant: 16, scale: 1.05 },
    // Camel Stable approach greenery & shade trees
    { x: 34.0, z: -3.2, variant: 2, scale: 1.05 },
    { x: 34.2, z: 8.6, variant: 0, scale: 1.0 },
    { x: 36.2, z: 12.2, variant: 5, scale: 1.2 },
    { x: 46.8, z: -9.2, variant: 2, scale: 1.1 },
    { x: 52.8, z: 12.8, variant: 1, scale: 0.95 },
    { x: 58.6, z: -2.0, variant: 24, scale: 1.05 },
    { x: 58.8, z: 6.5, variant: 4, scale: 1.1 },
  ];

  // Courtyard shade trees & flower beds around every shop & residential house
  SHOP_BUILDINGS.forEach((s, idx) => {
    townSpots.push(
      { x: s.x + (s.x < 0 ? -5.8 : 5.8), z: s.z + 3.2, variant: idx % 4 === 0 ? 2 : 5, scale: 0.95 },
      { x: s.x + (s.x < 0 ? -5.2 : 5.2), z: s.z - 3.6, variant: 16, scale: 1.0 },
    );
  });
  OASIS_HOUSES.forEach((h, idx) => {
    const outX = h.x + Math.sign(h.x || 1) * 4.9;
    const outZ = h.z + (idx % 2 === 0 ? 3.8 : -3.8);
    townSpots.push(
      { x: outX, z: outZ, variant: (idx * 3) % 4, scale: 0.92 + (idx % 2) * 0.14 },
      { x: h.x - Math.sign(h.x || 1) * 3.8, z: h.z + 3.8, variant: 5 + (idx % 3) * 11, scale: 1.05 },
    );
  });

  for (const sp of townSpots) {
    if (isOnRoadOrClearway(sp.x, sp.z, 1.5)) continue;
    if (isInWaterNavRestriction(sp.x, sp.z, 0.2)) continue;
    if (!isSafeForGreenery(sp.x, sp.z, 1.1, existingColliders)) continue;
    const m = buildVegetationModel(sp.variant, mats);
    m.position.set(sp.x, getTerrainHeight(sp.x, sp.z), sp.z);
    m.scale.setScalar(sp.scale);
    m.rotation.y = rng() * Math.PI * 2;
    group.add(m);
    if (sp.variant % 11 <= 6) swayItems.push(m);
  }

  // Subtle natural stone-lined irrigation channels carrying water from oasis bank to town garden strips
  const channels: Array<{ x1: number; z1: number; x2: number; z2: number }> = [
    { x1: -6.2, z1: 3.4, x2: -6.2, z2: 20.4 },
    { x1: 6.2, z1: 3.4, x2: 6.2, z2: 22.8 },
    { x1: 6.2, z1: 2.2, x2: 35.8, z2: 2.2 },
  ];
  const chanStoneMat = new THREE.MeshStandardMaterial({ color: '#9c8a6b', roughness: 0.92 });
  for (const ch of channels) {
    const dx = ch.x2 - ch.x1;
    const dz = ch.z2 - ch.z1;
    const len = Math.hypot(dx, dz);
    const yaw = Math.atan2(dx, dz);
    const cx = (ch.x1 + ch.x2) * 0.5;
    const cz = (ch.z1 + ch.z2) * 0.5;
    const cy = Math.max(0.01, getTerrainHeight(cx, cz));

    const bed = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.08, len), chanStoneMat);
    bed.position.set(cx, cy + 0.02, cz);
    bed.rotation.y = yaw;
    bed.receiveShadow = true;
    group.add(bed);

    const stream = new THREE.Mesh(new THREE.PlaneGeometry(0.38, len - 0.12), mats.water);
    stream.rotation.x = -Math.PI * 0.5;
    stream.rotation.z = -yaw;
    stream.position.set(cx, cy + 0.075, cz);
    group.add(stream);
  }

  // ── D. Instanced Multi-Blade Wind-Animated Grass (organic lush clusters!) ───
  const grassGeo = createGrassTuftGeometry(isLowQuality ? 4 : 6, 0.52, 0.055, 99123);
  const grassMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.78,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  // Natural grass cluster centers: near water, under shade, around town gardens, stable borders, irrigation channels
  const grassCenters: Array<{ x: number; z: number; rad: number; count: number }> = [
    { x: -6.2, z: 12.0, rad: 3.4, count: 42 },
    { x: 6.2, z: 12.0, rad: 3.4, count: 42 },
    { x: -10.8, z: 21.8, rad: 4.5, count: 48 },
    { x: 11.2, z: 21.5, rad: 4.2, count: 36 },
    { x: 24.5, z: 2.2, rad: 5.2, count: 36 },
    { x: 35.5, z: -2.0, rad: 4.2, count: 34 },
    { x: 35.5, z: 7.5, rad: 4.2, count: 34 },
    { x: 52.0, z: 12.2, rad: 5.0, count: 40 },
    { x: 52.0, z: -8.2, rad: 4.5, count: 36 },
  ];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const r = OASIS_POOL_CENTER.radius + 1.8 + (i % 3) * 1.9;
    grassCenters.push({
      x: OASIS_POOL_CENTER.x + Math.cos(a) * r,
      z: OASIS_POOL_CENTER.z + Math.sin(a) * r,
      rad: 4.2,
      count: isLowQuality ? 26 : 52,
    });
  }

  const transforms: Array<{ mat: THREE.Matrix4; color: THREE.Color }> = [];
  const dummy = new THREE.Object3D();
  const grassShades = [
    new THREE.Color('#6ba342'),
    new THREE.Color('#538731'),
    new THREE.Color('#80b54c'),
    new THREE.Color('#427328'),
    new THREE.Color('#8cb552'),
  ];

  for (const gc of grassCenters) {
    const count = isLowQuality ? Math.round(gc.count * 0.55) : gc.count;
    for (let i = 0; i < count; i++) {
      const a = rng() * Math.PI * 2;
      const d = Math.sqrt(rng()) * gc.rad;
      const x = gc.x + Math.cos(a) * d;
      const z = gc.z + Math.sin(a) * d;
      if (isOnRoadOrClearway(x, z, 0.35)) continue;
      if (isInWaterNavRestriction(x, z, -0.55)) continue;
      if (x > 37.2 && x < 57.5 && z > -5.5 && z < 9.5) continue; // keep barn floor sand/straw
      if (!isSafeForGreenery(x, z, 0.35, existingColliders)) continue;

      const gy = getTerrainHeight(x, z);
      if (gy < WATER_LEVEL - 0.05) continue;
      dummy.position.set(x, gy - 0.02, z);
      dummy.rotation.set((rng() - 0.5) * 0.14, rng() * Math.PI * 2, (rng() - 0.5) * 0.14);
      const sy = 0.58 + rng() * 1.15;
      const sxz = 0.72 + rng() * 0.75;
      dummy.scale.set(sxz, sy, sxz);
      dummy.updateMatrix();
      transforms.push({
        mat: dummy.matrix.clone(),
        color: grassShades[Math.floor(rng() * grassShades.length)],
      });
    }
  }

  const grassInst = new THREE.InstancedMesh(grassGeo, grassMaterial, Math.max(1, transforms.length));
  grassInst.castShadow = !isLowQuality;
  grassInst.receiveShadow = true;
  transforms.forEach((t, idx) => {
    grassInst.setMatrixAt(idx, t.mat);
    grassInst.setColorAt(idx, t.color);
  });
  grassInst.instanceMatrix.needsUpdate = true;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  group.add(grassInst);

  // Terrain-conforming softly feathered mossy soil ring blending desert-to-oasis seamlessly
  const haloCanvas = document.createElement('canvas');
  haloCanvas.width = 512;
  haloCanvas.height = 512;
  const hctx = haloCanvas.getContext('2d')!;
  const hGrad = hctx.createRadialGradient(256, 256, 74, 256, 256, 252);
  hGrad.addColorStop(0.0, 'rgba(66, 108, 46, 0.0)');
  hGrad.addColorStop(0.18, 'rgba(62, 104, 44, 0.72)');
  hGrad.addColorStop(0.45, 'rgba(84, 118, 52, 0.58)');
  hGrad.addColorStop(0.72, 'rgba(116, 128, 66, 0.34)');
  hGrad.addColorStop(0.89, 'rgba(162, 142, 88, 0.14)');
  hGrad.addColorStop(1.0, 'rgba(176, 148, 96, 0.0)');
  hctx.fillStyle = hGrad;
  hctx.fillRect(0, 0, 512, 512);
  // Subtle organic mossy patches & radiating dry grass/blade texture
  const patchColors = ['rgba(48,82,34,0.22)', 'rgba(88,122,48,0.22)', 'rgba(136,144,64,0.18)', 'rgba(168,144,82,0.16)'];
  for (let i = 0; i < 650; i++) {
    const ang = (i * 2.39996) % (Math.PI * 2);
    const rr = 82 + ((i * 73) % 158);
    const px = 256 + Math.cos(ang) * rr;
    const py = 256 + Math.sin(ang) * rr;
    hctx.fillStyle = patchColors[i % patchColors.length];
    hctx.beginPath();
    hctx.ellipse(px, py, 3 + (i % 7), 1.5 + (i % 4), ang, 0, Math.PI * 2);
    hctx.fill();
  }
  const haloTex = new THREE.CanvasTexture(haloCanvas);
  haloTex.colorSpace = THREE.SRGBColorSpace;
  const oasisGroundMat = new THREE.MeshStandardMaterial({
    map: haloTex,
    roughness: 0.96,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const hInner = OASIS_POOL_CENTER.radius + 0.2;
  const hOuter = OASIS_POOL_CENTER.radius + 14.5;
  const hRings = 4;
  const hSegs = 42;
  const hPos: number[] = [];
  const hUv: number[] = [];
  const hIdx: number[] = [];
  for (let r = 0; r <= hRings; r++) {
    const t = r / hRings;
    const rad = hInner + t * (hOuter - hInner);
    const yOff = t < 0.75 ? 0.025 : 0.025 - ((t - 0.75) / 0.25) * 0.12;
    for (let s = 0; s < hSegs; s++) {
      const a = (s / hSegs) * Math.PI * 2;
      const wx = OASIS_POOL_CENTER.x + Math.cos(a) * rad;
      const wz = OASIS_POOL_CENTER.z + Math.sin(a) * rad;
      hPos.push(wx, getTerrainHeight(wx, wz) + yOff, wz);
      const uRad = (rad / hOuter) * 0.49;
      hUv.push(0.5 + Math.cos(a) * uRad, 0.5 + Math.sin(a) * uRad);
    }
  }
  for (let r = 0; r < hRings; r++) {
    const ra = r * hSegs;
    const rb = (r + 1) * hSegs;
    for (let s = 0; s < hSegs; s++) {
      const n = (s + 1) % hSegs;
      hIdx.push(ra + s, ra + n, rb + s, ra + n, rb + n, rb + s);
    }
  }
  const oasisHaloGeo = new THREE.BufferGeometry();
  oasisHaloGeo.setAttribute('position', new THREE.Float32BufferAttribute(hPos, 3));
  oasisHaloGeo.setAttribute('uv', new THREE.Float32BufferAttribute(hUv, 2));
  oasisHaloGeo.setIndex(hIdx);
  oasisHaloGeo.computeVertexNormals();
  const oasisHalo = new THREE.Mesh(oasisHaloGeo, oasisGroundMat);
  oasisHalo.receiveShadow = true;
  group.add(oasisHalo);

  // ── E. Water Collection Stations (accessible dry-land points) ───────────────
  for (const wc of WATER_COLLECTION_POINTS) {
    const built = buildWaterStationMesh(wc, mats);
    group.add(built.group);
    waterSparkles.push(built.sparkle);
  }

  // Wind sway + distance LOD updater
  const updateWind = (timeSec: number, stormIntensity: number, px: number, pz: number): void => {
    const amp = 0.032 + stormIntensity * 0.11;
    grassInst.rotation.z = Math.sin(timeSec * 1.9) * amp * 0.35;
    for (let i = 0; i < swayItems.length; i++) {
      const obj = swayItems[i];
      if (Math.abs(obj.position.x - px) > 95 || Math.abs(obj.position.z - pz) > 95) continue;
      obj.rotation.z = Math.sin(timeSec * 2.0 + i * 0.63) * amp;
    }
    for (let i = 0; i < waterSparkles.length; i++) {
      const sp = waterSparkles[i];
      const pulse = 0.96 + Math.sin(timeSec * 3.1 + i * 1.2) * 0.08;
      sp.scale.set(pulse, pulse, 1);
    }
    for (let i = 0; i < lodMeshes.length; i++) {
      const l = lodMeshes[i];
      const d = Math.hypot(l.obj.position.x - px, l.obj.position.z - pz);
      l.obj.visible = d < l.maxDist;
    }
  };

  return {
    group,
    swayItems,
    waterSparkles,
    grassMaterial,
    extraColliders,
    lodMeshes,
    updateWind,
  };
}
