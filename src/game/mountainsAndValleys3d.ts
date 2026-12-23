import * as THREE from 'three';
import {
  MOUNTAIN_VALLEY_LOCATIONS,
  TRIBAL_CULTURES,
  TRIBAL_SETTLEMENTS,
  type MountainLocationDef,
} from '../shared/mountainsAndValleys';
import { isInsidePathClearance, relocateOutsidePath } from '../shared/pathClearance';
import type { WorldBoxCollider } from '../shared/types';
import { getTerrainHeight, mulberry32 } from '../shared/worldData';
import { buildDetailedCharacterMesh } from './models';
import type { PbrMaterialSet } from './textures';

export interface MountainWorldHandle {
  group: THREE.Group;
  extraColliders: WorldBoxCollider[];
  update: (dt: number, timeSec: number, stormIntensity: number, px: number, pz: number) => void;
  dispose: () => void;
}

/**
 * Paired horizontal sedimentary strata + vertical desert-varnish streaks + deep fracture cracks
 * matching the Grand Canyon & Wadi Disah / Al-Ula red sandstone reference photos!
 */
function createGeologicalStrataTextures(
  size: number,
  palette: Array<[number, number, number]>,
  seed: number,
): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const ca = document.createElement('canvas');
  ca.width = size; ca.height = size;
  const a = ca.getContext('2d')!;
  const cb = document.createElement('canvas');
  cb.width = size; cb.height = size;
  const b = cb.getContext('2d')!;
  const rng = mulberry32(seed);

  // Horizontal sedimentary cliff bands with fine micro-layers & varied thickness
  let y = 0;
  while (y < size) {
    const h = Math.max(3, Math.round(5 + rng() * (size * 0.075)));
    const [br, bg, bb] = palette[Math.floor(rng() * palette.length)];
    const jitter = Math.round((rng() - 0.5) * 24);
    a.fillStyle = `rgb(${Math.max(25, Math.min(245, br + jitter))},${Math.max(20, Math.min(235, bg + jitter * 0.85))},${Math.max(15, Math.min(220, bb + jitter * 0.72))})`;
    a.fillRect(0, y, size, h);
    const bh = Math.round(130 + rng() * 105);
    b.fillStyle = `rgb(${bh},${bh},${bh})`;
    b.fillRect(0, y, size, h);

    // Fine sediment sub-striations within each major layer
    const subCount = Math.max(1, Math.floor(h / 4));
    for (let s = 1; s < subCount; s++) {
      const sy = y + (s * h) / subCount;
      a.fillStyle = s % 2 === 0 ? 'rgba(28, 14, 8, 0.24)' : 'rgba(242, 210, 172, 0.14)';
      a.fillRect(0, sy, size, 1);
      b.fillStyle = s % 2 === 0 ? 'rgb(96,96,96)' : 'rgb(198,198,198)';
      b.fillRect(0, sy, size, 1);
    }

    // Crisp dark horizontal bedding crevice separating rock strata
    a.fillStyle = 'rgba(32, 16, 8, 0.56)';
    a.fillRect(0, y, size, Math.max(1.5, rng() * 3.0));
    b.fillStyle = 'rgb(28,28,28)';
    b.fillRect(0, y, size, 3);
    y += h;
  }

  // Vertical desert-varnish water-runoff streaks & columnar erosion ribs
  for (let i = 0; i < 120; i++) {
    const vx = rng() * size;
    const vw = 1.5 + rng() * 12;
    const vh = size * (0.22 + rng() * 0.74);
    const vy = rng() * (size * 0.4);
    a.fillStyle = rng() > 0.32 ? 'rgba(38, 22, 14, 0.25)' : 'rgba(222, 182, 138, 0.15)';
    a.fillRect(vx, vy, vw, vh);
    if (rng() > 0.48) {
      b.fillStyle = 'rgb(40,40,40)';
      b.fillRect(vx, vy, Math.max(1.5, vw * 0.35), vh);
    }
  }

  // Fine wind-erosion pits & diagonal geological fractures
  for (let i = 0; i < 140; i++) {
    const px = rng() * size;
    const py = rng() * size;
    const pr = 0.8 + rng() * 2.2;
    a.fillStyle = rng() > 0.4 ? 'rgba(28, 16, 10, 0.24)' : 'rgba(232, 198, 158, 0.14)';
    a.beginPath();
    a.arc(px, py, pr, 0, Math.PI * 2);
    a.fill();
  }
  for (let i = 0; i < 65; i++) {
    const fx = rng() * size;
    const fy = rng() * size;
    a.strokeStyle = 'rgba(32, 16, 8, 0.45)';
    b.strokeStyle = 'rgb(26,26,26)';
    a.lineWidth = 1.3;
    b.lineWidth = 2.6;
    a.beginPath(); a.moveTo(fx, fy); a.lineTo(fx + (rng() - 0.5) * 34, fy + 24 + rng() * 58); a.stroke();
    b.beginPath(); b.moveTo(fx, fy); b.lineTo(fx + (rng() - 0.5) * 34, fy + 24 + rng() * 58); b.stroke();
  }

  const map = new THREE.CanvasTexture(ca);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 1.5);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const bump = new THREE.CanvasTexture(cb);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(2, 1.5);
  bump.anisotropy = 8;
  return { map, bump };
}

/**
 * Sample minimum ground height across a circular footprint so wide cliffs,
 * mesas, and buildings ALWAYS seat deeply beneath the lowest surrounding slope.
 */
function sampleMinGroundY(wx: number, wz: number, radius: number): number {
  let minY = getTerrainHeight(wx, wz);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const h = getTerrainHeight(wx + Math.cos(a) * radius, wz + Math.sin(a) * radius);
    if (h < minY) minY = h;
  }
  return minY;
}

/**
 * Watertight periodic rock displacement using (angle, height) — NEVER vertex index!
 * Guarantees UV seams (theta=0 and theta=2*PI) and top/bottom cap rims share the
 * exact same displaced 3D position so NO triangle slit or hole can ever open up.
 */
function displaceSeamlessRock(
  geo: THREE.BufferGeometry,
  height: number,
  seed: number,
  ampRad: number,
  fluteFreq: number,
  strataFreq: number,
  zStretch = 1.0,
): void {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const halfH = Math.max(0.001, height * 0.5);
  for (let v = 0; v < pos.count; v++) {
    const px = pos.getX(v);
    const py = pos.getY(v);
    const pz = pos.getZ(v);
    const r = Math.hypot(px, pz);
    if (r < 1e-4) continue; // preserve center cap pole vertices untouched
    const theta = Math.atan2(pz, px);
    const frac = Math.max(0, Math.min(1, (py + halfH) / height));
    const flute = Math.sin(theta * fluteFreq + seed * 1.7) * ampRad;
    const subFlute = Math.cos(theta * (fluteFreq + 3) - seed * 0.9 + frac * 1.4) * (ampRad * 0.45);
    const strata = Math.sin(frac * strataFreq + seed * 0.6) * (ampRad * 0.35);
    const mult = Math.max(0.66, 1.0 + flute + subFlute + strata);
    pos.setX(v, px * mult);
    pos.setZ(v, pz * mult * zStretch);
  }
  geo.computeVertexNormals();
}

/**
 * Build a soft radial feathered grass-to-sand canvas texture so valley meadows
 * blend seamlessly into the desert floor with zero hard disc border.
 */
function createFeatheredMeadowTexture(size = 512): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const rng = mulberry32(991243);
  const cx = size * 0.5;
  const cy = size * 0.5;

  ctx.clearRect(0, 0, size, size);
  const grad = ctx.createRadialGradient(cx, cy, size * 0.06, cx, cy, size * 0.49);
  grad.addColorStop(0.0, 'rgba(64, 114, 46, 0.96)');
  grad.addColorStop(0.42, 'rgba(82, 126, 56, 0.92)');
  grad.addColorStop(0.7, 'rgba(116, 134, 70, 0.62)');
  grad.addColorStop(0.87, 'rgba(168, 148, 98, 0.24)');
  grad.addColorStop(1.0, 'rgba(186, 158, 108, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Organic mottled grass & moss patches inside feathered disc
  for (let i = 0; i < 420; i++) {
    const a = rng() * Math.PI * 2;
    const rad = Math.pow(rng(), 0.72) * size * 0.42;
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad;
    const fade = Math.max(0, 1 - rad / (size * 0.45));
    const shades = [
      `rgba(52, 96, 38, ${0.3 * fade})`,
      `rgba(94, 136, 56, ${0.26 * fade})`,
      `rgba(138, 154, 76, ${0.22 * fade})`,
      `rgba(164, 146, 86, ${0.18 * fade})`,
    ];
    ctx.fillStyle = shades[i % shades.length];
    ctx.beginPath();
    ctx.ellipse(px, py, 3 + rng() * 9, 2 + rng() * 6, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // Individual curved grass blade strokes & dry straw flecks blending toward sand
  for (let i = 0; i < 1600; i++) {
    const a = rng() * Math.PI * 2;
    const rad = Math.pow(rng(), 0.68) * size * 0.45;
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad;
    const fade = Math.max(0, 1 - rad / (size * 0.47));
    const isDry = rad > size * 0.3 || i % 7 === 0;
    const len = 3 + rng() * 6.5;
    const dir = -Math.PI * 0.5 + (rng() - 0.5) * 1.1;
    ctx.strokeStyle = isDry
      ? `rgba(182, 158, 92, ${0.42 * fade})`
      : i % 2 === 0
        ? `rgba(48, 88, 32, ${0.5 * fade})`
        : `rgba(112, 152, 62, ${0.45 * fade})`;
    ctx.lineWidth = 0.9 + rng() * 0.7;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.quadraticCurveTo(
      px + Math.cos(dir) * len * 0.55 + (rng() - 0.5) * 2.5,
      py + Math.sin(dir) * len * 0.55,
      px + Math.cos(dir) * len,
      py + Math.sin(dir) * len,
    );
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Soft radial ambient contact shadow decal placed underneath trees, tents, NPCs & campfires */
function createContactShadowTexture(size = 128): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d')!;
  const half = size * 0.5;
  const g = ctx.createRadialGradient(half, half, size * 0.04, half, half, half);
  g.addColorStop(0.0, 'rgba(18, 12, 8, 0.55)');
  g.addColorStop(0.45, 'rgba(22, 14, 10, 0.28)');
  g.addColorStop(0.8, 'rgba(22, 14, 10, 0.08)');
  g.addColorStop(1.0, 'rgba(22, 14, 10, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Depth-shaded turquoise/sapphire mountain water albedo + scrolling ripple bump map */
function createMountainWaterTextures(size = 256): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const ca = document.createElement('canvas');
  ca.width = size; ca.height = size;
  const a = ca.getContext('2d')!;
  const cb = document.createElement('canvas');
  cb.width = size; cb.height = size;
  const b = cb.getContext('2d')!;
  const rng = mulberry32(445901);

  const g = a.createLinearGradient(0, 0, size, size);
  g.addColorStop(0.0, '#126b82');
  g.addColorStop(0.5, '#1d8ba1');
  g.addColorStop(1.0, '#11637a');
  a.fillStyle = g;
  a.fillRect(0, 0, size, size);
  b.fillStyle = 'rgb(128,128,128)';
  b.fillRect(0, 0, size, size);

  for (let i = 0; i < 85; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rx = 10 + rng() * 34;
    const ry = 2 + rng() * 5.5;
    a.strokeStyle = i % 2 === 0 ? 'rgba(182, 238, 250, 0.16)' : 'rgba(8, 52, 66, 0.18)';
    a.lineWidth = 1.4;
    a.beginPath();
    a.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    a.stroke();

    b.fillStyle = i % 2 === 0 ? 'rgba(218,218,218,0.42)' : 'rgba(42,42,42,0.42)';
    b.beginPath();
    b.ellipse(x, y, rx * 0.9, ry, 0, 0, Math.PI * 2);
    b.fill();
  }

  const map = new THREE.CanvasTexture(ca);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 3);
  map.colorSpace = THREE.SRGBColorSpace;
  const bump = new THREE.CanvasTexture(cb);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(4, 4);
  return { map, bump };
}

/** Woven Bedouin striped tribal tent canvas texture with natural stitch grain */
function createWovenTentTexture(size = 256): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d')!;
  const rng = mulberry32(319422);
  ctx.fillStyle = '#d9ccb2';
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.06)';
    ctx.fillRect(0, y, size, 1.5);
  }
  for (let x = 0; x < size; x += 4) {
    ctx.fillStyle = 'rgba(0,0,0,0.045)';
    ctx.fillRect(x, 0, 1, size);
  }
  for (const bandY of [0.18, 0.52, 0.82]) {
    ctx.fillStyle = 'rgba(72, 42, 24, 0.28)';
    ctx.fillRect(0, bandY * size, size, 10);
    ctx.fillStyle = 'rgba(248, 224, 174, 0.24)';
    ctx.fillRect(0, bandY * size + 10, size, 4);
  }
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = `rgba(54, 34, 20, ${0.06 + rng() * 0.06})`;
    ctx.fillRect(rng() * size, rng() * size, 8 + rng() * 14, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Merge 5 intersecting curved tapered grass blades into one lightweight tuft geometry */
function createGrassTuftGeo(): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let vOff = 0;
  const blades = 5;
  for (let b = 0; b < blades; b++) {
    const yaw = (b / blades) * Math.PI * 2 + (b % 2) * 0.28;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const h = 0.42 + (b % 3) * 0.14;
    const w = 0.055;
    const lean = 0.12 + (b % 2) * 0.09;
    const push = (lx: number, ly: number, lz: number, u: number, v: number) => {
      positions.push(lx * cos - lz * sin, ly, lx * sin + lz * cos);
      uvs.push(u, v);
    };
    push(-w, 0, 0, 0, 0);
    push(w, 0, 0, 1, 0);
    push(-w * 0.55, h * 0.55, lean * 0.35, 0.2, 0.55);
    push(w * 0.55, h * 0.55, lean * 0.35, 0.8, 0.55);
    push(0, h, lean, 0.5, 1);
    indices.push(vOff, vOff + 1, vOff + 2, vOff + 1, vOff + 3, vOff + 2, vOff + 2, vOff + 3, vOff + 4);
    vOff += 5;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Build a terrain-conforming radial valley meadow mesh whose every vertex hugs
 * the real underlying terrain height and whose outer skirt tucks cleanly beneath
 * the sand so no floating edge or underside gap can ever be seen.
 */
function buildGroundedValleyMeadowMesh(
  centerX: number,
  centerZ: number,
  baseGy: number,
  radius: number,
  mat: THREE.Material,
  rings = 9,
  segs = 32,
): THREE.Mesh {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Center vertex
  positions.push(0, getTerrainHeight(centerX, centerZ) - baseGy + 0.035, 0);
  uvs.push(0.5, 0.5);

  for (let r = 1; r <= rings; r++) {
    const t = r / rings;
    const rad = t * radius;
    // Gently lift slightly in center to prevent z-fighting, then tuck outer edge cleanly into sand
    const yBias = t < 0.78 ? 0.035 : 0.035 - ((t - 0.78) / 0.22) * 0.22;
    for (let s = 0; s < segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      const vx = Math.cos(a) * rad;
      const vz = Math.sin(a) * rad;
      const wy = getTerrainHeight(centerX + vx, centerZ + vz);
      positions.push(vx, wy - baseGy + yBias, vz);
      uvs.push(0.5 + Math.cos(a) * t * 0.49, 0.5 + Math.sin(a) * t * 0.49);
    }
  }

  // Inner fan
  for (let s = 0; s < segs; s++) {
    const next = (s + 1) % segs;
    indices.push(0, 1 + next, 1 + s);
  }
  // Outer concentric rings
  for (let r = 1; r < rings; r++) {
    const rowA = 1 + (r - 1) * segs;
    const rowB = 1 + r * segs;
    for (let s = 0; s < segs; s++) {
      const next = (s + 1) % segs;
      indices.push(rowA + s, rowA + next, rowB + s);
      indices.push(rowA + next, rowB + next, rowB + s);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.renderOrder = 1;
  return mesh;
}

/**
 * Build a solid, sealed earthen/sandy lake basin skirt dropping continuously from
 * the water rim down below the surrounding terrain so ponds never hover above sand.
 */
function buildLakeBasinCollar(
  centerX: number,
  centerZ: number,
  baseGy: number,
  waterLocalY: number,
  waterRadius: number,
  mat: THREE.Material,
  segs = 28,
): THREE.Mesh {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const innerR = waterRadius * 0.94;
  const outerR = waterRadius * 1.18;

  for (let s = 0; s < segs; s++) {
    const a = (s / segs) * Math.PI * 2;
    const ix = Math.cos(a) * innerR;
    const iz = Math.sin(a) * innerR;
    const ox = Math.cos(a) * outerR;
    const oz = Math.sin(a) * outerR;
    const outerTerrainLocal = getTerrainHeight(centerX + ox, centerZ + oz) - baseGy;
    positions.push(ix, waterLocalY + 0.01, iz);
    positions.push(ox, Math.min(waterLocalY - 0.12, outerTerrainLocal - 0.35), oz);
    uvs.push(s / segs, 0, s / segs, 1);
  }
  for (let s = 0; s < segs; s++) {
    const n = (s + 1) % segs;
    const a0 = s * 2;
    const a1 = s * 2 + 1;
    const b0 = n * 2;
    const b1 = n * 2 + 1;
    indices.push(a0, b0, a1, a1, b0, b1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

const FOUNDATION_DEPTH = 14.0;

/**
 * Build an authentic, 100% WATERTIGHT **Al-Ula / Wadi Disah Cathedral Red Sandstone Spire Cluster**:
 * towering fluted vertical cliff walls crowned by jagged pointed rock pinnacles,
 * sealed with a solid central rock core and deep -14m foundation skirt!
 */
function buildCathedralSpireCluster(
  width: number,
  height: number,
  mat: THREE.Material,
  screeMat: THREE.Material,
  rng: () => number,
): THREE.Group {
  const g = new THREE.Group();
  const spireCount = 5 + Math.floor(rng() * 4);
  const clusterSeed = rng() * 100;

  // Deep watertight sloped talus / scree base apron anchored -14m beneath the terrain
  const screeH = height * 0.42 + FOUNDATION_DEPTH;
  const screeGeo = new THREE.CylinderGeometry(width * 0.62, width * 1.18, screeH, 16, 4);
  displaceSeamlessRock(screeGeo, screeH, clusterSeed, 0.14, 5, 9, 0.86);
  const scree = new THREE.Mesh(screeGeo, screeMat);
  scree.position.y = screeH * 0.5 - FOUNDATION_DEPTH;
  scree.castShadow = scree.receiveShadow = true;
  g.add(scree);

  // Solid sealed inner rock spine behind the spires so NO sky can ever peek between pinnacles!
  const coreH = height * 0.66 + FOUNDATION_DEPTH;
  const coreGeo = new THREE.CylinderGeometry(width * 0.42, width * 0.68, coreH, 14, 4);
  displaceSeamlessRock(coreGeo, coreH, clusterSeed + 17.3, 0.12, 6, 12, 0.72);
  const core = new THREE.Mesh(coreGeo, mat);
  core.position.y = coreH * 0.5 - FOUNDATION_DEPTH;
  core.castShadow = core.receiveShadow = true;
  g.add(core);

  // Clustered steep fluted vertical rock spires forming a jagged cathedral wall silhouette
  for (let i = 0; i < spireCount; i++) {
    const t = spireCount === 1 ? 0 : (i / (spireCount - 1)) - 0.5;
    const rawH = height * (0.58 + (1 - Math.abs(t) * 1.15) * 0.48 + (rng() - 0.5) * 0.16);
    const totalH = rawH + FOUNDATION_DEPTH;
    const rBot = width * (0.24 + rng() * 0.1);
    const rTop = rBot * (0.22 + rng() * 0.22);
    const geo = new THREE.CylinderGeometry(rTop, rBot, totalH, 12, 6);
    displaceSeamlessRock(geo, totalH, clusterSeed + i * 7.1, 0.16, 5 + (i % 3), 14, 0.84);
    const spire = new THREE.Mesh(geo, mat);
    spire.position.set(t * width * 0.88, totalH * 0.5 - FOUNDATION_DEPTH, (rng() - 0.5) * width * 0.24);
    spire.castShadow = spire.receiveShadow = true;
    g.add(spire);
  }

  // Scattered tumbled base boulders firmly embedded at foot of cliff wall
  const bGeo = new THREE.DodecahedronGeometry(1, 1);
  for (let b = 0; b < 5; b++) {
    const bm = new THREE.Mesh(bGeo, screeMat);
    const sc = 2.4 + rng() * 3.8;
    bm.scale.set(sc * 1.3, sc * 0.72, sc);
    bm.position.set((rng() - 0.5) * width * 1.1, sc * 0.14 - 0.8, width * 0.44 + rng() * 7);
    bm.rotation.set(rng(), rng() * 3, rng());
    bm.receiveShadow = true;
    g.add(bm);
  }
  return g;
}

/**
 * Build a 100% WATERTIGHT **Grand Canyon Stepped Flat-Topped Cliff & Mesa Wall**:
 * broad horizontal sedimentary benches stacked with deep vertical overlaps,
 * sealed inner rock core, and -14m foundation skirt — ZERO holes or cracks!
 */
function buildSteppedCanyonCliff(
  radius: number,
  height: number,
  mat: THREE.Material,
  screeMat: THREE.Material,
  capMat: THREE.Material,
  rng: () => number,
): THREE.Group {
  const g = new THREE.Group();
  const cliffSeed = rng() * 100;

  // Solid sealed inner core running continuously from -14m deep up to the underside of the caprock
  const coreH = height * 0.92 + FOUNDATION_DEPTH;
  const coreGeo = new THREE.CylinderGeometry(radius * 0.54, radius * 0.76, coreH, 14, 4);
  displaceSeamlessRock(coreGeo, coreH, cliffSeed + 5.1, 0.10, 5, 10, 1.0);
  const core = new THREE.Mesh(coreGeo, mat);
  core.position.y = coreH * 0.5 - FOUNDATION_DEPTH;
  core.castShadow = core.receiveShadow = true;
  g.add(core);

  // Wide angled talus slope rising solidly from -14m deep to well inside the middle cliff wall
  const talusH = height * 0.52 + FOUNDATION_DEPTH;
  const talusGeo = new THREE.CylinderGeometry(radius * 0.76, radius * 1.34, talusH, 16, 4);
  displaceSeamlessRock(talusGeo, talusH, cliffSeed + 1.3, 0.13, 6, 8, 1.0);
  const talus = new THREE.Mesh(talusGeo, screeMat);
  talus.position.y = talusH * 0.5 - FOUNDATION_DEPTH;
  talus.castShadow = talus.receiveShadow = true;
  g.add(talus);

  // Sheer vertical middle cliff wall (deeply overlapping both talus below & caprock above!)
  const wallH = height * 0.52;
  const wallGeo = new THREE.CylinderGeometry(radius * 0.67, radius * 0.75, wallH, 16, 4);
  displaceSeamlessRock(wallGeo, wallH, cliffSeed + 3.7, 0.14, 6, 12, 1.0);
  const wall = new THREE.Mesh(wallGeo, mat);
  wall.position.y = height * 0.54;
  wall.castShadow = wall.receiveShadow = true;
  g.add(wall);

  // Flat-topped upper caprock mesa crown (overlapping middle wall by >=16% height)
  const capH = height * 0.28;
  const capGeo = new THREE.CylinderGeometry(radius * 0.58, radius * 0.66, capH, 14, 2);
  displaceSeamlessRock(capGeo, capH, cliffSeed + 9.4, 0.11, 5, 6, 1.0);
  const cap = new THREE.Mesh(capGeo, capMat);
  cap.position.y = height * 0.84;
  cap.castShadow = cap.receiveShadow = true;
  g.add(cap);

  // Solid side buttress outcrop rooted deep into the ground breaking circular symmetry
  const butH = height * 0.64 + FOUNDATION_DEPTH;
  const buttress = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.58, butH, radius * 0.46), mat);
  buttress.position.set(radius * 0.44, butH * 0.5 - FOUNDATION_DEPTH, (rng() - 0.5) * radius * 0.25);
  buttress.rotation.y = rng() * 0.8;
  buttress.castShadow = buttress.receiveShadow = true;
  g.add(buttress);
  return g;
}

/** Generate a crisp alpha-cutout feathery olive desert foliage card texture for natural mountain trees */
function createMountainFoliageCardTexture(size = 256): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const rng = mulberry32(449812);
  ctx.clearRect(0, 0, size, size);

  const cx = size * 0.5;
  const cy = size * 0.52;
  ctx.strokeStyle = 'rgba(62,48,34,0.82)';
  for (let b = 0; b < 7; b++) {
    const ang = -Math.PI * 0.92 + (b / 6) * Math.PI * 0.84 + (rng() - 0.5) * 0.25;
    const len = size * (0.34 + rng() * 0.14);
    ctx.lineWidth = Math.max(1.2, size * 0.011);
    ctx.beginPath();
    ctx.moveTo(cx, cy + size * 0.16);
    ctx.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len);
    ctx.stroke();
  }

  for (let i = 0; i < 420; i++) {
    const a = rng() * Math.PI * 2;
    const rx = Math.pow(rng(), 0.62) * size * 0.44;
    const ry = Math.pow(rng(), 0.65) * size * 0.34;
    const px = cx + Math.cos(a) * rx;
    const py = cy + Math.sin(a) * ry - size * 0.02;
    const r = 46 + Math.floor(rng() * 52);
    const g = 72 + Math.floor(rng() * 64);
    const bl = 32 + Math.floor(rng() * 34);
    ctx.fillStyle = `rgba(${r},${g},${bl},${0.72 + rng() * 0.24})`;
    ctx.beginPath();
    ctx.ellipse(px, py, size * (0.012 + rng() * 0.02), size * (0.006 + rng() * 0.012), rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

type MountainTreeVariant =
  | 'tall_acacia'
  | 'short_acacia'
  | 'wide_canopy'
  | 'narrow_mountain'
  | 'twisted_desert'
  | 'multi_trunk'
  | 'willow'
  | 'young_sapling'
  | 'dead_standing'
  | 'broken_stump'
  | 'fallen_log'
  | 'palm';

/**
 * Build 12 genuinely distinct natural desert & mountain tree silhouettes
 * (unique trunks, forks, exposed roots, dead limbs, canopy arrangements & alpha-cutout feathery cards).
 */
function buildMountainTreeVariant(
  variant: MountainTreeVariant,
  barkMat: THREE.Material,
  cardMat: THREE.Material,
  leafMat: THREE.Material,
  rng: () => number,
): THREE.Group {
  const tg = new THREE.Group();
  const cardGeo = new THREE.PlaneGeometry(3.8, 2.8);

  const addFoliageCluster = (cx: number, cy: number, cz: number, scale: number, count: number) => {
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(cardGeo, cardMat);
      m.position.set(
        cx + (rng() - 0.5) * 0.9 * scale,
        cy + (rng() - 0.5) * 0.55 * scale,
        cz + (rng() - 0.5) * 0.9 * scale,
      );
      m.rotation.set((rng() - 0.5) * 0.5, (i / count) * Math.PI + rng() * 0.5, (rng() - 0.5) * 0.35);
      const s = scale * (0.76 + rng() * 0.36);
      m.scale.set(s, s * 0.85, s);
      m.castShadow = true;
      tg.add(m);
    }
  };

  const addExposedRoots = (count: number, rad: number) => {
    for (let r = 0; r < count; r++) {
      const a = (r / count) * Math.PI * 2 + rng() * 0.4;
      const root = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.14, 1.35 + rng() * 0.6, 5), barkMat);
      root.position.set(Math.cos(a) * rad, 0.18, Math.sin(a) * rad);
      root.rotation.z = -Math.cos(a) * 0.95;
      root.rotation.x = Math.sin(a) * 0.95;
      tg.add(root);
    }
  };

  if (variant === 'fallen_log') {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 4.8 + rng() * 1.6, 7), barkMat);
    log.rotation.z = Math.PI * 0.48;
    log.rotation.y = rng() * Math.PI;
    log.position.y = 0.28;
    log.castShadow = log.receiveShadow = true;
    tg.add(log);
    const stub = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.14, 1.5, 5), barkMat);
    stub.position.set(1.1, 0.7, 0.25);
    stub.rotation.set(0.5, 0.2, 0.7);
    tg.add(stub);
    return tg;
  }

  if (variant === 'broken_stump') {
    const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.48, 2.2 + rng() * 0.9, 7), barkMat);
    stump.position.y = 1.05;
    stump.rotation.z = (rng() - 0.5) * 0.25;
    stump.castShadow = true;
    tg.add(stump);
    addExposedRoots(4, 0.46);
    return tg;
  }

  if (variant === 'dead_standing') {
    const h = 4.6 + rng() * 2.2;
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.34, h, 7), barkMat);
    tr.position.y = h * 0.46;
    tr.rotation.z = (rng() - 0.5) * 0.2;
    tr.castShadow = true;
    tg.add(tr);
    addExposedRoots(3, 0.42);
    for (let b = 0; b < 4; b++) {
      const a = (b / 4) * Math.PI * 2 + rng() * 0.6;
      const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.1, 2.1 + rng() * 1.1, 5), barkMat);
      limb.position.set(Math.cos(a) * 0.85, h * (0.62 + rng() * 0.24), Math.sin(a) * 0.85);
      limb.rotation.z = -Math.cos(a) * 0.75;
      limb.rotation.x = Math.sin(a) * 0.75;
      tg.add(limb);
    }
    return tg;
  }

  if (variant === 'palm') {
    const h = 5.4 + rng() * 2.4;
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, h, 7), barkMat);
    tr.position.y = h * 0.48;
    tr.rotation.z = (rng() - 0.5) * 0.16;
    tr.castShadow = true;
    tg.add(tr);
    for (let f = 0; f < 7; f++) {
      const a = (f / 7) * Math.PI * 2;
      const frond = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.8, 4), leafMat);
      frond.scale.set(0.75, 1.0, 0.22);
      frond.position.set(Math.cos(a) * 1.2, h - 0.15, Math.sin(a) * 1.2);
      frond.rotation.z = -Math.cos(a) * 1.25;
      frond.rotation.x = Math.sin(a) * 1.25;
      frond.castShadow = true;
      tg.add(frond);
    }
    return tg;
  }

  if (variant === 'multi_trunk') {
    for (let t = 0; t < 3; t++) {
      const a = (t / 3) * Math.PI * 2 + rng() * 0.5;
      const h = 3.8 + rng() * 1.8;
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.2, h, 6), barkMat);
      tr.position.set(Math.cos(a) * 0.45, h * 0.45, Math.sin(a) * 0.45);
      tr.rotation.z = -Math.cos(a) * 0.28;
      tr.rotation.x = Math.sin(a) * 0.28;
      tr.castShadow = true;
      tg.add(tr);
      addFoliageCluster(Math.cos(a) * 1.05, h * 0.88, Math.sin(a) * 1.05, 0.85, 2);
    }
    return tg;
  }

  if (variant === 'willow') {
    const h = 4.6 + rng() * 1.4;
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.34, h + 1.0, 7), barkMat);
    tr.position.y = (h + 1.0) * 0.5 - 1.0;
    tr.castShadow = true;
    tg.add(tr);
    addExposedRoots(4, 0.44);
    for (let b = 0; b < 4; b++) {
      const a = (b / 4) * Math.PI * 2 + rng() * 0.45;
      const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.13, 2.3, 6), barkMat);
      limb.position.set(Math.cos(a) * 0.8, h * 0.82, Math.sin(a) * 0.8);
      limb.rotation.z = -Math.cos(a) * 0.72;
      limb.rotation.x = Math.sin(a) * 0.72;
      tg.add(limb);
      addFoliageCluster(Math.cos(a) * 1.55, h * 0.88, Math.sin(a) * 1.55, 1.05, 3);
    }
    addFoliageCluster(0, h + 0.15, 0, 1.15, 3);
    return tg;
  }

  if (variant === 'narrow_mountain') {
    const h = 6.2 + rng() * 2.4;
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.24, h * 0.88, 6), barkMat);
    tr.position.y = h * 0.42;
    tr.castShadow = true;
    tg.add(tr);
    addExposedRoots(3, 0.34);
    for (let tier = 0; tier < 3; tier++) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(1.55 - tier * 0.36, 2.7 - tier * 0.3, 7), leafMat);
      cone.position.y = h * 0.38 + tier * 1.45;
      cone.castShadow = true;
      tg.add(cone);
    }
    return tg;
  }

  // Tall Acacia / Short Acacia / Wide Canopy / Twisted Desert / Young Sapling
  const scale =
    variant === 'tall_acacia' ? 1.18
      : variant === 'wide_canopy' ? 1.12
        : variant === 'young_sapling' ? 0.56
          : variant === 'short_acacia' ? 0.78
            : 0.94;
  const trunkH = (2.1 + rng() * 1.1) * scale;
  const tilt = variant === 'twisted_desert' ? 0.34 : 0.16;
  const baseTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2 * scale, 0.38 * scale, trunkH, 7), barkMat);
  baseTrunk.position.set(0.15 * scale, trunkH * 0.44, 0);
  baseTrunk.rotation.z = (rng() > 0.5 ? 1 : -1) * tilt;
  baseTrunk.castShadow = true;
  tg.add(baseTrunk);
  if (scale >= 0.9) addExposedRoots(3, 0.42 * scale);

  const forks = variant === 'wide_canopy' ? 4 : variant === 'young_sapling' ? 2 : 3;
  for (let f = 0; f < forks; f++) {
    const spread = variant === 'wide_canopy' ? 1.05 : 0.85;
    const a = (f / forks) * Math.PI * 2 + rng() * 0.6;
    const dir = new THREE.Vector3(Math.cos(a) * spread, 0.75 + rng() * 0.35, Math.sin(a) * spread).normalize();
    const len = (2.9 + rng() * 1.3) * scale;
    const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * scale, 0.16 * scale, len, 6), barkMat);
    const origin = new THREE.Vector3(0.15 * scale, trunkH * 0.78, 0);
    limb.position.copy(origin).addScaledVector(dir, len * 0.5);
    limb.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    limb.castShadow = true;
    tg.add(limb);

    const tip = origin.clone().addScaledVector(dir, len);
    addFoliageCluster(tip.x, tip.y, tip.z, scale * (variant === 'wide_canopy' ? 1.25 : 0.98), variant === 'young_sapling' ? 2 : 3);
  }
  return tg;
}

let cachedTentRopeMat: THREE.MeshStandardMaterial | null = null;
function getTentRopeMat(): THREE.MeshStandardMaterial {
  if (!cachedTentRopeMat) {
    cachedTentRopeMat = new THREE.MeshStandardMaterial({ color: '#8f6c42', roughness: 0.96 });
  }
  return cachedTentRopeMat;
}

/** Build traditional circular or rectangular woven tribal tent with poles & anchor stones */
function buildTribalTent(
  style: 'circular' | 'rectangular',
  clothMat: THREE.Material,
  accentMat: THREE.Material,
  woodMat: THREE.Material,
  rockMat: THREE.Material,
): THREE.Group {
  const tg = new THREE.Group();
  const ropeMat = getTentRopeMat();
  if (style === 'circular') {
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.8, 3.35, 14), clothMat);
    wall.position.y = 1.85 - 1.5;
    wall.castShadow = wall.receiveShadow = true;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.22, 2.2, 14), accentMat);
    roof.position.y = 2.88;
    roof.castShadow = true;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 5.2, 6), woodMat);
    pole.position.y = 2.15 - 0.8;
    tg.add(wall, roof, pole);
    // Guy-ropes anchored to wooden pegs around perimeter
    for (let r = 0; r < 6; r++) {
      const a = (r / 6) * Math.PI * 2 + 0.2;
      const top = new THREE.Vector3(Math.cos(a) * 2.95, 1.95, Math.sin(a) * 2.95);
      const bot = new THREE.Vector3(Math.cos(a) * 4.15, 0.06, Math.sin(a) * 4.15);
      const dist = top.distanceTo(bot);
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, dist, 4), ropeMat);
      rope.position.copy(top).add(bot).multiplyScalar(0.5);
      rope.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), bot.clone().sub(top).normalize());
      const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.03, 0.34, 5), woodMat);
      peg.position.set(bot.x, 0.12, bot.z);
      tg.add(rope, peg);
    }
  } else {
    // Solid walls anchored -1.5m into ground so tents never float on sloped dunes
    const body = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.25, 3.1), clothMat);
    body.position.y = 1.75 - 1.5;
    body.castShadow = body.receiveShadow = true;
    // Properly oriented pitched gable roof built cleanly via ExtrudeGeometry (zero sideways sail!)
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-1.85, 0);
    gableShape.lineTo(1.85, 0);
    gableShape.lineTo(0, 1.35);
    gableShape.closePath();
    const roofGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 4.8, bevelEnabled: false });
    roofGeo.translate(0, 0, -2.4);
    roofGeo.rotateY(Math.PI * 0.5);
    const roof = new THREE.Mesh(roofGeo, accentMat);
    roof.position.y = 1.72;
    roof.castShadow = roof.receiveShadow = true;
    tg.add(body, roof);
    for (const sx of [-2.18, 2.18]) {
      for (const sz of [-1.52, 1.52]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.3, 5), woodMat);
        post.position.set(sx, 1.75 - 1.5, sz);
        const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.26, 0), rockMat);
        stone.position.set(sx * 1.12, 0.08, sz * 1.12);
        const top = new THREE.Vector3(sx * 1.05, 1.72, sz * 1.15);
        const bot = new THREE.Vector3(sx * 1.48, 0.05, sz * 1.55);
        const d = top.distanceTo(bot);
        const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, d, 4), ropeMat);
        rope.position.copy(top).add(bot).multiplyScalar(0.5);
        rope.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), bot.clone().sub(top).normalize());
        const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.03, 0.34, 5), woodMat);
        peg.position.set(bot.x, 0.12, bot.z);
        tg.add(post, stone, rope, peg);
      }
    }
  }
  return tg;
}

/**
 * Natural mountain distribution + dense zoned mountain vegetation + full solid colliders!
 * - Breaks up distant horizon into asymmetric clusters & isolated peaks with wide open desert & sky gaps.
 * - Populates foothills, valleys, slopes, and rock pockets with 12 distinct feathery tree silhouettes,
 *   shrubs, grasses, reeds, succulents, wildflowers & boulders.
 * - Generates solid WorldBoxCollider entries for ALL mountain cliffs, spires, mesas, arches,
 *   distant ranges, temples, huts, tribal tents, large trees & giant boulders.
 */
export function buildMountainsAndValleysWorld(
  mats: PbrMaterialSet,
  isLowQuality: boolean,
): MountainWorldHandle {
  const group = new THREE.Group();
  group.name = 'mountains_and_valleys_world';
  const extraColliders: WorldBoxCollider[] = [];
  const waterfallSheets: THREE.Mesh[] = [];
  const cloudPuffs: THREE.Mesh[] = [];
  const swayingTrees: THREE.Group[] = [];
  const disposables: Array<{ dispose: () => void }> = [];
  const rng = mulberry32(773311);

  const pushBox = (
    id: string,
    wx: number,
    baseY: number,
    wz: number,
    w: number,
    h: number,
    d: number,
    rotY: number,
    kind: WorldBoxCollider['kind'],
    label: string,
  ) => {
    const c = Math.abs(Math.cos(rotY));
    const s = Math.abs(Math.sin(rotY));
    const hx = (w * c + d * s) * 0.5;
    const hz = (w * s + d * c) * 0.5;
    extraColliders.push({
      id,
      minX: wx - hx,
      maxX: wx + hx,
      minY: baseY - 2.0,
      maxY: baseY + h,
      minZ: wz - hz,
      maxZ: wz + hz,
      kind,
      solid: true,
      label,
    });
  };

  const texSize = isLowQuality ? 256 : 512;

  const redStrata = createGeologicalStrataTextures(
    texSize,
    [[148, 66, 38], [176, 86, 48], [122, 48, 30], [186, 108, 64], [96, 42, 26]],
    110221,
  );
  const canyonStrata = createGeologicalStrataTextures(
    texSize,
    [[196, 134, 82], [178, 104, 62], [156, 128, 96], [214, 168, 118], [134, 88, 58]],
    220443,
  );
  const darkStrata = createGeologicalStrataTextures(
    texSize,
    [[82, 74, 68], [64, 58, 54], [98, 86, 76], [52, 48, 46]],
    330665,
  );
  const foliageTex = createMountainFoliageCardTexture(isLowQuality ? 128 : 256);
  const meadowTex = createFeatheredMeadowTexture(isLowQuality ? 256 : 512);
  const contactShadowTex = createContactShadowTexture(128);
  const mountainWater = createMountainWaterTextures(isLowQuality ? 128 : 256);
  const wovenTentTex = createWovenTentTexture(256);
  disposables.push(
    redStrata.map, redStrata.bump, canyonStrata.map, canyonStrata.bump, darkStrata.map, darkStrata.bump,
    foliageTex, meadowTex, contactShadowTex, mountainWater.map, mountainWater.bump, wovenTentTex,
  );

  const redCliffMat = new THREE.MeshStandardMaterial({
    map: redStrata.map, bumpMap: redStrata.bump, bumpScale: 0.72, roughness: 0.94, metalness: 0.02, side: THREE.DoubleSide,
  });
  const canyonCliffMat = new THREE.MeshStandardMaterial({
    map: canyonStrata.map, bumpMap: canyonStrata.bump, bumpScale: 0.68, roughness: 0.93, metalness: 0.02, side: THREE.DoubleSide,
  });
  const darkGraniteMat = new THREE.MeshStandardMaterial({
    map: darkStrata.map, bumpMap: darkStrata.bump, bumpScale: 0.62, roughness: 0.92, metalness: 0.04, side: THREE.DoubleSide,
  });
  const screeMat = new THREE.MeshStandardMaterial({
    color: '#8e6b4d', map: canyonStrata.map, bumpMap: canyonStrata.bump, bumpScale: 0.42, roughness: 0.96, side: THREE.DoubleSide,
  });
  const capLimestoneMat = new THREE.MeshStandardMaterial({
    color: '#cbb594', map: canyonStrata.map, bumpMap: canyonStrata.bump, bumpScale: 0.34, roughness: 0.9, side: THREE.DoubleSide,
  });
  const barkMat = new THREE.MeshStandardMaterial({
    color: '#6b4228', bumpMap: mats.barkBump, bumpScale: 0.26, roughness: 0.95,
  });
  const foliageCardMat = new THREE.MeshStandardMaterial({
    map: foliageTex, alphaTest: 0.32, side: THREE.DoubleSide, roughness: 0.88, metalness: 0.0,
  });
  const valleyMeadowMat = new THREE.MeshStandardMaterial({
    map: meadowTex, transparent: true, depthWrite: false, roughness: 0.95, metalness: 0.0, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  const lakeBankMat = new THREE.MeshStandardMaterial({
    color: '#6f6246', map: canyonStrata.map, roughness: 0.96, side: THREE.DoubleSide,
  });
  const valleyGrassMat = new THREE.MeshStandardMaterial({ color: '#4e7d3b', roughness: 0.94, side: THREE.DoubleSide });
  const dryGrassMat = new THREE.MeshStandardMaterial({ color: '#b59d54', roughness: 0.94, side: THREE.DoubleSide });
  const leafDarkMat = new THREE.MeshStandardMaterial({ color: '#3b6a32', roughness: 0.88 });
  const leafBrightMat = new THREE.MeshStandardMaterial({ color: '#5c8f3e', roughness: 0.86 });
  const shrubMat = new THREE.MeshStandardMaterial({ color: '#6b7e3f', roughness: 0.92 });
  const dryBushMat = new THREE.MeshStandardMaterial({ color: '#7a6544', roughness: 0.95 });
  const succulentMat = new THREE.MeshStandardMaterial({ color: '#527e5f', roughness: 0.8 });
  const cattailMat = new THREE.MeshStandardMaterial({ color: '#52341d', roughness: 0.94 });
  const pebbleMat = new THREE.MeshStandardMaterial({ color: '#70685c', roughness: 0.86 });
  const shadowDecalMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const waterMat = new THREE.MeshStandardMaterial({
    color: '#259cb0', map: mountainWater.map, bumpMap: mountainWater.bump, bumpScale: 0.14,
    emissive: '#0c3e4b', emissiveIntensity: 0.16, roughness: 0.09, metalness: 0.42,
    envMapIntensity: 1.4, transparent: true, opacity: 0.88, side: THREE.DoubleSide,
  });
  const foamMat = new THREE.MeshBasicMaterial({ color: '#dff6ff', transparent: true, opacity: 0.72, side: THREE.DoubleSide });
  const wfMat = new THREE.MeshBasicMaterial({ color: '#cceeff', transparent: true, opacity: 0.8, side: THREE.DoubleSide });
  const flowerColors = ['#f59e0b', '#a855f7', '#fb7185', '#f8fafc', '#facc15'];
  const flowerMats = flowerColors.map((c) => new THREE.MeshBasicMaterial({ color: c }));
  const goatWhiteMat = new THREE.MeshStandardMaterial({ color: '#e6dfd1', roughness: 0.92 });
  const goatBrownMat = new THREE.MeshStandardMaterial({ color: '#78573d', roughness: 0.92 });
  const goatHornMat = new THREE.MeshStandardMaterial({ color: '#3b2e22', roughness: 0.85 });
  const ironPotMat = new THREE.MeshStandardMaterial({ color: '#2b2826', roughness: 0.65, metalness: 0.62 });
  disposables.push(
    redCliffMat, canyonCliffMat, darkGraniteMat, screeMat, capLimestoneMat, barkMat, foliageCardMat,
    valleyMeadowMat, lakeBankMat, valleyGrassMat, dryGrassMat, leafDarkMat, leafBrightMat, shrubMat, dryBushMat, succulentMat,
    cattailMat, pebbleMat, shadowDecalMat, waterMat, foamMat, wfMat, goatWhiteMat, goatBrownMat, goatHornMat, ironPotMat, ...flowerMats,
  );

  // Shared lightweight vegetation geometries
  const shrubGeo = new THREE.DodecahedronGeometry(0.65, 1);
  const grassBladeGeo = createGrassTuftGeo();
  const reedGeo = new THREE.CylinderGeometry(0.025, 0.045, 1.35, 5);
  const reedHeadGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.24, 6);
  const rockPocketGeo = new THREE.DodecahedronGeometry(0.95, 0);
  const pebbleGeo = new THREE.DodecahedronGeometry(0.28, 0);
  const flGeo = new THREE.DodecahedronGeometry(0.22, 0);
  const shadowQuadGeo = new THREE.PlaneGeometry(1, 1);
  shadowQuadGeo.rotateX(-Math.PI * 0.5);
  disposables.push(shrubGeo, grassBladeGeo, reedGeo, reedHeadGeo, rockPocketGeo, pebbleGeo, flGeo, shadowQuadGeo);

  const animatedNpcs: Array<{ mesh: THREE.Object3D; baseY: number; phase: number }> = [];
  const animatedGoats: Array<{ head: THREE.Object3D; phase: number }> = [];

  const valleyVariants: MountainTreeVariant[] = ['tall_acacia', 'willow', 'wide_canopy', 'palm', 'multi_trunk', 'young_sapling'];
  const foothillVariants: MountainTreeVariant[] = ['tall_acacia', 'short_acacia', 'twisted_desert', 'multi_trunk', 'dead_standing', 'broken_stump', 'fallen_log'];
  const slopeVariants: MountainTreeVariant[] = ['narrow_mountain', 'twisted_desert', 'short_acacia', 'dead_standing'];

  // ── 1. All 16 Named Playable Mountain Ranges, Spire Walls, Mesas, Waterfalls, Lakes & Zoned Vegetation ──
  const buildLocation = (loc: MountainLocationDef) => {
    const locG = new THREE.Group();
    const gy = getTerrainHeight(loc.x, loc.z);
    locG.name = `mv_${loc.id}`;
    locG.position.set(loc.x, gy, loc.z);

    const isSpireType =
      loc.formation === 'jagged_peak' ||
      loc.formation === 'red_sandstone' ||
      loc.formation === 'dark_granite' ||
      loc.formation === 'eroded_cliff';

    const primaryMat =
      loc.formation === 'red_sandstone' || loc.formation === 'isolated_mesa' ? redCliffMat
        : loc.formation === 'dark_granite' ? darkGraniteMat
          : canyonCliffMat;

    const monumentalHeight = loc.peakHeight * 1.48;
    const clusterCount = isLowQuality ? 3 : loc.kind === 'stone_crown_peaks' ? 6 : 4;

    for (let p = 0; p < clusterCount; p++) {
      const a = (p / clusterCount) * Math.PI * 1.45 - Math.PI * 1.25;
      const d = loc.radius * (0.76 + rng() * 0.24);
      const cw = 24 + rng() * 24;
      const ch = monumentalHeight * (0.68 + rng() * 0.48);
      const formation = isSpireType
        ? buildCathedralSpireCluster(cw, ch, p % 2 === 0 ? primaryMat : redCliffMat, screeMat, rng)
        : buildSteppedCanyonCliff(cw * 0.85, ch, primaryMat, screeMat, capLimestoneMat, rng);
      const lx = Math.cos(a) * d;
      const lz = Math.sin(a) * d;
      const rotY = a + Math.PI * 0.5;
      const colW = isSpireType ? cw * 1.25 : cw * 1.38;
      const colD = isSpireType ? cw * 0.88 : cw * 1.38;
      // STRICT PATH CLEARANCE: carve natural canyon entrance passes so NO trail ever hits a cliff wall!
      const cliffClearRad = Math.hypot(colW, colD) * 0.52;
      if (isInsidePathClearance(loc.x + lx, loc.z + lz, cliffClearRad, 4.5)) {
        continue;
      }
      const cliffLocalY = sampleMinGroundY(loc.x + lx, loc.z + lz, cw * 0.55) - gy;
      formation.position.set(lx, cliffLocalY, lz);
      formation.rotation.y = rotY;
      locG.add(formation);

      // Solid cliff collider matching core wall footprint
      pushBox(`mv_cliff_${loc.id}_${p}`, loc.x + lx, gy + cliffLocalY, loc.z + lz, colW, ch, colD, rotY, 'cliff', `${loc.name} Cliff`);

      // Sparse hardy shrubs & dry grass tucked firmly into boulder cracks at exact local terrain height!
      const pocketCount = isLowQuality ? 2 : 4;
      for (let pk = 0; pk < pocketCount; pk++) {
        const pa = a + Math.PI + (rng() - 0.5) * 1.1;
        const pr = cw * 0.56 + rng() * 6.5;
        const bx = lx + Math.cos(pa) * pr;
        const bz = lz + Math.sin(pa) * pr;
        if (isInsidePathClearance(loc.x + bx, loc.z + bz, 1.5, 3.2)) continue;
        const bLocalY = getTerrainHeight(loc.x + bx, loc.z + bz) - gy;
        const bush = new THREE.Mesh(shrubGeo, pk % 3 === 0 ? dryBushMat : shrubMat);
        const bs = 0.65 + rng() * 0.9;
        bush.scale.set(bs * 1.3, bs * 0.72, bs * 1.2);
        bush.position.set(bx, bLocalY + bs * 0.2, bz);
        locG.add(bush);
        const bldr = new THREE.Mesh(rockPocketGeo, screeMat);
        const rs = 0.7 + rng() * 1.1;
        bldr.scale.set(rs * 1.2, rs * 0.68, rs);
        bldr.position.set(bx + 0.8, getTerrainHeight(loc.x + bx + 0.8, loc.z + bz + 0.6) - gy + rs * 0.12, bz + 0.6);
        locG.add(bldr);
      }
    }

    // Centerpiece Mesa / Plateau cliff wall rising solidly from lowest footprint ground
    if (loc.formation === 'isolated_mesa') {
      const mRad = loc.radius * 0.62;
      const mH = monumentalHeight * 1.12;
      if (!isInsidePathClearance(loc.x, loc.z, mRad * 1.12, 4.5)) {
        const heroMesa = buildSteppedCanyonCliff(mRad, mH, redCliffMat, screeMat, capLimestoneMat, rng);
        const mesaLocalY = sampleMinGroundY(loc.x, loc.z, mRad * 0.75) - gy;
        heroMesa.position.y = mesaLocalY;
        locG.add(heroMesa);
        pushBox(`mv_mesa_${loc.id}`, loc.x, gy + mesaLocalY, loc.z, mRad * 1.55, mH, mRad * 1.55, 0, 'cliff', `${loc.name} Mesa`);
      }
    }

    // Natural giant stone arches with deep grounded pier plinths (players walk cleanly UNDER!)
    if (loc.kind === 'stone_crown_peaks' || loc.kind === 'twin_arch_canyon') {
      const piersClear = !isInsidePathClearance(loc.x - 24, loc.z, 5.0, 3.8) && !isInsidePathClearance(loc.x + 24, loc.z, 5.0, 3.8);
      if (piersClear) {
        const arch = new THREE.Mesh(new THREE.TorusGeometry(24, 5.2, 10, 24, Math.PI), primaryMat);
        arch.position.set(0, 7.5, 0);
        arch.castShadow = true;
        locG.add(arch);
        for (const px of [-24, 24]) {
          const foot = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 7.2, 22, 10), primaryMat);
          foot.position.set(px, -2.5, 0);
          locG.add(foot);
        }
        pushBox(`mv_arch_l_${loc.id}`, loc.x - 24, gy, loc.z, 7.2, 16, 8.2, 0, 'cliff', 'Stone Arch Pier');
        pushBox(`mv_arch_r_${loc.id}`, loc.x + 24, gy, loc.z, 7.2, 16, 8.2, 0, 'cliff', 'Stone Arch Pier');
      }
      if (loc.kind === 'twin_arch_canyon') {
        const ca = Math.cos(0.85) * 15;
        const sa = Math.sin(0.85) * 15;
        const p2Clear = !isInsidePathClearance(loc.x + 18 - ca, loc.z - 14 + sa, 3.8, 3.5) && !isInsidePathClearance(loc.x + 18 + ca, loc.z - 14 - sa, 3.8, 3.5);
        if (p2Clear) {
          const arch2 = new THREE.Mesh(new THREE.TorusGeometry(15, 3.6, 10, 20, Math.PI), redCliffMat);
          arch2.position.set(18, 5.0, -14);
          arch2.rotation.y = 0.85;
          locG.add(arch2);
          for (const [px, pz] of [[18 - ca, -14 + sa], [18 + ca, -14 - sa]]) {
            const foot2 = new THREE.Mesh(new THREE.CylinderGeometry(4.0, 5.6, 18, 10), redCliffMat);
            foot2.position.set(px, -3.5, pz);
            locG.add(foot2);
          }
          pushBox(`mv_arch2_l_${loc.id}`, loc.x + 18 - ca, gy, loc.z - 14 + sa, 5.2, 12, 5.8, 0.85, 'cliff', 'Stone Arch Pier');
          pushBox(`mv_arch2_r_${loc.id}`, loc.x + 18 + ca, gy, loc.z - 14 - sa, 5.2, 12, 5.8, 0.85, 'cliff', 'Stone Arch Pier');
        }
      }
    }

    // Terrain-conforming, radially feathered valley floor meadow (NO floating grass slab!)
    if (loc.lushness === 'very_lush' || loc.lushness === 'moderate') {
      const meadow = buildGroundedValleyMeadowMesh(loc.x, loc.z, gy, loc.radius * 0.78, valleyMeadowMat, 9, 32);
      locG.add(meadow);
    }

    // Freshwater mountain lake seated inside a grounded basin collar + shore foam + rooted reeds!
    if (loc.hasWater && loc.waterRadius > 0) {
      const lakeLocalY = Math.max(
        getTerrainHeight(loc.x, loc.z) - gy,
        sampleMinGroundY(loc.x, loc.z, loc.waterRadius * 0.6) - gy,
      ) + 0.08;
      const collar = buildLakeBasinCollar(loc.x, loc.z, gy, lakeLocalY, loc.waterRadius, lakeBankMat, 28);
      locG.add(collar);

      const lake = new THREE.Mesh(new THREE.CircleGeometry(loc.waterRadius, 28), waterMat);
      lake.rotation.x = -Math.PI * 0.5;
      lake.position.y = lakeLocalY;
      locG.add(lake);
      const shoreFoam = new THREE.Mesh(new THREE.RingGeometry(loc.waterRadius * 0.93, loc.waterRadius * 1.01, 28), foamMat);
      shoreFoam.rotation.x = -Math.PI * 0.5;
      shoreFoam.position.y = lakeLocalY + 0.02;
      locG.add(shoreFoam);

      // Shoreline reeds with cattail heads & wet-sand pebbles rooted below terrain height
      const reedCount = isLowQuality ? 10 : 22;
      for (let ri = 0; ri < reedCount; ri++) {
        const ra = (ri / reedCount) * Math.PI * 2 + (rng() - 0.5) * 0.25;
        const rd = loc.waterRadius * (0.98 + rng() * 0.14);
        const rx = Math.cos(ra) * rd;
        const rz = Math.sin(ra) * rd;
        const ry = Math.max(lakeLocalY - 0.18, getTerrainHeight(loc.x + rx, loc.z + rz) - gy);
        const reed = new THREE.Mesh(reedGeo, ri % 3 === 0 ? dryGrassMat : valleyGrassMat);
        reed.position.set(rx, ry + 0.42, rz);
        reed.rotation.z = (rng() - 0.5) * 0.22;
        locG.add(reed);
        if (ri % 2 === 0) {
          const head = new THREE.Mesh(reedHeadGeo, cattailMat);
          head.position.set(rx - Math.sin(reed.rotation.z) * 0.52, ry + 0.96, rz);
          head.rotation.z = reed.rotation.z;
          locG.add(head);
        }
        if (ri % 2 === 1) {
          const peb = new THREE.Mesh(pebbleGeo, pebbleMat);
          const ps = 0.7 + rng() * 1.1;
          peb.scale.set(ps * 1.35, ps * 0.55, ps);
          peb.position.set(Math.cos(ra) * (loc.waterRadius * 0.99), lakeLocalY - 0.04, Math.sin(ra) * (loc.waterRadius * 0.99));
          locG.add(peb);
        }
      }

      if (loc.kind === 'blue_mirror_lake') {
        const isl = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 7.2, 3.8, 12), lakeBankMat);
        isl.position.set(2.5, lakeLocalY - 1.1, -1.5);
        locG.add(isl);
        const islTop = new THREE.Mesh(new THREE.CylinderGeometry(4.9, 5.2, 0.35, 12), valleyGrassMat);
        islTop.position.set(2.5, lakeLocalY + 0.72, -1.5);
        locG.add(islTop);
        const islTree = buildMountainTreeVariant('willow', barkMat, foliageCardMat, leafBrightMat, rng);
        islTree.position.set(2.5, lakeLocalY + 0.85, -1.5);
        locG.add(islTree);
        swayingTrees.push(islTree);
      }

      if (loc.kind === 'whispering_river') {
        const bridge = new THREE.Mesh(new THREE.BoxGeometry(loc.waterRadius * 2.3, 0.35, 3.2), mats.wood);
        bridge.position.set(0, lakeLocalY + 1.0, 0);
        bridge.castShadow = bridge.receiveShadow = true;
        locG.add(bridge);
        for (const sz of [-1.5, 1.5]) {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(loc.waterRadius * 2.3, 0.18, 0.18), mats.wood);
          rail.position.set(0, lakeLocalY + 1.8, sz);
          locG.add(rail);
          pushBox(`mv_bridge_rail_${loc.id}_${sz}`, loc.x, gy + lakeLocalY + 0.45, loc.z + sz, loc.waterRadius * 2.3, 1.4, 0.35, 0, 'world', 'Bridge Rail');
        }
      }
    }

    // Tall cascading waterfalls tumbling down sheer cliff walls!
    if (loc.hasWaterfall) {
      const wfCount = loc.kind === 'three_waterfalls' ? 3 : 1;
      for (let wi = 0; wi < wfCount; wi++) {
        const ox = wfCount === 1 ? 0 : (wi - 1) * 12;
        const wfH = loc.kind === 'three_waterfalls' ? 34 + (wi === 1 ? 10 : 0) : 28;
        const sheet = new THREE.Mesh(new THREE.PlaneGeometry(4.8, wfH, 1, 6), wfMat);
        sheet.position.set(ox, wfH * 0.5 + 0.1, -loc.waterRadius * 0.85);
        sheet.userData.baseY = sheet.position.y;
        sheet.userData.phase = wi * 1.3;
        locG.add(sheet);
        waterfallSheets.push(sheet);
        const splash = new THREE.Mesh(new THREE.SphereGeometry(2.9, 8, 6), foamMat);
        splash.scale.set(1.5, 0.5, 1.2);
        splash.position.set(ox, 0.35, -loc.waterRadius * 0.72);
        locG.add(splash);
      }
    }

    // Irregular Natural Clustered Vegetation (dense in water valleys, medium in foothills, sparse on dry slopes!)
    const treeCount =
      loc.lushness === 'very_lush' ? (isLowQuality ? 10 : 20)
        : loc.lushness === 'moderate' ? (isLowQuality ? 6 : 12)
          : (isLowQuality ? 2 : 5);
    const baseClusterAngle = rng() * Math.PI * 2;
    for (let ti = 0; ti < treeCount; ti++) {
      // Cluster naturally into 2–3 groves instead of an even circle!
      const grove = (ti % 3) * (Math.PI * 0.68) + baseClusterAngle;
      const a = grove + (rng() - 0.5) * 0.95;
      const d = (loc.hasWater ? loc.waterRadius + 4.5 : 10) + rng() * (loc.radius * 0.55);
      const tx = Math.cos(a) * d;
      const tz = Math.sin(a) * d;
      if (isInsidePathClearance(loc.x + tx, loc.z + tz, 2.2, 3.4)) continue;
      const pool = loc.hasWater && d < loc.waterRadius + 16 ? valleyVariants : ti % 4 === 0 ? slopeVariants : foothillVariants;
      const variant = pool[Math.floor(rng() * pool.length)];
      const tree = buildMountainTreeVariant(variant, barkMat, foliageCardMat, ti % 2 === 0 ? leafDarkMat : leafBrightMat, rng);
      const ty = getTerrainHeight(loc.x + tx, loc.z + tz) - gy;
      tree.position.set(tx, ty - 0.15, tz);
      tree.rotation.y = rng() * Math.PI * 2;
      locG.add(tree);

      if (variant !== 'fallen_log' && variant !== 'young_sapling') {
        swayingTrees.push(tree);
        pushBox(`mv_tree_${loc.id}_${ti}`, loc.x + tx, gy + ty, loc.z + tz, 0.95, 4.2, 0.95, 0, 'prop', 'Mountain Tree Trunk');
      }

      // Groundcover grass & companion rock seated flush on local terrain
      const gcx = tx + (rng() - 0.5) * 2.2;
      const gcz = tz + (rng() - 0.5) * 2.2;
      const gClump = new THREE.Mesh(grassBladeGeo, loc.lushness === 'very_lush' ? valleyGrassMat : dryGrassMat);
      gClump.scale.set(2.2, 0.8 + rng() * 0.7, 2.2);
      gClump.position.set(gcx, getTerrainHeight(loc.x + gcx, loc.z + gcz) - gy + 0.18, gcz);
      locG.add(gClump);
    }

    // Scattered irregular bushes, dry yellow grass, succulents & wildflowers — ALL grounded to real terrain height!
    const grassCount = loc.lushness === 'very_lush' ? (isLowQuality ? 18 : 38) : (isLowQuality ? 8 : 18);
    for (let gi = 0; gi < grassCount; gi++) {
      const a = rng() * Math.PI * 2;
      const d = (loc.hasWater ? loc.waterRadius + 2 : 5) + rng() * (loc.radius * 0.62);
      const gx = Math.cos(a) * d;
      const gz = Math.sin(a) * d;
      if (isInsidePathClearance(loc.x + gx, loc.z + gz, 1.0, 3.0)) continue;
      const gLocalY = getTerrainHeight(loc.x + gx, loc.z + gz) - gy;
      if (gi % 4 === 0) {
        const suc = new THREE.Mesh(shrubGeo, succulentMat);
        suc.scale.set(0.55, 0.35, 0.55);
        suc.position.set(gx, gLocalY + 0.08, gz);
        locG.add(suc);
      } else {
        const turf = new THREE.Mesh(grassBladeGeo, gi % 2 === 0 && loc.lushness !== 'sparse' ? valleyGrassMat : dryGrassMat);
        const gs = 0.8 + rng() * 1.1;
        turf.scale.set(gs * 1.6, gs, gs * 1.6);
        turf.position.set(gx, gLocalY + 0.14 * gs, gz);
        locG.add(turf);
      }
    }

    if (loc.kind === 'wildflower_basin' || loc.lushness === 'very_lush') {
      const fCount = loc.kind === 'wildflower_basin' ? (isLowQuality ? 20 : 48) : (isLowQuality ? 10 : 22);
      for (let fi = 0; fi < fCount; fi++) {
        const a = rng() * Math.PI * 2;
        const d = (loc.hasWater ? loc.waterRadius + 2 : 3) + rng() * (loc.radius * 0.46);
        const fx = Math.cos(a) * d;
        const fz = Math.sin(a) * d;
        const fl = new THREE.Mesh(flGeo, flowerMats[fi % flowerMats.length]);
        fl.position.set(fx, getTerrainHeight(loc.x + fx, loc.z + fz) - gy + 0.12, fz);
        locG.add(fl);
      }
    }

    if (loc.kind === 'forgotten_highland_temple') {
      if (!isInsidePathClearance(loc.x, loc.z, 11.5, 4.0)) {
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(18, 5.2, 16), canyonCliffMat);
        plinth.position.y = 2.2 - 3.0;
        pushBox(`mv_temple_plinth_${loc.id}`, loc.x, gy, loc.z, 18, 2.2, 16, 0, 'world', 'Highland Temple Plinth');
        for (const sx of [-6, -2, 2, 6]) {
          const col = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.78, 9.2, 10), capLimestoneMat);
          col.position.set(sx, 6.8, 5.2);
          col.castShadow = true;
          locG.add(col);
          pushBox(`mv_temple_col_${loc.id}_${sx}`, loc.x + sx, gy + 2.2, loc.z + 5.2, 1.55, 9.2, 1.55, 0, 'world', 'Highland Temple Pillar');
        }
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(15, 1.4, 2.6), capLimestoneMat);
        lintel.position.set(0, 12.1, 5.2);
        locG.add(plinth, lintel);
      }
    } else if (loc.kind === 'ancient_mountain_settlement') {
      for (let bi = 0; bi < 4; bi++) {
        const hx = (bi - 1.5) * 9;
        const hz = (bi % 2) * 8 - 4;
        if (isInsidePathClearance(loc.x + hx, loc.z + hz, 4.2, 3.6)) continue;
        const hyLocal = sampleMinGroundY(loc.x + hx, loc.z + hz, 3.6) - gy;
        const hut = new THREE.Mesh(new THREE.BoxGeometry(6.5, 7.2, 5.2), canyonCliffMat);
        hut.position.set(hx, hyLocal + 4.2 - 3.6, hz);
        hut.castShadow = hut.receiveShadow = true;
        locG.add(hut);
        pushBox(`mv_hut_${loc.id}_${bi}`, loc.x + hx, gy + hyLocal, loc.z + hz, 6.5, 4.2, 5.2, 0, 'world', 'Mountain Settlement Hut');
      }
    }

    if (monumentalHeight >= 55) {
      const puff = new THREE.Mesh(
        new THREE.SphereGeometry(18, 8, 6),
        new THREE.MeshBasicMaterial({ color: '#f8fafc', transparent: true, opacity: 0.16, depthWrite: false }),
      );
      puff.scale.set(2.8, 0.42, 1.6);
      puff.position.set((rng() - 0.5) * 35, monumentalHeight * 0.88 + 14, (rng() - 0.5) * 24);
      puff.userData.baseX = puff.position.x;
      puff.userData.phase = rng() * Math.PI * 2;
      locG.add(puff);
      cloudPuffs.push(puff);
    }

    group.add(locG);
  };

  for (const loc of MOUNTAIN_VALLEY_LOCATIONS) {
    buildLocation(loc);
  }

  // ── 2. NATURAL ASYMMETRIC DISTANT MOUNTAIN RANGES (WIDE OPEN DESERT & SKY GAPS!) ──
  // Carefully clustered into 4 independent distant range sectors + 2 isolated monoliths
  // leaving huge open golden-desert & blue-sky horizons between them!
  const distantSectors: Array<{ centerDeg: number; spanDeg: number; count: number; distMin: number; distMax: number; heightMin: number; heightMax: number; style: 'red' | 'canyon' | 'dark' }> = [
    { centerDeg: -65, spanDeg: 38, count: isLowQuality ? 3 : 5, distMin: 410, distMax: 475, heightMin: 110, heightMax: 205, style: 'red' },     // NNW Cathedral Range
    { centerDeg: 42, spanDeg: 26, count: isLowQuality ? 2 : 4, distMin: 430, distMax: 495, heightMin: 90, heightMax: 168, style: 'canyon' },   // NE Stepped Canyon Range
    { centerDeg: 148, spanDeg: 20, count: isLowQuality ? 1 : 2, distMin: 445, distMax: 510, heightMin: 80, heightMax: 145, style: 'red' },     // SSE Twin Isolated Peaks
    { centerDeg: 215, spanDeg: 10, count: 1, distMin: 435, distMax: 470, heightMin: 125, heightMax: 155, style: 'dark' },                       // WSW Lone Volcanic Giant
  ];

  let dhIdx = 0;
  for (const sec of distantSectors) {
    for (let i = 0; i < sec.count; i++) {
      const frac = sec.count === 1 ? 0 : (i / (sec.count - 1)) - 0.5;
      const deg = sec.centerDeg + frac * sec.spanDeg + (rng() - 0.5) * 6;
      const ang = (deg * Math.PI) / 180;
      const dist = sec.distMin + rng() * (sec.distMax - sec.distMin);
      const hx = Math.cos(ang) * dist;
      const hz = Math.sin(ang) * dist;
      const mw = 48 + rng() * 44;
      const mh = sec.heightMin + rng() * (sec.heightMax - sec.heightMin);
      const cliffMat = sec.style === 'red' ? redCliffMat : sec.style === 'dark' ? darkGraniteMat : canyonCliffMat;
      const hy = sampleMinGroundY(hx, hz, mw * 0.65);
      const distForm =
        sec.style === 'red' || i % 2 === 0
          ? buildCathedralSpireCluster(mw, mh, cliffMat, screeMat, rng)
          : buildSteppedCanyonCliff(mw * 0.9, mh * 0.85, cliffMat, screeMat, capLimestoneMat, rng);
      const rotY = ang + Math.PI * 0.5;
      distForm.position.set(hx, hy - 2.0, hz);
      distForm.rotation.y = rotY;
      group.add(distForm);

      pushBox(`mv_horizon_${dhIdx++}`, hx, hy - 4, hz, mw * 1.15, mh, mw * 0.92, rotY, 'cliff', 'Distant Mountain Peak');

      // Scatter small foothill vegetation pockets at the base facing the oasis
      if (!isLowQuality) {
        const inwardA = ang + Math.PI;
        for (let ft = 0; ft < 3; ft++) {
          const fa = inwardA + (rng() - 0.5) * 0.8;
          const fx = hx + Math.cos(fa) * (mw * 0.72 + rng() * 14);
          const fz = hz + Math.sin(fa) * (mw * 0.72 + rng() * 14);
          const tree = buildMountainTreeVariant(foothillVariants[ft % foothillVariants.length], barkMat, foliageCardMat, leafDarkMat, rng);
          tree.position.set(fx, getTerrainHeight(fx, fz), fz);
          group.add(tree);
        }
      }
    }
  }

  // ── 3. 8 Nearest Occupied Tribal Tent Settlements with Solid Tent/Fire Colliders, NPCs & Grazing Goats ──
  const activeCamps = isLowQuality ? TRIBAL_SETTLEMENTS.slice(0, 5) : TRIBAL_SETTLEMENTS.slice(0, 8);
  const flameMat = new THREE.MeshBasicMaterial({ color: '#ffae34', transparent: true, opacity: 0.9 });
  disposables.push(flameMat);

  for (const camp of activeCamps) {
    const cul = TRIBAL_CULTURES[camp.cultureId];
    const safeCamp = relocateOutsidePath(camp.x, camp.z, 12.5, 4.8, 72);
    const campX = safeCamp.x;
    const campZ = safeCamp.z;
    const cg = new THREE.Group();
    const gy = getTerrainHeight(campX, campZ);
    cg.name = `tribal_${camp.id}`;
    cg.position.set(campX, gy, campZ);
    cg.rotation.y = camp.rotY;

    const cMat = new THREE.MeshStandardMaterial({ color: cul.tentPrimaryHex, map: wovenTentTex, bumpMap: mats.fabricBump, bumpScale: 0.08, roughness: 0.92, side: THREE.DoubleSide });
    const aMat = new THREE.MeshStandardMaterial({ color: cul.tentAccentHex, map: wovenTentTex, bumpMap: mats.fabricBump, bumpScale: 0.06, roughness: 0.9, side: THREE.DoubleSide });
    disposables.push(cMat, aMat);

    const cosC = Math.cos(camp.rotY);
    const sinC = Math.sin(camp.rotY);
    const campToWorld = (lx: number, lz: number) => ({
      wx: campX + lx * cosC + lz * sinC,
      wz: campZ - lx * sinC + lz * cosC,
    });

    // Stone campfire ring + crossed firewood + cooking tripod & pot + contact shadow
    const fireShadow = new THREE.Mesh(shadowQuadGeo, shadowDecalMat);
    fireShadow.scale.set(2.8, 1, 2.8);
    fireShadow.position.y = 0.04;
    cg.add(fireShadow);
    for (let s = 0; s < 8; s++) {
      const sa = (s / 8) * Math.PI * 2;
      const st = new THREE.Mesh(pebbleGeo, pebbleMat);
      st.scale.set(1.1, 0.72, 0.95);
      st.position.set(Math.cos(sa) * 0.68, 0.12, Math.sin(sa) * 0.68);
      cg.add(st);
    }
    for (let l = 0; l < 3; l++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.92, 5), barkMat);
      log.position.y = 0.16;
      log.rotation.z = Math.PI * 0.42;
      log.rotation.y = (l * Math.PI) / 3;
      cg.add(log);
    }
    for (let tp = 0; tp < 3; tp++) {
      const ta = (tp / 3) * Math.PI * 2 + 0.4;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.032, 1.85, 5), mats.wood);
      pole.position.set(Math.cos(ta) * 0.34, 0.85, Math.sin(ta) * 0.34);
      pole.rotation.z = Math.cos(ta) * 0.32;
      pole.rotation.x = -Math.sin(ta) * 0.32;
      cg.add(pole);
    }
    const pot = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), ironPotMat);
    pot.scale.set(1.05, 0.82, 1.05);
    pot.position.y = 0.82;
    const fire = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.72, 6), flameMat);
    fire.position.y = 0.42;
    fire.name = 'campfire_flame';
    cg.add(pot, fire);
    pushBox(`tribal_fire_${camp.id}`, campX, gy, campZ, 1.4, 1.3, 1.4, 0, 'prop', 'Campfire Ring');

    for (let t = 0; t < camp.tentCount; t++) {
      const a = (t / camp.tentCount) * Math.PI * 2 + 0.35;
      const d = 8.2 + (t % 2) * 2.2;
      const lx = Math.cos(a) * d;
      const lz = Math.sin(a) * d;
      const style = camp.tentStyle === 'mixed' ? (t % 2 === 0 ? 'circular' : 'rectangular') : camp.tentStyle;
      const wp = campToWorld(lx, lz);
      if (isInsidePathClearance(wp.wx, wp.wz, 3.2, 3.5)) continue;
      const tent = buildTribalTent(style, cMat, aMat, mats.wood, mats.rock);
      const tentLocalY = getTerrainHeight(wp.wx, wp.wz) - gy;
      tent.position.set(lx, tentLocalY, lz);
      tent.rotation.y = -a + Math.PI * 0.5;
      const tShadow = new THREE.Mesh(shadowQuadGeo, shadowDecalMat);
      tShadow.scale.set(style === 'circular' ? 7.2 : 6.4, 1, style === 'circular' ? 7.2 : 5.2);
      tShadow.position.set(lx, tentLocalY + 0.04, lz);
      cg.add(tShadow, tent);
      pushBox(
        `tribal_tent_${camp.id}_${t}`,
        wp.wx,
        gy + tentLocalY,
        wp.wz,
        style === 'circular' ? 5.2 : 4.4,
        3.2,
        style === 'circular' ? 5.2 : 3.2,
        camp.rotY - a + Math.PI * 0.5,
        'world',
        'Tribal Tent',
      );
    }

    // Patterned rug, banded clay amphorae, wooden crate & hooped barrel
    const rugWp = campToWorld(0, 2.6);
    const rug = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.05, 2.2), aMat);
    rug.position.set(0, getTerrainHeight(rugWp.wx, rugWp.wz) - gy + 0.03, 2.6);
    const jarWp = campToWorld(2.2, 1.8);
    const jarBaseY = getTerrainHeight(jarWp.wx, jarWp.wz) - gy;
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 0.68, 10), mats.terracotta);
    jar.position.set(2.2, jarBaseY + 0.34, 1.8);
    const jarRim = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.03, 5, 10), mats.terracotta);
    jarRim.rotation.x = Math.PI * 0.5;
    jarRim.position.set(2.2, jarBaseY + 0.68, 1.8);
    const crateWp = campToWorld(-2.4, 2.0);
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.64, 0.68), mats.wood);
    crate.position.set(-2.4, getTerrainHeight(crateWp.wx, crateWp.wz) - gy + 0.32, 2.0);
    crate.rotation.y = 0.25;
    crate.castShadow = crate.receiveShadow = true;
    const barWp = campToWorld(-1.55, 2.35);
    const barY = getTerrainHeight(barWp.wx, barWp.wz) - gy;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.24, 0.72, 10), mats.wood);
    barrel.position.set(-1.55, barY + 0.36, 2.35);
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.02, 5, 12), ironPotMat);
    hoop.rotation.x = Math.PI * 0.5;
    hoop.position.set(-1.55, barY + 0.56, 2.35);
    cg.add(rug, jar, jarRim, crate, barrel, hoop);

    for (let ni = 0; ni < Math.min(3, camp.npcCount); ni++) {
      const npc = buildDetailedCharacterMesh({
        skinHex: ni % 2 === 0 ? '#b78359' : '#94623e',
        robeHex: cul.robeHex,
        accentHex: cul.accentHex,
        hairHex: ni === 0 ? '#9ca3af' : '#1f1610',
        headwear: ni === 0 ? 'turban' : ni === 1 ? 'hood' : 'none',
        beardStyle: ni === 0 ? 'full' : 'none',
        detailLevel: ni === 0 ? 'high' : 'low',
        mats,
      });
      const na = (ni / 3) * Math.PI * 2 + 0.8;
      const nlx = Math.cos(na) * 3.1;
      const nlz = Math.sin(na) * 3.1;
      const nwp = campToWorld(nlx, nlz);
      const ny = getTerrainHeight(nwp.wx, nwp.wz) - gy;
      npc.position.set(nlx, ny, nlz);
      npc.rotation.y = -na + Math.PI * 0.5;
      const nShadow = new THREE.Mesh(shadowQuadGeo, shadowDecalMat);
      nShadow.scale.set(1.3, 1, 1.3);
      nShadow.position.set(nlx, ny + 0.03, nlz);
      cg.add(nShadow, npc);
      animatedNpcs.push({ mesh: npc, baseY: ny, phase: ni * 1.9 + campX * 0.1 });
    }

    for (let ai = 0; ai < Math.min(2, camp.animalCount); ai++) {
      const goat = new THREE.Group();
      const gm = ai % 2 === 0 ? goatWhiteMat : goatBrownMat;
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.52, 4, 8), gm);
      body.rotation.x = Math.PI * 0.5;
      body.position.y = 0.56;
      const headPivot = new THREE.Group();
      headPivot.position.set(0, 0.68, 0.36);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 7, 6), gm);
      head.position.set(0, 0.04, 0.1);
      const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, 0.18), gm);
      muzzle.position.set(0, 0.01, 0.23);
      for (const sx of [-1, 1]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.22, 5), goatHornMat);
        horn.position.set(sx * 0.08, 0.18, 0.02);
        horn.rotation.x = -0.45;
        horn.rotation.z = sx * 0.18;
        const ear = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.045, 0.06), gm);
        ear.position.set(sx * 0.16, 0.08, 0.04);
        ear.rotation.z = -sx * 0.45;
        headPivot.add(horn, ear);
      }
      headPivot.add(head, muzzle);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.18, 5), gm);
      tail.position.set(0, 0.62, -0.46);
      tail.rotation.x = -0.7;
      for (const [lx, lz] of [[-0.16, 0.22], [0.16, 0.22], [-0.16, -0.22], [0.16, -0.22]]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.038, 0.46, 5), gm);
        leg.position.set(lx, 0.23, lz);
        goat.add(leg);
      }
      goat.add(body, headPivot, tail);
      const glx = -4.5 + ai * 2.2;
      const glz = 5.2 + ai * 0.9;
      const gwp = campToWorld(glx, glz);
      const gBaseY = getTerrainHeight(gwp.wx, gwp.wz) - gy;
      goat.position.set(glx, gBaseY, glz);
      goat.rotation.y = ai * 1.4;
      const gShadow = new THREE.Mesh(shadowQuadGeo, shadowDecalMat);
      gShadow.scale.set(1.25, 1, 0.9);
      gShadow.position.set(glx, gBaseY + 0.03, glz);
      cg.add(gShadow, goat);
      animatedGoats.push({ head: headPivot, phase: ai * 2.3 + campZ * 0.07 });
    }

    group.add(cg);
  }

  const update = (dt: number, timeSec: number, stormIntensity: number, _px: number, _pz: number) => {
    mountainWater.map.offset.x += dt * 0.018;
    mountainWater.map.offset.y += dt * 0.011;
    mountainWater.bump.offset.x -= dt * 0.025;
    mountainWater.bump.offset.y += dt * 0.016;
    for (const wf of waterfallSheets) {
      const ph = (wf.userData.phase as number) || 0;
      wf.scale.x = 0.94 + Math.sin(timeSec * 6.5 + ph) * 0.08;
      wf.position.y = (wf.userData.baseY as number) + Math.sin(timeSec * 5.2 + ph) * 0.14;
    }
    const driftSpd = 0.22 + stormIntensity * 0.55;
    for (const puff of cloudPuffs) {
      const bx = (puff.userData.baseX as number) || 0;
      const ph = (puff.userData.phase as number) || 0;
      puff.position.x = bx + Math.sin(timeSec * driftSpd * 0.15 + ph) * 26;
    }
    const windAmp = 0.014 + stormIntensity * 0.048;
    for (let i = 0; i < swayingTrees.length; i++) {
      swayingTrees[i].rotation.z = Math.sin(timeSec * 1.4 + i * 0.9) * windAmp;
    }
    for (let i = 0; i < animatedNpcs.length; i++) {
      const n = animatedNpcs[i];
      n.mesh.scale.y = 1 + Math.sin(timeSec * 1.8 + n.phase) * 0.015;
    }
    for (let i = 0; i < animatedGoats.length; i++) {
      const g = animatedGoats[i];
      g.head.rotation.x = 0.18 + Math.sin(timeSec * 1.25 + g.phase) * 0.24;
    }
  };

  const dispose = () => {
    for (const d of disposables) d.dispose();
  };

  return { group, extraColliders, update, dispose };
}
