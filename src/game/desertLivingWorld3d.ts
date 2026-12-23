import * as THREE from 'three';
import {
  getBiomeProfileAt,
  isSafeNaturalScatterSpot,
  LIVING_TRAILS,
  sampleTrail,
  TRAVELLER_DEFS,
  type LivingTrailDef,
  type TravellerDef,
} from '../shared/desertLivingWorld';
import { isInsidePathClearance } from '../shared/pathClearance';
import { getTerrainHeight, mulberry32 } from '../shared/worldData';
import type { StableCamelDef } from '../shared/oasisAndStable';
import { buildDetailedCamelMesh } from './camelStable3d';
import { buildDetailedCharacterMesh } from './models';
import type { PbrMaterialSet } from './textures';

export interface DesertLivingWorldHandle {
  group: THREE.Group;
  update: (dt: number, timeSec: number, stormIntensity: number, px: number, pz: number) => void;
  dispose: () => void;
}

type QualityTier = 'low' | 'medium' | 'high' | 'ultra' | 'cinematic';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

/** Generate paired PBR compacted desert trail texture with subtle camel/foot tracks & sandy shoulders */
function createTrailSandTextures(size = 256): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [ca, a] = makeCanvas(size, size);
  const [cb, b] = makeCanvas(size, size);

  // Softly fading sandy trail shoulders -> compacted warm earth center
  const grad = a.createLinearGradient(0, 0, size, 0);
  grad.addColorStop(0.0, 'rgba(205, 168, 110, 0.0)');
  grad.addColorStop(0.14, 'rgba(186, 148, 96, 0.72)');
  grad.addColorStop(0.32, 'rgba(164, 126, 78, 0.92)');
  grad.addColorStop(0.5, 'rgba(176, 138, 88, 0.88)');
  grad.addColorStop(0.68, 'rgba(164, 126, 78, 0.92)');
  grad.addColorStop(0.86, 'rgba(186, 148, 96, 0.72)');
  grad.addColorStop(1.0, 'rgba(205, 168, 110, 0.0)');
  a.fillStyle = grad;
  a.fillRect(0, 0, size, size);

  b.fillStyle = 'rgb(140,140,140)';
  b.fillRect(0, 0, size, size);

  // Subtle wagon/caravan ruts along left & right wheel lines
  for (const rx of [size * 0.34, size * 0.66]) {
    a.fillStyle = 'rgba(118, 88, 52, 0.28)';
    a.fillRect(rx - 8, 0, 16, size);
    b.fillStyle = 'rgb(96,96,96)';
    b.fillRect(rx - 7, 0, 14, size);
  }

  // Scattered pebbles & grain
  const rng = mulberry32(190221);
  for (let i = 0; i < 420; i++) {
    const px = size * (0.1 + rng() * 0.8);
    const py = rng() * size;
    const r = 1 + rng() * 2.5;
    a.fillStyle = rng() > 0.5 ? 'rgba(122,92,56,0.34)' : 'rgba(222,190,136,0.3)';
    a.beginPath();
    a.arc(px, py, r, 0, Math.PI * 2);
    a.fill();
    b.fillStyle = rng() > 0.5 ? 'rgb(190,190,190)' : 'rgb(105,105,105)';
    b.beginPath();
    b.arc(px, py, r, 0, Math.PI * 2);
    b.fill();
  }

  // Paired camel hoof & traveler footprints
  for (let i = 0; i < 18; i++) {
    const fy = (i / 18) * size;
    const fx = size * (i % 2 === 0 ? 0.44 : 0.56) + (rng() - 0.5) * 10;
    a.fillStyle = 'rgba(104, 76, 44, 0.35)';
    a.beginPath();
    a.ellipse(fx, fy, 4.5, 6.5, (rng() - 0.5) * 0.25, 0, Math.PI * 2);
    a.fill();
    b.fillStyle = 'rgb(70,70,70)';
    b.beginPath();
    b.ellipse(fx, fy, 4.5, 6.5, 0, 0, Math.PI * 2);
    b.fill();
  }

  const map = new THREE.CanvasTexture(ca);
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;

  const bump = new THREE.CanvasTexture(cb);
  bump.wrapS = THREE.ClampToEdgeWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.needsUpdate = true;

  return { map, bump };
}

/** Generate layered geological sandstone/basalt strata texture */
function createStrataRockTexture(size = 256): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [ca, a] = makeCanvas(size, size);
  const [cb, b] = makeCanvas(size, size);
  const rng = mulberry32(441092);

  for (let y = 0; y < size; y++) {
    const strata = Math.sin(y * 0.12) * 14 + Math.sin(y * 0.38) * 8 + (rng() - 0.5) * 8;
    const cr = Math.max(60, Math.min(220, Math.round(162 + strata)));
    const cg = Math.max(50, Math.min(200, Math.round(134 + strata * 0.85)));
    const cbv = Math.max(40, Math.min(180, Math.round(104 + strata * 0.72)));
    a.fillStyle = `rgb(${cr},${cg},${cbv})`;
    a.fillRect(0, y, size, 1);
    const bv = Math.max(30, Math.min(230, Math.round(128 + strata * 2.5)));
    b.fillStyle = `rgb(${bv},${bv},${bv})`;
    b.fillRect(0, y, size, 1);
  }
  // Micro-cracks, sedimentary joints & desert mineral specks
  for (let i = 0; i < 95; i++) {
    a.strokeStyle = i % 3 === 0 ? 'rgba(55,38,24,0.38)' : 'rgba(224,200,164,0.24)';
    a.lineWidth = 0.8 + rng() * 1.4;
    const sx = rng() * size;
    const sy = rng() * size;
    const dx = (rng() - 0.5) * 48;
    const dy = (rng() - 0.5) * 14;
    a.beginPath();
    a.moveTo(sx, sy);
    a.lineTo(sx + dx, sy + dy);
    a.stroke();
    b.strokeStyle = i % 3 === 0 ? 'rgb(42,42,42)' : 'rgb(188,188,188)';
    b.lineWidth = 1;
    b.beginPath();
    b.moveTo(sx, sy);
    b.lineTo(sx + dx, sy + dy);
    b.stroke();
  }
  for (let i = 0; i < 180; i++) {
    a.fillStyle = i % 2 === 0 ? 'rgba(72,52,36,0.22)' : 'rgba(235,212,174,0.18)';
    a.fillRect(rng() * size, rng() * size, 2, 2);
  }

  const map = new THREE.CanvasTexture(ca);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  const bump = new THREE.CanvasTexture(cb);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  return { map, bump };
}

/** Generate organic mottled leaf canopy texture so foliage never looks smooth/plastic */
function createFoliageTexture(size = 128): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(size, size);
  const rng = mulberry32(883112);
  ctx.fillStyle = '#3b5c27';
  ctx.fillRect(0, 0, size, size);
  const colors = ['#28421b', '#3a5d25', '#4f762f', '#668c39', '#7d9b44', '#929e4c'];
  for (let i = 0; i < 360; i++) {
    ctx.fillStyle = colors[Math.floor(rng() * colors.length)];
    ctx.beginPath();
    ctx.ellipse(
      rng() * size,
      rng() * size,
      3 + rng() * 6.5,
      1.5 + rng() * 3.5,
      rng() * Math.PI,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  // Subtle sunlit upper leaf flecks
  for (let i = 0; i < 140; i++) {
    ctx.fillStyle = 'rgba(182,208,108,0.28)';
    ctx.beginPath();
    ctx.arc(rng() * size, rng() * size, 1.2 + rng() * 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Build a smooth terrain-conforming ribbon mesh along any curved trail */
function buildTrailRibbon(
  trail: LivingTrailDef,
  mat: THREE.Material,
  segments = 64,
): THREE.Mesh {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const halfW = trail.width * 0.5;
  let totalLen = 0;
  let prevX = 0;
  let prevZ = 0;

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const { x, z, yaw } = sampleTrail(trail, t);
    if (i > 0) totalLen += Math.hypot(x - prevX, z - prevZ);
    prevX = x;
    prevZ = z;
    // Perpendicular vector
    const nx = Math.cos(yaw);
    const nz = -Math.sin(yaw);
    const lx = x - nx * halfW;
    const lz = z - nz * halfW;
    const rx = x + nx * halfW;
    const rz = z + nz * halfW;
    const ly = getTerrainHeight(lx, lz) + 0.065;
    const ry = getTerrainHeight(rx, rz) + 0.065;

    positions.push(lx, ly, lz, rx, ry, rz);
    const v = totalLen * 0.14;
    uvs.push(0, v, 1, v);

    if (i < segments) {
      const a = i * 2;
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = `living_trail_${trail.id}`;
  return mesh;
}

/** Displace a sphere/dodecahedron into an authentic angular desert boulder */
function makeRockGeo(radius: number, seed: number, flattenY: number, detail = 1): THREE.BufferGeometry {
  const geo = new THREE.DodecahedronGeometry(radius, detail);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    // Purely position-based periodic noise so duplicate UV/face vertices stay 100% welded & watertight
    const n =
      0.80 +
      Math.sin(vx * 3.1 + seed) * 0.14 +
      Math.cos(vz * 2.7 - seed * 0.5) * 0.12 +
      Math.sin(vy * 3.9 + vx * 1.8) * 0.06;
    pos.setXYZ(i, vx * n, vy * n * flattenY, vz * n);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Merge plain BufferGeometries cleanly */
function mergeSimpleGeos(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let total = 0;
  for (const g of list) {
    total += (g.index ? g.toNonIndexed() : g).attributes.position.count;
  }
  const positions = new Float32Array(total * 3);
  const normals = new Float32Array(total * 3);
  const uvs = new Float32Array(total * 2);
  let off = 0;
  for (const raw of list) {
    const g = raw.index ? raw.toNonIndexed() : raw;
    if (!g.attributes.normal) g.computeVertexNormals();
    const p = g.attributes.position;
    const n = g.attributes.normal;
    const u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const pi = (off + i) * 3;
      const ui = (off + i) * 2;
      positions[pi] = p.getX(i);
      positions[pi + 1] = p.getY(i);
      positions[pi + 2] = p.getZ(i);
      normals[pi] = n.getX(i);
      normals[pi + 1] = n.getY(i);
      normals[pi + 2] = n.getZ(i);
      if (u) {
        uvs[ui] = u.getX(i);
        uvs[ui + 1] = u.getY(i);
      }
    }
    off += p.count;
    if (g !== raw) g.dispose();
    raw.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  out.computeBoundingSphere();
  return out;
}

function makeAcaciaTrunkGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const main = new THREE.CylinderGeometry(0.18, 0.34, 3.6, 7);
  main.rotateZ(0.08);
  main.translate(-0.14, 1.72, 0);
  parts.push(main);
  const b1 = new THREE.CylinderGeometry(0.09, 0.16, 2.2, 6);
  b1.rotateZ(-0.55);
  b1.translate(0.75, 3.7, 0.1);
  parts.push(b1);
  const b2 = new THREE.CylinderGeometry(0.08, 0.15, 2.0, 6);
  b2.rotateZ(0.5);
  b2.rotateY(0.7);
  b2.translate(-0.78, 3.6, -0.3);
  parts.push(b2);
  const b3 = new THREE.CylinderGeometry(0.07, 0.13, 1.8, 5);
  b3.rotateX(0.45);
  b3.translate(0.1, 3.65, 0.68);
  parts.push(b3);
  return mergeSimpleGeos(parts);
}

function makeAcaciaCanopyGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const tufts: Array<[number, number, number, number, number, number]> = [
    [0.05, 4.45, 0.0, 2.35, 0.52, 2.05],
    [1.45, 4.28, 0.42, 1.55, 0.42, 1.42],
    [-1.35, 4.22, -0.38, 1.48, 0.4, 1.38],
    [0.25, 4.38, 1.18, 1.32, 0.36, 1.18],
    [-0.35, 4.35, -1.05, 1.24, 0.34, 1.16],
    [0.65, 4.68, -0.18, 1.18, 0.38, 1.08],
    [-0.68, 4.62, 0.32, 1.1, 0.34, 1.02],
  ];
  for (let t = 0; t < tufts.length; t++) {
    const [tx, ty, tz, sx, sy, sz] = tufts[t];
    const g = new THREE.IcosahedronGeometry(1, 1);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const lum = 0.84 + Math.sin(vx * 3.7 + t * 2.1) * 0.12 + Math.cos(vz * 4.1 - t * 1.3) * 0.11;
      pos.setXYZ(i, vx * sx * lum, vy * sy * lum, vz * sz * lum);
    }
    g.computeVertexNormals();
    g.translate(tx, ty, tz);
    parts.push(g);
  }
  return mergeSimpleGeos(parts);
}

function makeDeadTreeGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const t = new THREE.CylinderGeometry(0.12, 0.28, 3.2, 6);
  t.rotateZ(-0.14);
  t.translate(0.18, 1.5, 0);
  parts.push(t);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    const b = new THREE.CylinderGeometry(0.03, 0.1, 1.85 + (i % 2) * 0.5, 5);
    b.rotateZ(0.65);
    b.rotateY(a);
    b.translate(Math.cos(a) * 0.65 + 0.2, 2.75 + (i % 2) * 0.25, Math.sin(a) * 0.65);
    parts.push(b);
  }
  return mergeSimpleGeos(parts);
}

function makeGrassClusterGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const blades = 7;
  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * Math.PI * 2 + (i % 2) * 0.25;
    const h = 0.46 + (i % 3) * 0.17;
    const bend = 0.18 + (i % 2) * 0.14;
    const blade = new THREE.PlaneGeometry(0.085, h, 1, 3);
    const pos = blade.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < pos.count; k++) {
      const yNorm = (pos.getY(k) + h * 0.5) / h; // 0 bottom .. 1 tip
      const taper = 1 - yNorm * 0.88;
      pos.setX(k, pos.getX(k) * taper);
      pos.setY(k, yNorm * h);
      pos.setZ(k, yNorm * yNorm * bend);
    }
    blade.computeVertexNormals();
    blade.rotateY(a);
    blade.translate(Math.cos(a) * 0.08, 0, Math.sin(a) * 0.08);
    parts.push(blade);
  }
  return mergeSimpleGeos(parts);
}

function makeBushGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const m1 = new THREE.DodecahedronGeometry(0.55, 0);
  m1.scale(1.15, 0.72, 1.05);
  m1.translate(0, 0.34, 0);
  parts.push(m1);
  const m2 = new THREE.DodecahedronGeometry(0.38, 0);
  m2.scale(1.1, 0.75, 1.0);
  m2.translate(0.38, 0.26, 0.24);
  parts.push(m2);
  const m3 = new THREE.DodecahedronGeometry(0.34, 0);
  m3.translate(-0.34, 0.22, -0.18);
  parts.push(m3);
  return mergeSimpleGeos(parts);
}

function makeCactusGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const body = new THREE.CylinderGeometry(0.22, 0.26, 2.4, 7);
  body.translate(0, 1.2, 0);
  parts.push(body);
  const top = new THREE.SphereGeometry(0.22, 7, 5);
  top.translate(0, 2.4, 0);
  parts.push(top);
  const arm1 = new THREE.CylinderGeometry(0.14, 0.16, 0.85, 6);
  arm1.rotateZ(Math.PI * 0.5);
  arm1.translate(0.45, 1.35, 0);
  parts.push(arm1);
  const arm1u = new THREE.CylinderGeometry(0.13, 0.14, 0.85, 6);
  arm1u.translate(0.84, 1.75, 0);
  parts.push(arm1u);
  const arm2 = new THREE.CylinderGeometry(0.12, 0.15, 0.65, 6);
  arm2.rotateZ(-Math.PI * 0.5);
  arm2.translate(-0.38, 1.05, 0);
  parts.push(arm2);
  const arm2u = new THREE.CylinderGeometry(0.12, 0.13, 0.72, 6);
  arm2u.translate(-0.68, 1.38, 0);
  parts.push(arm2u);
  return mergeSimpleGeos(parts);
}

/** Build soaring eagle/falcon silhouette with articulated flapping wings */
function buildSoaringEagle(darkMat: THREE.Material, tipMat: THREE.Material): {
  root: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
} {
  const root = new THREE.Group();
  const body = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.88, 6), darkMat);
  body.rotation.x = Math.PI * 0.5;
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.36), tipMat);
  tail.position.z = -0.5;
  const wingGeo = new THREE.BoxGeometry(1.15, 0.05, 0.38);
  const leftWing = new THREE.Mesh(wingGeo, darkMat);
  leftWing.position.set(-0.62, 0.04, 0.05);
  const rightWing = new THREE.Mesh(wingGeo, darkMat);
  rightWing.position.set(0.62, 0.04, 0.05);
  root.add(body, tail, leftWing, rightWing);
  return { root, leftWing, rightWing };
}

/**
 * Builds the living desert world layer:
 * - Interconnected curved compacted trails with wheel ruts, footprints, and edge stones
 * - Biome-driven instanced vegetation (living & dead acacias, shrubs, flowering bushes, cacti, grass tufts)
 * - Biome-driven instanced rock formations (stratified sandstone, jagged dark basalt, river cobbles)
 * - Living travelling NPCs, camel caravans, merchants, researchers, and patrols following real trails
 * - Overhead soaring eagles/falcons & drifting trail dust puffs
 */
export function buildDesertLivingWorld(
  mats: PbrMaterialSet,
  quality: QualityTier,
): DesertLivingWorldHandle {
  const group = new THREE.Group();
  group.name = 'desert_living_world';
  const disposables: Array<{ dispose: () => void }> = [];
  const rng = mulberry32(20261222);

  const qScale =
    quality === 'low' ? 0.38
      : quality === 'medium' ? 0.62
        : quality === 'high' ? 0.88
          : quality === 'ultra' ? 1.05
            : 1.25;

  const trailTex = createTrailSandTextures(quality === 'low' ? 128 : 256);
  const rockTex = createStrataRockTexture(quality === 'low' ? 128 : 256);
  const foliageTex = createFoliageTexture(quality === 'low' ? 64 : 128);
  disposables.push(trailTex.map, trailTex.bump, rockTex.map, rockTex.bump, foliageTex);

  const trailMat = new THREE.MeshStandardMaterial({
    map: trailTex.map,
    bumpMap: trailTex.bump,
    bumpScale: 0.14,
    roughness: 0.96,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const barkMat = new THREE.MeshStandardMaterial({
    color: '#6d5034',
    bumpMap: mats.barkBump,
    bumpScale: 0.14,
    roughness: 0.94,
  });
  const deadBarkMat = new THREE.MeshStandardMaterial({
    color: '#887458',
    bumpMap: mats.barkBump,
    bumpScale: 0.16,
    roughness: 0.96,
  });
  const acaciaLeafMat = new THREE.MeshStandardMaterial({
    map: foliageTex,
    bumpMap: foliageTex,
    bumpScale: 0.05,
    color: '#6e9447',
    roughness: 0.86,
  });
  const bushMat = new THREE.MeshStandardMaterial({
    map: foliageTex,
    bumpMap: foliageTex,
    bumpScale: 0.05,
    color: '#828e4f',
    roughness: 0.9,
  });
  const grassMat = new THREE.MeshStandardMaterial({
    map: foliageTex,
    color: '#d4bd74',
    roughness: 0.88,
    side: THREE.DoubleSide,
  });
  const cactusMat = new THREE.MeshStandardMaterial({
    color: '#4c7344',
    bumpMap: mats.barkBump,
    bumpScale: 0.06,
    roughness: 0.86,
  });
  const sandstoneRockMat = new THREE.MeshStandardMaterial({
    map: rockTex.map,
    bumpMap: rockTex.bump,
    bumpScale: 0.24,
    color: '#c9a77e',
    roughness: 0.92,
  });
  const darkRockMat = new THREE.MeshStandardMaterial({
    map: rockTex.map,
    bumpMap: rockTex.bump,
    bumpScale: 0.28,
    color: '#6e645c',
    roughness: 0.9,
  });
  disposables.push(
    trailMat, barkMat, deadBarkMat, acaciaLeafMat, bushMat, grassMat, cactusMat, sandstoneRockMat, darkRockMat,
  );

  // ── 1. Interconnected Curved Trails + Shoulder Stones ──
  const edgeStoneMatrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();

  for (const trail of LIVING_TRAILS) {
    const segs = quality === 'low' ? 36 : 64;
    const ribbon = buildTrailRibbon(trail, trailMat, segs);
    group.add(ribbon);
    disposables.push(ribbon.geometry);

    // Scatter natural low shoulder stones occasionally along trail edges (never blocking the track!)
    const stoneSteps = Math.max(8, Math.round(trail.points.length * 4 * qScale));
    for (let s = 1; s < stoneSteps; s++) {
      if (rng() > 0.62) continue;
      const t = s / stoneSteps;
      const { x, z, yaw } = sampleTrail(trail, t);
      const side = rng() > 0.5 ? 1 : -1;
      const offset = trail.width * 0.5 + 1.15 + rng() * 0.85;
      const sx = x + Math.cos(yaw) * side * offset;
      const sz = z - Math.sin(yaw) * side * offset;
      if (isInsidePathClearance(sx, sz, 0.35, 0.85)) continue;
      const sy = getTerrainHeight(sx, sz);
      dummy.position.set(sx, sy + 0.04, sz);
      dummy.rotation.set(rng() * 0.3, rng() * Math.PI * 2, rng() * 0.3);
      const sc = 0.22 + rng() * 0.42;
      dummy.scale.set(sc * 1.25, sc * 0.62, sc);
      dummy.updateMatrix();
      edgeStoneMatrices.push(dummy.matrix.clone());
    }
  }

  // ── 2. Density-Driven Natural Vegetation & Rock Scatter (Zero Overlap / Zero Road Blocking) ──
  const acaciaMats: THREE.Matrix4[] = [];
  const deadTreeMats: THREE.Matrix4[] = [];
  const bushMats: THREE.Matrix4[] = [];
  const bushColors: THREE.Color[] = [];
  const grassMats: THREE.Matrix4[] = [];
  const grassColors: THREE.Color[] = [];
  const cactusMats: THREE.Matrix4[] = [];
  const sandRockMats: THREE.Matrix4[] = [];
  const darkRockMats: THREE.Matrix4[] = [];
  const flowerMats: THREE.Matrix4[] = [];
  const flowerColors: THREE.Color[] = [];

  const sampleBudget = Math.round(980 * qScale);
  const flowerPalette = [
    new THREE.Color('#f59e0b'),
    new THREE.Color('#fb7185'),
    new THREE.Color('#fde047'),
    new THREE.Color('#c084fc'),
  ];

  // Organic ecological clustering: pick seed centers and scatter varied members around them
  for (let i = 0; i < sampleBudget; i++) {
    const rBand = i < sampleBudget * 0.45 ? 38 + rng() * 145 : 165 + rng() * 230;
    const ang = rng() * Math.PI * 2;
    const x = Math.cos(ang) * rBand;
    const z = Math.sin(ang) * rBand;
    if (!isSafeNaturalScatterSpot(x, z, 0.8)) continue;

    const biome = getBiomeProfileAt(x, z);
    const y = getTerrainHeight(x, z);
    const roll = rng();

    if (roll < biome.treeDensity * 0.28) {
      dummy.position.set(x, y - 0.14, z);
      dummy.rotation.set(0, rng() * Math.PI * 2, (rng() - 0.5) * 0.08);
      const sc = 0.72 + rng() * 0.65;
      dummy.scale.set(sc * (0.9 + rng() * 0.25), sc, sc * (0.9 + rng() * 0.25));
      dummy.updateMatrix();
      acaciaMats.push(dummy.matrix.clone());
      // Companions: grass & small shrubs nestled beneath tree shade
      for (let k = 0; k < 2; k++) {
        const ga = rng() * Math.PI * 2;
        const gd = 1.4 + rng() * 2.2;
        const gx = x + Math.cos(ga) * gd;
        const gz = z + Math.sin(ga) * gd;
        if (!isSafeNaturalScatterSpot(gx, gz, 0.2)) continue;
        dummy.position.set(gx, getTerrainHeight(gx, gz) - 0.04, gz);
        dummy.rotation.set(0, rng() * Math.PI * 2, 0);
        const gs = 0.75 + rng() * 0.85;
        dummy.scale.set(gs, gs, gs);
        dummy.updateMatrix();
        grassMats.push(dummy.matrix.clone());
        grassColors.push(new THREE.Color(rng() > 0.45 ? '#8b9e4b' : '#cbb160'));
      }
    } else if (roll < (biome.treeDensity * 0.28) + (biome.deadTreeDensity * 0.34)) {
      dummy.position.set(x, y - 0.12, z);
      dummy.rotation.set((rng() - 0.5) * 0.12, rng() * Math.PI * 2, (rng() - 0.5) * 0.12);
      const sc = 0.72 + rng() * 0.65;
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      deadTreeMats.push(dummy.matrix.clone());
    } else if (roll < 0.44 && rng() < biome.rockDensity * 0.72) {
      // Natural boulder cluster (1 parent + 1-2 smaller companion stones)
      const clusterSize = 1 + (rng() > 0.45 ? 1 : 0) + (rng() > 0.78 ? 1 : 0);
      const isDark = biome.id === 'mountain_foothills' || biome.id === 'rocky_plateau' ? rng() > 0.4 : rng() > 0.72;
      for (let c = 0; c < clusterSize; c++) {
        const cx = x + (c === 0 ? 0 : (rng() - 0.5) * 4.4);
        const cz = z + (c === 0 ? 0 : (rng() - 0.5) * 4.4);
        if (!isSafeNaturalScatterSpot(cx, cz, 0.6)) continue;
        const cy = getTerrainHeight(cx, cz);
        const sc = c === 0 ? 0.65 + rng() * 1.45 : 0.28 + rng() * 0.62;
        dummy.position.set(cx, cy - sc * 0.18, cz);
        dummy.rotation.set(rng() * 0.4, rng() * Math.PI * 2, rng() * 0.4);
        dummy.scale.set(sc * (0.9 + rng() * 0.55), sc * (0.55 + rng() * 0.55), sc * (0.85 + rng() * 0.5));
        dummy.updateMatrix();
        if (isDark) darkRockMats.push(dummy.matrix.clone());
        else sandRockMats.push(dummy.matrix.clone());
      }
    } else if (roll < 0.72 && rng() < biome.bushDensity * 0.85) {
      dummy.position.set(x, y - 0.06, z);
      dummy.rotation.set(0, rng() * Math.PI * 2, 0);
      const sc = 0.68 + rng() * 0.85;
      dummy.scale.set(sc, sc * (0.78 + rng() * 0.4), sc);
      dummy.updateMatrix();
      bushMats.push(dummy.matrix.clone());
      bushColors.push(
        new THREE.Color(biome.grassDensity > 0.45 ? '#5d7d3e' : rng() > 0.5 ? '#8f8351' : '#7a754c'),
      );
      // Occasional blooming desert flower beside scrub
      if (biome.grassDensity > 0.35 && rng() < 0.36) {
        dummy.position.set(x + (rng() - 0.5) * 1.4, y + 0.18, z + (rng() - 0.5) * 1.4);
        dummy.scale.setScalar(0.85 + rng() * 0.65);
        dummy.updateMatrix();
        flowerMats.push(dummy.matrix.clone());
        flowerColors.push(flowerPalette[Math.floor(rng() * flowerPalette.length)]);
      }
    } else if (roll < 0.78 && (biome.id === 'rocky_desert' || biome.id === 'desert_scrubland' || biome.id === 'sandy_plains')) {
      dummy.position.set(x, y - 0.08, z);
      dummy.rotation.set(0, rng() * Math.PI * 2, 0);
      const sc = 0.75 + rng() * 0.65;
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      cactusMats.push(dummy.matrix.clone());
    } else if (rng() < biome.grassDensity * 0.92) {
      dummy.position.set(x, y - 0.03, z);
      dummy.rotation.set(0, rng() * Math.PI * 2, 0);
      const sc = 0.7 + rng() * 0.95;
      dummy.scale.set(sc, sc * (0.8 + rng() * 0.5), sc);
      dummy.updateMatrix();
      grassMats.push(dummy.matrix.clone());
      grassColors.push(new THREE.Color(biome.grassDensity > 0.5 ? '#6e9444' : '#ceb262'));
    }
  }

  const addInstanced = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    matrices: THREE.Matrix4[],
    colors?: THREE.Color[],
    castShadow = false,
  ): THREE.InstancedMesh | null => {
    if (matrices.length === 0) {
      geo.dispose();
      return null;
    }
    const inst = new THREE.InstancedMesh(geo, mat, matrices.length);
    for (let i = 0; i < matrices.length; i++) {
      inst.setMatrixAt(i, matrices[i]);
      if (colors && colors[i]) inst.setColorAt(i, colors[i]);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.castShadow = castShadow;
    inst.receiveShadow = true;
    group.add(inst);
    disposables.push(geo);
    return inst;
  };

  addInstanced(makeAcaciaTrunkGeo(), barkMat, acaciaMats, undefined, true);
  const acaciaCanopyInst = addInstanced(makeAcaciaCanopyGeo(), acaciaLeafMat, acaciaMats, undefined, true);
  addInstanced(makeDeadTreeGeo(), deadBarkMat, deadTreeMats, undefined, true);
  const bushInst = addInstanced(makeBushGeo(), bushMat, bushMats, bushColors, false);
  const grassInst = addInstanced(makeGrassClusterGeo(), grassMat, grassMats, grassColors, false);
  addInstanced(makeCactusGeo(), cactusMat, cactusMats, undefined, true);
  addInstanced(makeRockGeo(1.0, 17, 0.72, 1), sandstoneRockMat, sandRockMats, undefined, true);
  addInstanced(makeRockGeo(1.0, 53, 0.85, 1), darkRockMat, darkRockMats, undefined, true);
  addInstanced(makeRockGeo(1.0, 89, 0.65, 0), sandstoneRockMat, edgeStoneMatrices, undefined, false);
  const flowerMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  disposables.push(flowerMat);
  addInstanced(new THREE.DodecahedronGeometry(0.18, 0), flowerMat, flowerMats, flowerColors, false);

  // ── 3. Living Trail Travellers, Camel Caravans, Merchants, Researchers & Patrols ──
  interface LiveTraveller {
    def: TravellerDef;
    trail: LivingTrailDef;
    t: number;
    dir: 1 | -1;
    pauseTimer: number;
    leader: THREE.Group;
    camels: Array<{ mesh: THREE.Group; tOffset: number }>;
    phase: number;
  }

  const activeTravellers: LiveTraveller[] = [];
  const trailMap = new Map(LIVING_TRAILS.map((tr) => [tr.id, tr]));
  const travellerCount = quality === 'low' ? 6 : TRAVELLER_DEFS.length;

  for (let i = 0; i < travellerCount; i++) {
    const def = TRAVELLER_DEFS[i];
    const trail = trailMap.get(def.trailId);
    if (!trail) continue;

    const leader = buildDetailedCharacterMesh({
      skinHex: i % 2 === 0 ? '#b78359' : '#956440',
      robeHex: def.robeHex,
      accentHex: def.accentHex,
      hairHex: '#1e1610',
      headwear: def.role === 'guard_patrol' ? 'circlet' : def.role === 'researcher' ? 'hood' : 'turban',
      beardStyle: def.role === 'camel_caravan' || def.role === 'merchant' ? 'full' : 'none',
      detailLevel: quality === 'low' ? 'low' : 'high',
      mats,
    });
    // Expedition backpack / merchant bundle for visual storytelling
    const pack = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.48, 0.24),
      def.role === 'researcher' ? mats.fabricTeal : mats.leather,
    );
    pack.position.set(0, 1.18, -0.24);
    leader.add(pack);
    if (def.role === 'guard_patrol') {
      const spear = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 2.2, 6), mats.wood);
      spear.position.set(0.32, 1.25, 0.14);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.22, 6), mats.metal);
      tip.position.set(0.32, 2.4, 0.14);
      leader.add(spear, tip);
    }

    const camels: Array<{ mesh: THREE.Group; tOffset: number }> = [];
    for (let ci = 0; ci < def.camelCount; ci++) {
      const cDef: StableCamelDef = {
        id: `${def.id}_camel_${ci}`,
        name: `${def.name} Camel`,
        type: 'pack',
        coatHex: ci % 2 === 0 ? '#c79a61' : '#a97b49',
        coatDarkHex: '#7d5630',
        saddleColorHex: def.accentHex,
        scale: 0.96 + (ci % 2) * 0.08,
        bodyStretch: 1.04,
        speedMult: 1.0,
        carryCapacityKg: 60,
        rentPrice: 0,
        buyPrice: 0,
        defaultX: 0,
        defaultZ: 0,
        homeZone: 'paddock',
        description: 'Caravan pack camel.',
      };
      const cm = buildDetailedCamelMesh(cDef, mats, true, true);
      group.add(cm);
      camels.push({ mesh: cm, tOffset: (ci + 1) * 0.026 });
    }

    group.add(leader);
    const startPt = sampleTrail(trail, def.startT);
    leader.position.set(startPt.x, getTerrainHeight(startPt.x, startPt.z), startPt.z);
    leader.rotation.y = startPt.yaw;

    activeTravellers.push({
      def,
      trail,
      t: def.startT,
      dir: def.direction,
      pauseTimer: 0,
      leader,
      camels,
      phase: i * 1.37,
    });
  }

  // ── 4. Overhead Soaring Desert Eagles / Falcons ──
  const birdDarkMat = new THREE.MeshStandardMaterial({ color: '#3b2f24', roughness: 0.85 });
  const birdTipMat = new THREE.MeshStandardMaterial({ color: '#6e5844', roughness: 0.85 });
  disposables.push(birdDarkMat, birdTipMat);

  interface SoaringBird {
    root: THREE.Group;
    leftWing: THREE.Mesh;
    rightWing: THREE.Mesh;
    cx: number;
    cz: number;
    radius: number;
    height: number;
    speed: number;
    phase: number;
  }
  const birds: SoaringBird[] = [];
  const birdCenters: Array<[number, number, number, number]> = [
    [0, -12, 34, 24],
    [-245, -215, 58, 52],
    [270, -245, 72, 68],
    [0, -295, 52, 58],
    [-265, 175, 48, 36],
    [210, 165, 44, 34],
    [365, -40, 42, 48],
    [100, 40, 46, 26],
  ];
  const birdCount = quality === 'low' ? 4 : birdCenters.length;
  for (let i = 0; i < birdCount; i++) {
    const [cx, cz, rad, h] = birdCenters[i];
    const b = buildSoaringEagle(birdDarkMat, birdTipMat);
    b.root.scale.setScalar(1.3 + (i % 3) * 0.28);
    group.add(b.root);
    birds.push({
      ...b,
      cx,
      cz,
      radius: rad,
      height: h,
      speed: 0.22 + (i % 4) * 0.05,
      phase: i * 1.1,
    });
  }

  // ── 5. Blowing Trail Dust Wisps ──
  const dustCount = quality === 'low' ? 40 : 110;
  const dustPositions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    const tr = LIVING_TRAILS[i % LIVING_TRAILS.length];
    const pt = sampleTrail(tr, rng());
    dustPositions[i * 3] = pt.x + (rng() - 0.5) * 4;
    dustPositions[i * 3 + 1] = getTerrainHeight(pt.x, pt.z) + 0.35 + rng() * 1.4;
    dustPositions[i * 3 + 2] = pt.z + (rng() - 0.5) * 4;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = new THREE.PointsMaterial({
    color: '#e6c896',
    size: 0.9,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  group.add(dustPoints);
  disposables.push(dustGeo, dustMat);

  // ── 6. Per-Frame Living World Update ──
  const update = (dt: number, timeSec: number, stormIntensity: number, _px: number, _pz: number) => {
    // Advance travellers & camel caravans along curved interconnected trails
    const isStorm = stormIntensity > 0.72;
    for (const trv of activeTravellers) {
      if (trv.pauseTimer > 0) {
        trv.pauseTimer -= dt;
      } else {
        const pace = (isStorm ? 0.55 : 1.0) * trv.def.speed;
        trv.t += trv.dir * pace * dt;
        const isLoop = trv.trail.id === 'trail_oasis_ring';
        if (isLoop) {
          if (trv.t >= 1) trv.t -= 1;
          if (trv.t < 0) trv.t += 1;
        } else {
          if (trv.t >= 0.96) {
            trv.t = 0.96;
            trv.dir = -1;
            trv.pauseTimer = 3.5 + (trv.phase % 3);
          } else if (trv.t <= 0.04) {
            trv.t = 0.04;
            trv.dir = 1;
            trv.pauseTimer = 3.5 + (trv.phase % 3);
          }
        }
      }

      const pt = sampleTrail(trv.trail, trv.t);
      const bob = trv.pauseTimer > 0 ? 0 : Math.abs(Math.sin(timeSec * 4.8 + trv.phase)) * 0.07;
      trv.leader.position.set(pt.x, getTerrainHeight(pt.x, pt.z) + bob, pt.z);
      trv.leader.rotation.y = trv.dir === 1 ? pt.yaw : pt.yaw + Math.PI;

      // Trailing laden pack camels follow cleanly along the curve
      for (const cm of trv.camels) {
        let ct = trv.t - trv.dir * cm.tOffset;
        ct = Math.max(0.01, Math.min(0.99, ct));
        const cp = sampleTrail(trv.trail, ct);
        const cBob = trv.pauseTimer > 0 ? 0 : Math.abs(Math.sin(timeSec * 3.1 + trv.phase + cm.tOffset * 20)) * 0.06;
        cm.mesh.position.set(cp.x, getTerrainHeight(cp.x, cp.z) + cBob, cp.z);
        cm.mesh.rotation.y = trv.dir === 1 ? cp.yaw : cp.yaw + Math.PI;
      }
    }

    // Soaring eagles circling gracefully with wing beats
    for (const b of birds) {
      const a = timeSec * b.speed + b.phase;
      const bx = b.cx + Math.cos(a) * b.radius;
      const bz = b.cz + Math.sin(a) * b.radius;
      const by = b.height + Math.sin(timeSec * 0.7 + b.phase) * 2.4;
      b.root.position.set(bx, by, bz);
      b.root.rotation.y = -a;
      b.root.rotation.z = 0.16;
      const flap = Math.sin(timeSec * 3.4 + b.phase) * 0.34;
      b.leftWing.rotation.z = flap;
      b.rightWing.rotation.z = -flap;
    }

    // Gentle wind-driven sway bias on vegetation instanced groups
    const sway = Math.sin(timeSec * 1.9) * (0.018 + stormIntensity * 0.045);
    if (grassInst) grassInst.position.x = sway * 0.5;
    if (bushInst) bushInst.position.z = sway * 0.3;
    if (acaciaCanopyInst) acaciaCanopyInst.position.x = sway * 0.9;

    // Drifting sand dust sweeping across trails
    const driftSpeed = 1.6 + stormIntensity * 8.5;
    const pos = dustGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < dustCount; i++) {
      let dx = pos.getX(i) + driftSpeed * dt;
      if (dx > 280) dx -= 560;
      pos.setX(i, dx);
    }
    pos.needsUpdate = true;
    dustMat.opacity = Math.min(0.65, 0.18 + stormIntensity * 0.44);
  };

  const dispose = () => {
    for (const d of disposables) d.dispose();
  };

  return { group, update, dispose };
}
