import { BUILDING_MAP, PROP_MAP } from './catalog';
import { getCamelStableColliders } from './oasisAndStable';
import { isInsidePathClearance } from './pathClearance';
import { isOnRoadOrClearway, TOWN_SQUARE_WELL_POS } from './physicsSystem';
import { localToWorld, OASIS_HOUSES, SHOP_BUILDINGS } from './treasureLoot';
import type { OwnedAnimal, PlacedBuilding, PlacedProp, RemotePlayerSnapshot, WorldBoxCollider } from './types';
import { getTerrainHeight, isRestrictedBuildZone, WATER_LEVEL, WORLD_HALF } from './worldData';

export const PLAYER_RADIUS = 0.42;
export const PLAYER_HEIGHT = 1.78;
export const PLAYER_EYE_HEIGHT = 1.62;
export const STEP_HEIGHT = 0.58;

/** Compute axis-aligned bounding box for any rotated rectangular footprint */
export function buildOrientedAABB(
  id: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  rotY: number,
  kind: WorldBoxCollider['kind'],
  solid: boolean,
  isOpen?: boolean,
  ownerId?: string,
  label?: string,
): WorldBoxCollider {
  const c = Math.abs(Math.cos(rotY));
  const s = Math.abs(Math.sin(rotY));
  const halfX = (w * c + d * s) * 0.5;
  const halfZ = (w * s + d * c) * 0.5;
  return {
    id,
    minX: x - halfX,
    maxX: x + halfX,
    minY: y,
    maxY: y + h,
    minZ: z - halfZ,
    maxZ: z + halfZ,
    kind,
    solid,
    isOpen,
    ownerId,
    label,
  };
}

export function buildingToCollider(b: PlacedBuilding): WorldBoxCollider {
  const def = BUILDING_MAP[b.typeId];
  const w = def?.width ?? 4;
  const h = def?.height ?? 3;
  const d = def?.depth ?? 0.5;
  const isDoor = Boolean(def?.isDoor);
  return buildOrientedAABB(
    b.id,
    b.x,
    b.y,
    b.z,
    w,
    h,
    d,
    b.rotY,
    isDoor ? 'door' : 'building',
    isDoor ? !b.isOpen : Boolean(def?.solid ?? true),
    Boolean(b.isOpen),
    b.ownerId,
    def?.name,
  );
}

export function propToCollider(p: PlacedProp): WorldBoxCollider {
  const def = PROP_MAP[p.typeId];
  const w = def?.width ?? 1;
  const h = def?.height ?? 1;
  const d = def?.depth ?? 1;
  return buildOrientedAABB(
    p.id,
    p.x,
    p.y,
    p.z,
    w,
    h,
    d,
    p.rotY,
    'prop',
    Boolean(def?.solid ?? true),
    undefined,
    p.ownerId,
    def?.name,
  );
}

/**
 * Build tight solid wall collider segments along a local line segment inside a rotated building
 * so players can walk right through open doorways while never clipping through angled mud-brick walls.
 */
function addLocalWallLine(
  cols: WorldBoxCollider[],
  idPrefix: string,
  ox: number,
  oz: number,
  rotY: number,
  gy: number,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  height: number,
  thickness: number,
  label: string,
): void {
  const segLen = Math.hypot(x1 - x0, z1 - z0);
  if (segLen < 0.05) return;
  const subCount = Math.max(1, Math.ceil(segLen / 0.72));
  const boxSize = Math.max(thickness, segLen / subCount * 0.72);
  for (let i = 0; i < subCount; i++) {
    const t = (i + 0.5) / subCount;
    const lx = x0 + (x1 - x0) * t;
    const lz = z0 + (z1 - z0) * t;
    const wp = localToWorld(ox, oz, rotY, lx, lz);
    cols.push(
      buildOrientedAABB(
        `${idPrefix}_${i}`,
        wp.x,
        gy,
        wp.z,
        boxSize,
        height,
        boxSize,
        0,
        'world',
        true,
        undefined,
        undefined,
        label,
      ),
    );
  }
}

/** Deterministic static colliders for Great Oasis City — matches physical mud-brick shops & houses identically */
export function getOasisStaticColliders(): WorldBoxCollider[] {
  const cols: WorldBoxCollider[] = [];
  const wallThick = 0.55;

  // 1. Six enterable physical mud-brick shop buildings with open doorways & solid rear counters
  for (const s of SHOP_BUILDINGS) {
    const gy = getTerrainHeight(s.x, s.z);
    const hw = s.width * 0.5 - 0.2;
    const hd = s.depth * 0.5 - 0.2;
    const halfDoor = s.doorWidth * 0.5;

    // Back wall
    addLocalWallLine(cols, `shop_${s.id}_back`, s.x, s.z, s.rotY, gy, -hw, -hd, hw, -hd, s.height, wallThick, s.name);
    // Left wall
    addLocalWallLine(cols, `shop_${s.id}_left`, s.x, s.z, s.rotY, gy, -hw, -hd, -hw, hd, s.height, wallThick, s.name);
    // Right wall
    addLocalWallLine(cols, `shop_${s.id}_right`, s.x, s.z, s.rotY, gy, hw, -hd, hw, hd, s.height, wallThick, s.name);
    // Front wall left of doorway
    addLocalWallLine(cols, `shop_${s.id}_fl`, s.x, s.z, s.rotY, gy, -hw, hd, -halfDoor, hd, s.height, wallThick, s.name);
    // Front wall right of doorway
    addLocalWallLine(cols, `shop_${s.id}_fr`, s.x, s.z, s.rotY, gy, halfDoor, hd, hw, hd, s.height, wallThick, s.name);
    // Interior shop counter (solid waist-high counter keeping shopkeeper behind desk while letting players walk right up to press E)
    addLocalWallLine(cols, `shop_${s.id}_ctr`, s.x, s.z, s.rotY, gy, -hw * 0.55, -0.35, hw * 0.55, -0.35, 1.08, 0.55, `${s.shortTitle} Counter`);
  }

  // 2. Scattered organic mud-brick residential houses (outer ring — solid silhouettes with framed doorways)
  for (const h of OASIS_HOUSES) {
    const gy = getTerrainHeight(h.x, h.z);
    const hw = h.width * 0.5 - 0.2;
    const hd = h.depth * 0.5 - 0.2;
    const halfDoor = h.doorWidth * 0.5;
    addLocalWallLine(cols, `house_${h.id}_b`, h.x, h.z, h.rotY, gy, -hw, -hd, hw, -hd, h.height, wallThick, h.name);
    addLocalWallLine(cols, `house_${h.id}_l`, h.x, h.z, h.rotY, gy, -hw, -hd, -hw, hd, h.height, wallThick, h.name);
    addLocalWallLine(cols, `house_${h.id}_r`, h.x, h.z, h.rotY, gy, hw, -hd, hw, hd, h.height, wallThick, h.name);
    addLocalWallLine(cols, `house_${h.id}_fl`, h.x, h.z, h.rotY, gy, -hw, hd, -halfDoor, hd, h.height, wallThick, h.name);
    addLocalWallLine(cols, `house_${h.id}_fr`, h.x, h.z, h.rotY, gy, halfDoor, hd, hw, hd, h.height, wallThick, h.name);
  }

  // 3. Relocated stone town square well (clear of main road!) & weathered oasis obelisk + open archway gates
  const props: Array<[string, number, number, number, number, number, number, string]> = [
    ['oasis_well_s', TOWN_SQUARE_WELL_POS.x, 0, TOWN_SQUARE_WELL_POS.z, 2.5, 1.8, 2.5, 'Town Square Oasis Well'],
    ['oasis_obelisk_n', 0, 0, -29, 2.1, 7.6, 2.1, 'Ancient Oasis Obelisk'],
    ['oasis_arch_l', -5.4, 0, -26, 1.4, 5.2, 1.4, 'North Arch Pillar'],
    ['oasis_arch_r', 5.4, 0, -26, 1.4, 5.2, 1.4, 'North Arch Pillar'],
    ['oasis_arch_sl', -5.4, 0, 32, 1.4, 5.2, 1.4, 'South Arch Pillar'],
    ['oasis_arch_sr', 5.4, 0, 32, 1.4, 5.2, 1.4, 'South Arch Pillar'],
  ];
  for (const [id, x, yOff, z, w, h, d, label] of props) {
    const gy = getTerrainHeight(x, z) + yOff;
    cols.push(buildOrientedAABB(id, x, gy, z, w, h, d, 0, 'world', true, undefined, undefined, label));
  }
  cols.push(...getCamelStableColliders());
  return cols;
}

export const STATIC_WORLD_COLLIDERS: WorldBoxCollider[] = getOasisStaticColliders();

export function boxesOverlap(a: WorldBoxCollider, b: WorldBoxCollider, margin = 0.04): boolean {
  return (
    a.minX < b.maxX - margin &&
    a.maxX > b.minX + margin &&
    a.minY < b.maxY - margin &&
    a.maxY > b.minY + margin &&
    a.minZ < b.maxZ - margin &&
    a.maxZ > b.minZ + margin
  );
}

/** Check if a player capsule (approximated as cylinder) intersects an AABB */
export function capsuleIntersectsAABB(
  px: number,
  py: number,
  pz: number,
  radius: number,
  height: number,
  box: WorldBoxCollider,
): boolean {
  if (!box.solid) return false;
  if (py + height <= box.minY + 0.02 || py >= box.maxY - 0.02) return false;
  const cx = Math.max(box.minX, Math.min(px, box.maxX));
  const cz = Math.max(box.minZ, Math.min(pz, box.maxZ));
  const dx = px - cx;
  const dz = pz - cz;
  return dx * dx + dz * dz < radius * radius;
}

/** Compute highest solid walkable surface beneath (x, z) within step/fall reach */
export function getSupportHeight(
  x: number,
  y: number,
  z: number,
  colliders: WorldBoxCollider[],
): number {
  let best = getTerrainHeight(x, z);
  // Keep players smoothly supported above the oasis pool bed when wading
  if (best < WATER_LEVEL - 0.92) best = WATER_LEVEL - 0.92;

  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (!c.solid) continue;
    if (c.kind === 'door' && c.isOpen) continue;
    if (x >= c.minX - 0.25 && x <= c.maxX + 0.25 && z >= c.minZ - 0.25 && z <= c.maxZ + 0.25) {
      if (c.maxY <= y + STEP_HEIGHT && c.maxY > best) {
        best = c.maxY;
      }
    }
  }
  return best;
}

export interface PersonCapsule {
  x: number;
  z: number;
  y?: number;
  radius?: number;
}

/**
 * Push a moving person capsule horizontally out of all other people capsules
 * (remote players, NPCs, townspeople, shopkeepers) so nobody ever clips through anyone.
 */
export function separateFromPeople(
  x: number,
  z: number,
  myRadius: number,
  others: PersonCapsule[],
  myY?: number,
): { x: number; z: number; pushed: boolean } {
  let rx = x;
  let rz = z;
  let pushed = false;
  for (let i = 0; i < others.length; i++) {
    const o = others[i];
    if (myY !== undefined && o.y !== undefined && Math.abs(myY - o.y) > 1.75) continue;
    const minDist = myRadius + (o.radius ?? PLAYER_RADIUS);
    const dx = rx - o.x;
    const dz = rz - o.z;
    const dSq = dx * dx + dz * dz;
    if (dSq >= minDist * minDist) continue;
    if (dSq < 1e-6) {
      // Exact overlap tie-breaker using deterministic angle from index
      const ang = (i * 2.39996) % (Math.PI * 2);
      rx += Math.cos(ang) * minDist;
      rz += Math.sin(ang) * minDist;
      pushed = true;
    } else {
      const d = Math.sqrt(dSq);
      const overlap = minDist - d;
      rx += (dx / d) * overlap;
      rz += (dz / d) * overlap;
      pushed = true;
    }
  }
  return { x: rx, z: rz, pushed };
}

/**
 * Strict Swept Player Collision & Anti-Clipping Resolver.
 * Sub-steps fast movement, prevents wall/door/prop clipping, enforces smooth wall sliding,
 * supports stepping onto floors/stairs, prevents falling through terrain, and ejects trapped players.
 */
export function resolvePlayerMovement(
  fromX: number,
  fromY: number,
  fromZ: number,
  toX: number,
  toY: number,
  toZ: number,
  colliders: WorldBoxCollider[],
  radius = PLAYER_RADIUS,
  height = PLAYER_HEIGHT,
): { x: number; y: number; z: number; collided: boolean; groundY: number } {
  // Clamp to continent boundaries
  let cx = fromX;
  let cy = fromY;
  let cz = fromZ;
  const tx = Math.max(-WORLD_HALF + 20, Math.min(WORLD_HALF - 20, toX));
  const tz = Math.max(-WORLD_HALF + 20, Math.min(WORLD_HALF - 20, toZ));

  const dx = tx - fromX;
  const dz = tz - fromZ;
  const horizDist = Math.hypot(dx, dz);
  const steps = Math.max(1, Math.min(8, Math.ceil(horizDist / 0.25)));
  const stepX = dx / steps;
  const stepZ = dz / steps;
  let collided = false;

  for (let s = 0; s < steps; s++) {
    // Try X axis
    const nx = cx + stepX;
    let blockedX = false;
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (!c.solid) continue;
      if (c.maxY <= cy + STEP_HEIGHT) continue; // steppable
      if (capsuleIntersectsAABB(nx, cy, cz, radius, height, c)) {
        blockedX = true;
        collided = true;
        break;
      }
    }
    if (!blockedX) cx = nx;

    // Try Z axis
    const nz = cz + stepZ;
    let blockedZ = false;
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (!c.solid) continue;
      if (c.maxY <= cy + STEP_HEIGHT) continue;
      if (capsuleIntersectsAABB(cx, cy, nz, radius, height, c)) {
        blockedZ = true;
        collided = true;
        break;
      }
    }
    if (!blockedZ) cz = nz;
  }

  // Anti-stuck ejection if somehow overlapping a solid box (e.g., closed door or newly synced piece)
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (!c.solid) continue;
    if (c.maxY <= cy + STEP_HEIGHT) continue;
    if (capsuleIntersectsAABB(cx, cy, cz, radius, height, c)) {
      const pushLeft = cx - (c.minX - radius - 0.04);
      const pushRight = c.maxX + radius + 0.04 - cx;
      const pushBack = cz - (c.minZ - radius - 0.04);
      const pushFwd = c.maxZ + radius + 0.04 - cz;
      const minPush = Math.min(pushLeft, pushRight, pushBack, pushFwd);
      if (minPush === pushLeft) cx = c.minX - radius - 0.04;
      else if (minPush === pushRight) cx = c.maxX + radius + 0.04;
      else if (minPush === pushBack) cz = c.minZ - radius - 0.04;
      else cz = c.maxZ + radius + 0.04;
      collided = true;
    }
  }

  // Vertical terrain & floor/roof clamp
  const groundY = getSupportHeight(cx, cy, cz, colliders);
  cy = Math.max(groundY, toY);

  // Ceiling check (prevent jumping up through roofs/floors)
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (!c.solid) continue;
    if (cx >= c.minX && cx <= c.maxX && cz >= c.minZ && cz <= c.maxZ) {
      if (fromY + height <= c.minY + 0.15 && cy + height > c.minY) {
        cy = c.minY - height;
        collided = true;
      }
    }
  }

  return { x: cx, y: cy, z: cz, collided, groundY };
}

/**
 * Lightweight solid collision & wall-sliding resolver for ALL living organisms
 * (animals, wildlife, NPCs, townspeople, shopkeepers, stable workers, camels, pirates).
 * Uses fast XY bounding rejection, axis sliding, and anti-stuck ejection so zero creatures
 * or people can ever walk or be shoved through walls, cliffs, pillars, tents, or rocks.
 */
export function resolveEntityMovement(
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
  colliders: WorldBoxCollider[],
  radius = 0.42,
  height = 1.65,
  yOverride?: number,
): { x: number; z: number; collided: boolean; groundY: number; normalX: number; normalZ: number } {
  const tx = Math.max(-WORLD_HALF + 20, Math.min(WORLD_HALF - 20, toX));
  const tz = Math.max(-WORLD_HALF + 20, Math.min(WORLD_HALF - 20, toZ));
  const baseY = yOverride ?? getTerrainHeight(fromX, fromZ);
  let cx = fromX;
  let cz = fromZ;
  let collided = false;
  let normalX = 0;
  let normalZ = 0;

  const dx = tx - fromX;
  const dz = tz - fromZ;
  const moveDist = Math.hypot(dx, dz);
  const steps = Math.max(1, Math.min(4, Math.ceil(moveDist / 0.35)));
  const sx = dx / steps;
  const sz = dz / steps;

  for (let s = 0; s < steps; s++) {
    const nx = cx + sx;
    let bx = false;
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (!c.solid) continue;
      if (c.maxY <= baseY + STEP_HEIGHT) continue;
      if (nx + radius < c.minX || nx - radius > c.maxX || cz + radius < c.minZ || cz - radius > c.maxZ) continue;
      if (capsuleIntersectsAABB(nx, baseY, cz, radius, height, c)) {
        bx = true;
        collided = true;
        normalX = sx > 0 ? -1 : sx < 0 ? 1 : normalX;
        break;
      }
    }
    if (!bx) cx = nx;

    const nz = cz + sz;
    let bz = false;
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (!c.solid) continue;
      if (c.maxY <= baseY + STEP_HEIGHT) continue;
      if (cx + radius < c.minX || cx - radius > c.maxX || nz + radius < c.minZ || nz - radius > c.maxZ) continue;
      if (capsuleIntersectsAABB(cx, baseY, nz, radius, height, c)) {
        bz = true;
        collided = true;
        normalZ = sz > 0 ? -1 : sz < 0 ? 1 : normalZ;
        break;
      }
    }
    if (!bz) cz = nz;
  }

  // Anti-stuck ejection if entity spawned or was pushed inside a solid wall/rock/cliff
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (!c.solid) continue;
    if (c.maxY <= baseY + STEP_HEIGHT) continue;
    if (cx + radius < c.minX || cx - radius > c.maxX || cz + radius < c.minZ || cz - radius > c.maxZ) continue;
    if (capsuleIntersectsAABB(cx, baseY, cz, radius, height, c)) {
      const pL = cx - (c.minX - radius - 0.05);
      const pR = c.maxX + radius + 0.05 - cx;
      const pB = cz - (c.minZ - radius - 0.05);
      const pF = c.maxZ + radius + 0.05 - cz;
      const m = Math.min(pL, pR, pB, pF);
      if (m === pL) { cx = c.minX - radius - 0.05; normalX = -1; }
      else if (m === pR) { cx = c.maxX + radius + 0.05; normalX = 1; }
      else if (m === pB) { cz = c.minZ - radius - 0.05; normalZ = -1; }
      else { cz = c.maxZ + radius + 0.05; normalZ = 1; }
      collided = true;
    }
  }

  const groundY = Math.max(WATER_LEVEL - 0.92, getTerrainHeight(cx, cz));
  return { x: cx, z: cz, collided, groundY, normalX, normalZ };
}

/** Validate building or prop placement against restricted zones, overlap, players, and animals */
export function validatePlacement(
  candidateBox: WorldBoxCollider,
  x: number,
  z: number,
  existingColliders: WorldBoxCollider[],
  players: Array<Pick<RemotePlayerSnapshot, 'x' | 'y' | 'z'>>,
  animals: Array<Pick<OwnedAnimal, 'x' | 'y' | 'z'>>,
  allowOverlapFloor = false,
): { valid: boolean; reason?: string } {
  const restrict = isRestrictedBuildZone(x, z);
  if (restrict.restricted) {
    return { valid: false, reason: restrict.reason };
  }

  const candRad = Math.max(candidateBox.maxX - candidateBox.minX, candidateBox.maxZ - candidateBox.minZ) * 0.5;
  if (isOnRoadOrClearway(x, z, Math.max(0.2, candRad * 0.65))) {
    return { valid: false, reason: 'Cannot block road lanes or intersections' };
  }
  if (isInsidePathClearance(x, z, Math.max(0.4, candRad * 0.85), 2.2)) {
    return { valid: false, reason: 'Strict Path Clearance: cannot build inside a trail or road buffer' };
  }

  // Reject overly steep slopes
  const hC = getTerrainHeight(x, z);
  const hX = getTerrainHeight(x + 1.5, z);
  const hZ = getTerrainHeight(x, z + 1.5);
  if (Math.max(Math.abs(hX - hC), Math.abs(hZ - hC)) > 2.2) {
    return { valid: false, reason: 'Terrain is too steep for construction' };
  }

  // Prevent overlapping solid structures
  for (let i = 0; i < existingColliders.length; i++) {
    const other = existingColliders[i];
    if (!other.solid) continue;
    if (allowOverlapFloor && other.kind === 'building' && (other.maxY - other.minY) < 0.85) {
      continue;
    }
    if (boxesOverlap(candidateBox, other, 0.08)) {
      return { valid: false, reason: `Blocked by ${other.label ?? 'existing structure'}` };
    }
  }

  // Prevent placing inside players
  if (candidateBox.solid) {
    for (const p of players) {
      if (capsuleIntersectsAABB(p.x, p.y, p.z, PLAYER_RADIUS + 0.12, PLAYER_HEIGHT, candidateBox)) {
        return { valid: false, reason: 'Cannot place inside a player' };
      }
    }
    for (const a of animals) {
      if (capsuleIntersectsAABB(a.x, a.y, a.z, 0.55, 1.2, candidateBox)) {
        return { valid: false, reason: 'Cannot place inside an animal' };
      }
    }
  }

  return { valid: true };
}

/**
 * Anti-Stuck Recovery: Searches expanding radial rings for the nearest safe collision-free
 * position outside walls, closed doors, props, and hazards.
 */
export function recoverSafePosition(
  x: number,
  z: number,
  colliders: WorldBoxCollider[],
): { x: number; y: number; z: number } {
  const tryAt = (tx: number, tz: number) => {
    const ty = Math.max(getTerrainHeight(tx, tz), WATER_LEVEL - 0.6);
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (!c.solid) continue;
      if (c.maxY <= ty + STEP_HEIGHT) continue;
      if (capsuleIntersectsAABB(tx, ty, tz, PLAYER_RADIUS + 0.15, PLAYER_HEIGHT, c)) {
        return null;
      }
    }
    return { x: tx, y: ty, z: tz };
  };

  const direct = tryAt(x, z);
  if (direct) return direct;

  for (let r = 1.2; r <= 18; r += 1.2) {
    const samples = 12;
    for (let s = 0; s < samples; s++) {
      const a = (s / samples) * Math.PI * 2;
      const cand = tryAt(x + Math.cos(a) * r, z + Math.sin(a) * r);
      if (cand) return cand;
    }
  }
  return { x: 0, y: getTerrainHeight(0, 8), z: 8 };
}

/** Automated Collision Quality Assurance Suite validating buildings, props, doors, overlap, and terrain */
export function runCollisionQA(): {
  passed: boolean;
  totalChecks: number;
  passedChecks: number;
  buildingTypesTested: number;
  propsTested: number;
  doorPassabilityOk: boolean;
  overlapRejectedOk: boolean;
  terrainContinuityOk: boolean;
  antiStuckOk: boolean;
  issues: string[];
} {
  const issues: string[] = [];
  let totalChecks = 0;
  let passedChecks = 0;

  // 1. Test every single one of the 70 building types
  const bKeys = Object.keys(BUILDING_MAP);
  for (const id of bKeys) {
    totalChecks++;
    const def = BUILDING_MAP[id];
    const col = buildOrientedAABB(`qa_${id}`, 200, 0, 200, def.width, def.height, def.depth, 0, def.isDoor ? 'door' : 'building', def.solid, false);
    if (col.maxX > col.minX && col.maxY > col.minY && col.maxZ > col.minZ) {
      passedChecks++;
    } else {
      issues.push(`Invalid collider bounds on building ${id}`);
    }
  }

  // 2. Test every single one of the 200 base props
  const pKeys = Object.keys(PROP_MAP);
  for (const id of pKeys) {
    totalChecks++;
    const def = PROP_MAP[id];
    const col = buildOrientedAABB(`qa_${id}`, 200, 0, 200, def.width, def.height, def.depth, 0, 'prop', def.solid);
    if (Number.isFinite(col.minX) && col.maxX > col.minX && col.maxY > col.minY) {
      passedChecks++;
    } else {
      issues.push(`Invalid collider bounds on prop ${id}`);
    }
  }

  // 3. Door closed blocks, open permits passage
  totalChecks++;
  const closedDoor = buildOrientedAABB('qa_door', 120, 0, 120, 2, 2.6, 0.4, 0, 'door', true, false);
  const blockedRes = resolvePlayerMovement(120, 0, 118, 120, 0, 122, [closedDoor]);
  const openDoor = buildOrientedAABB('qa_door', 120, 0, 120, 2, 2.6, 0.4, 0, 'door', false, true);
  const openRes = resolvePlayerMovement(120, 0, 118, 120, 0, 122, [openDoor]);
  const doorPassabilityOk = blockedRes.z < 120 && openRes.z >= 121.8;
  if (doorPassabilityOk) passedChecks++;
  else issues.push(`Door state collision mismatch (closed z=${blockedRes.z}, open z=${openRes.z})`);

  // 4. Overlapping placement rejected
  totalChecks++;
  const wallA = buildOrientedAABB('wA', 140, 0, 140, 4, 3, 0.6, 0, 'building', true);
  const wallB = buildOrientedAABB('wB', 140.5, 0, 140, 4, 3, 0.6, 0, 'building', true);
  const overlapCheck = validatePlacement(wallB, 140.5, 140, [wallA], [], []);
  const overlapRejectedOk = !overlapCheck.valid;
  if (overlapRejectedOk) passedChecks++;
  else issues.push('Overlapping walls were not rejected');

  // 5. Terrain continuity check (no NaN / falls through ground)
  totalChecks++;
  let terrainContinuityOk = true;
  for (let x = -500; x <= 500; x += 100) {
    const y = getTerrainHeight(x, x * 0.5);
    if (!Number.isFinite(y) || y < -10 || y > 120) terrainContinuityOk = false;
  }
  if (terrainContinuityOk) passedChecks++;
  else issues.push('Terrain height discontinuity detected');

  // 6. Anti-stuck recovery escapes enclosed wall box
  totalChecks++;
  const trap = buildOrientedAABB('trap', 160, 0, 160, 4, 4, 4, 0, 'building', true);
  const escaped = recoverSafePosition(160, 160, [trap]);
  const antiStuckOk = !capsuleIntersectsAABB(escaped.x, escaped.y, escaped.z, PLAYER_RADIUS, PLAYER_HEIGHT, trap);
  if (antiStuckOk) passedChecks++;
  else issues.push('Anti-stuck recovery failed to eject player');

  // 7. Physical mud-brick shop doorway passability check
  for (const s of SHOP_BUILDINGS) {
    totalChecks++;
    const outside = localToWorld(s.x, s.z, s.rotY, 0, s.depth * 0.5 + 1.8);
    const inside = localToWorld(s.x, s.z, s.rotY, 0, 0.85);
    const gy = getTerrainHeight(outside.x, outside.z);
    const walkRes = resolvePlayerMovement(outside.x, gy, outside.z, inside.x, gy, inside.z, STATIC_WORLD_COLLIDERS);
    const distToInside = Math.hypot(walkRes.x - inside.x, walkRes.z - inside.z);
    if (distToInside < 1.15) {
      passedChecks++;
    } else {
      issues.push(`Shop doorway blocked for ${s.id} (dist=${distToInside.toFixed(2)})`);
    }
  }

  return {
    passed: issues.length === 0,
    totalChecks,
    passedChecks,
    buildingTypesTested: bKeys.length,
    propsTested: pKeys.length,
    doorPassabilityOk,
    overlapRejectedOk,
    terrainContinuityOk,
    antiStuckOk,
    issues,
  };
}
