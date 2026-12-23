import * as THREE from 'three';
import { mulberry32 } from '../shared/worldData';

export interface DeadBushVariant {
  id: number;
  name: string;
  geometry: THREE.BufferGeometry;
  material: THREE.MeshStandardMaterial;
  swayFactor: number;
  colliderRadius: number;
}

/** Merge plain BufferGeometries sharing position/normal/uv cleanly */
function mergeGeos(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  let totalIdx = 0;
  for (const g of list) {
    const ng = g.index ? g.toNonIndexed() : g;
    totalVerts += ng.attributes.position.count;
    totalIdx += ng.attributes.position.count;
  }
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  let vOff = 0;
  for (const raw of list) {
    const g = raw.index ? raw.toNonIndexed() : raw;
    if (!g.attributes.normal) g.computeVertexNormals();
    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    const uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const pi = (vOff + i) * 3;
      const ui = (vOff + i) * 2;
      positions[pi] = pos.getX(i);
      positions[pi + 1] = pos.getY(i);
      positions[pi + 2] = pos.getZ(i);
      normals[pi] = norm.getX(i);
      normals[pi + 1] = norm.getY(i);
      normals[pi + 2] = norm.getZ(i);
      if (uv) {
        uvs[ui] = uv.getX(i);
        uvs[ui + 1] = uv.getY(i);
      }
    }
    vOff += pos.count;
    if (g !== raw) g.dispose();
    raw.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  out.computeBoundingSphere();
  void totalIdx;
  return out;
}

/** Add a curved multi-segment tapered twig or branch with optional side sub-twigs */
function pushTwistedBranch(
  parts: THREE.BufferGeometry[],
  start: THREE.Vector3,
  dir: THREE.Vector3,
  length: number,
  rBase: number,
  rTip: number,
  rng: () => number,
  twist = 0.25,
  depth = 0,
): void {
  const segs = depth === 0 ? 3 : 2;
  const segLen = length / segs;
  const cur = start.clone();
  const d = dir.clone().normalize();
  for (let s = 0; s < segs; s++) {
    const t0 = s / segs;
    const t1 = (s + 1) / segs;
    const r0 = rBase + (rTip - rBase) * t0;
    const r1 = rBase + (rTip - rBase) * t1;
    const seg = new THREE.CylinderGeometry(r1, r0, segLen * 1.06, depth === 0 ? 5 : 4, 1);
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
    const mat = new THREE.Matrix4().compose(
      cur.clone().addScaledVector(d, segLen * 0.5),
      quat,
      new THREE.Vector3(1, 1, 1),
    );
    seg.applyMatrix4(mat);
    parts.push(seg);

    cur.addScaledVector(d, segLen);
    if (depth < 1 && s >= 0 && rng() < 0.72) {
      const subDir = d.clone().add(new THREE.Vector3((rng() - 0.5) * 1.35, 0.25 + rng() * 0.45, (rng() - 0.5) * 1.35));
      pushTwistedBranch(parts, cur.clone(), subDir, length * (0.42 + rng() * 0.28), r1 * 0.85, Math.max(0.006, rTip * 0.5), rng, twist * 1.1, depth + 1);
    }
    d.x += (rng() - 0.5) * twist;
    d.z += (rng() - 0.5) * twist;
    d.y += (rng() - 0.35) * twist * 0.4;
    d.normalize();
  }
}

const BUSH_NAMES: string[] = [
  'Dry Thorn Bush I', 'Dry Thorn Bush II', 'Dry Thorn Bush III',
  'Dead Acacia Shrub I', 'Dead Acacia Shrub II', 'Broken Leafless Bough',
  'Twisted Desert Scrub I', 'Twisted Desert Scrub II', 'Exposed Dead Roots I',
  'Exposed Dead Roots II', 'Fallen Sunlit Branch I', 'Fallen Sunlit Branch II',
  'Dead Grass Clump I', 'Dead Grass Clump II', 'Dead Grass Clump III',
  'Dried Thorn Plant I', 'Dried Thorn Plant II', 'Weathered Sage Skeleton',
  'Weathered Creosote Bush', 'Dead Palm Frond Mound', 'Dried Oasis Reed Clump',
  'Bleached Tree Stump I', 'Bleached Tree Stump II', 'Partially Buried Shrub I',
  'Partially Buried Shrub II', 'Broken Desert Root Knot', 'Shattered Acacia Fork',
  'Windswept Dry Brambles', 'Scorched Desert Scrub', 'Salt-Crust Dead Bush',
];

const BARK_PALETTE = [
  '#7c6648', '#6b5c47', '#8f7d60', '#5e503d', '#9b8b6d',
  '#746a5c', '#826d52', '#a3916e', '#63533f', '#8a7a5c',
];

/**
 * Generates **30 genuinely distinct procedural dead-bush & dry desert vegetation geometries**
 * with cracked-bark PBR materials, tapered twisted branches, varied height/width/burial/damage.
 */
export function createDeadVegetationLibrary(barkBump: THREE.Texture): DeadBushVariant[] {
  const variants: DeadBushVariant[] = [];

  for (let i = 0; i < 30; i++) {
    const rng = mulberry32(9200 + i * 317);
    const parts: THREE.BufferGeometry[] = [];
    const burial = i === 23 || i === 24 ? -0.18 : -0.03;
    let sway = 0.04;
    let colRadius = 0;

    if (i >= 10 && i <= 11) {
      // Fallen branches resting flush along the sand
      const mainDir = new THREE.Vector3(1, 0.06, (rng() - 0.5) * 0.45);
      pushTwistedBranch(parts, new THREE.Vector3(-0.9, 0.07, 0), mainDir, 1.85 + rng() * 0.6, 0.095, 0.025, rng, 0.35, 0);
      sway = 0.0;
    } else if (i >= 12 && i <= 14 || i === 20) {
      // Dead grass clumps / dried reed clusters (dense radiating thin blades)
      const count = 14 + Math.floor(rng() * 10);
      for (let k = 0; k < count; k++) {
        const ang = (k / count) * Math.PI * 2 + (rng() - 0.5) * 0.4;
        const spread = 0.25 + rng() * 0.65;
        const h = (i === 20 ? 1.1 : 0.48) + rng() * 0.55;
        const dir = new THREE.Vector3(Math.cos(ang) * spread, 1.0, Math.sin(ang) * spread);
        pushTwistedBranch(parts, new THREE.Vector3(Math.cos(ang) * 0.06, -0.02, Math.sin(ang) * 0.06), dir, h, 0.024, 0.005, rng, 0.42, 1);
      }
      sway = 0.12;
    } else if (i === 21 || i === 22) {
      // Bleached tree stumps with jagged flared roots
      const stumpH = 0.65 + rng() * 0.55;
      const stump = new THREE.CylinderGeometry(0.22 + rng() * 0.08, 0.36 + rng() * 0.08, stumpH, 7);
      stump.translate(0, stumpH * 0.45, 0);
      parts.push(stump);
      for (let r = 0; r < 5; r++) {
        const a = (r / 5) * Math.PI * 2 + rng() * 0.5;
        const root = new THREE.CylinderGeometry(0.05, 0.1, 0.55 + rng() * 0.25, 5);
        root.rotateZ(Math.PI * 0.38);
        root.rotateY(a);
        root.translate(Math.cos(a) * 0.32, 0.14, Math.sin(a) * 0.32);
        parts.push(root);
      }
      sway = 0.0;
      colRadius = 0.45;
    } else if (i === 19) {
      // Dead fallen palm frond mound
      for (let f = 0; f < 6; f++) {
        const a = (f / 6) * Math.PI * 2 + rng() * 0.25;
        const rib = new THREE.Vector3(Math.cos(a), 0.28 + rng() * 0.15, Math.sin(a));
        pushTwistedBranch(parts, new THREE.Vector3(0, 0.04, 0), rib, 1.35 + rng() * 0.4, 0.045, 0.012, rng, 0.28, 0);
      }
      sway = 0.06;
    } else if (i === 8 || i === 9 || i === 25) {
      // Exposed dead root knots arcing out of the sand
      const count = 5 + Math.floor(rng() * 3);
      for (let r = 0; r < count; r++) {
        const a = (r / count) * Math.PI * 2 + rng() * 0.4;
        const dir = new THREE.Vector3(Math.cos(a), 0.35 + rng() * 0.5, Math.sin(a));
        pushTwistedBranch(parts, new THREE.Vector3(0, -0.05, 0), dir, 0.85 + rng() * 0.65, 0.075, 0.016, rng, 0.6, 0);
      }
      sway = 0.01;
      colRadius = 0.38;
    } else {
      // Full 3D multi-branch dead thorn bushes, acacia skeletons, weathered sage, brambles
      const stemCount = 5 + (i % 5);
      const tall = i % 3 === 0 ? 1.15 + rng() * 0.65 : 0.65 + rng() * 0.55;
      const spreadBase = 0.45 + rng() * 0.72;
      for (let s = 0; s < stemCount; s++) {
        const a = (s / stemCount) * Math.PI * 2 + (rng() - 0.5) * 0.55;
        const sp = spreadBase * (0.65 + rng() * 0.55);
        const dir = new THREE.Vector3(Math.cos(a) * sp, 0.65 + rng() * 0.65, Math.sin(a) * sp);
        pushTwistedBranch(
          parts,
          new THREE.Vector3((rng() - 0.5) * 0.14, burial, (rng() - 0.5) * 0.14),
          dir,
          tall * (0.7 + rng() * 0.48),
          0.045 + rng() * 0.025,
          0.01,
          rng,
          0.38 + rng() * 0.32,
          0,
        );
      }
      sway = 0.045 + (i % 4) * 0.015;
      colRadius = tall > 1.25 ? 0.55 : 0;
    }

    // Subtle sand-accumulation mound around root base on most bushes
    if (i % 2 === 0 && i !== 10 && i !== 11) {
      const mound = new THREE.ConeGeometry(0.42 + rng() * 0.25, 0.13, 7);
      mound.translate(0, 0.04, 0);
      parts.push(mound);
    }

    const baseColor = new THREE.Color(BARK_PALETTE[i % BARK_PALETTE.length]);
    baseColor.offsetHSL((rng() - 0.5) * 0.03, (rng() - 0.5) * 0.08, (rng() - 0.5) * 0.07);

    const material = new THREE.MeshStandardMaterial({
      color: baseColor,
      bumpMap: barkBump,
      bumpScale: 0.12,
      roughness: 0.94,
      metalness: 0.0,
    });

    variants.push({
      id: i,
      name: BUSH_NAMES[i] ?? `Dead Desert Bush ${i + 1}`,
      geometry: mergeGeos(parts),
      material,
      swayFactor: sway,
      colliderRadius: colRadius,
    });
  }

  return variants;
}
