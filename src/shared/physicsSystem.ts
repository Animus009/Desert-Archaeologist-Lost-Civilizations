import type { WorldBoxCollider } from './types';
import { getTerrainHeight, OASIS_POOL_CENTER, WATER_LEVEL } from './worldData';

export interface RoadClearway {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  label: string;
}

export interface WaterVolume {
  id: string;
  x: number;
  z: number;
  radius: number;
  /** Extra dry-land navigation buffer NPCs & vehicles must respect */
  navMargin: number;
  /** Shallow wading edge band radius ratio (outer rim where depth <= 0.35m) */
  shallowMinRatio: number;
  surfaceY: number;
}

/** Public town square well / fountain location — completely clear of roads, doors, and water */
export const TOWN_SQUARE_WELL_POS = { x: -9.6, z: 20.8, radius: 1.45 };

/** All clear road lanes & pedestrian/vehicle thoroughfares that MUST stay obstacle-free */
export const ROAD_CLEARWAYS: RoadClearway[] = [
  {
    id: 'main_ns_road',
    minX: -3.2,
    maxX: 3.2,
    minZ: 4.5,
    maxZ: 34,
    label: 'Great Oasis Main Street',
  },
  {
    id: 'south_plaza_entry',
    minX: -4.8,
    maxX: 4.8,
    minZ: 12,
    maxZ: 33,
    label: 'South Market Gate Approach',
  },
  {
    id: 'north_oasis_entry',
    minX: -4.8,
    maxX: 4.8,
    minZ: -33,
    maxZ: -26,
    label: 'North Caravan Gate Approach',
  },
];

/** Restricted navigation water volumes */
export const WATER_VOLUMES: WaterVolume[] = [
  {
    id: 'oasis_lagoon',
    x: OASIS_POOL_CENTER.x,
    z: OASIS_POOL_CENTER.z,
    radius: OASIS_POOL_CENTER.radius,
    navMargin: 1.25,
    shallowMinRatio: 0.64,
    surfaceY: WATER_LEVEL,
  },
];

export const GRAVITY_ACCEL = 18.5;
export const SHALLOW_WADE_MAX_DEPTH = 0.38;

/** Return true if (x, z) lies inside a road lane or clearway expanded by optional margin */
export function isOnRoadOrClearway(x: number, z: number, margin = 0): boolean {
  for (const r of ROAD_CLEARWAYS) {
    if (
      x >= r.minX - margin &&
      x <= r.maxX + margin &&
      z >= r.minZ - margin &&
      z <= r.maxZ + margin
    ) {
      return true;
    }
  }
  return false;
}

/** Return exact water depth (>0 means submerged beneath water surface) */
export function getWaterDepth(x: number, z: number): number {
  let maxDepth = 0;
  for (const w of WATER_VOLUMES) {
    const d = Math.hypot(x - w.x, z - w.z);
    if (d <= w.radius + 0.45) {
      const h = getTerrainHeight(x, z);
      const depth = Math.max(0, w.surfaceY - h);
      if (depth > maxDepth) maxDepth = depth;
    }
  }
  return maxDepth;
}

/** Check whether (x, z) is inside any water navigation restriction zone (including safety margin) */
export function isInWaterNavRestriction(x: number, z: number, extraMargin = 0): boolean {
  for (const w of WATER_VOLUMES) {
    const d = Math.hypot(x - w.x, z - w.z);
    if (d < w.radius + w.navMargin + extraMargin) return true;
  }
  return false;
}

/** True inside deeper central water where ordinary characters/NPCs/vehicles cannot stand */
export function isInDeepWater(x: number, z: number): boolean {
  for (const w of WATER_VOLUMES) {
    const d = Math.hypot(x - w.x, z - w.z);
    if (d < w.radius * w.shallowMinRatio) return true;
  }
  return getWaterDepth(x, z) > SHALLOW_WADE_MAX_DEPTH;
}

/** Push any position cleanly out of water volumes to the closest safe dry shoreline point */
export function clampOutsideWater(
  x: number,
  z: number,
  margin = 0.85,
  deepOnly = false,
): { x: number; z: number; hitWater: boolean; normalX: number; normalZ: number } {
  let rx = x;
  let rz = z;
  let hitWater = false;
  let nx = 0;
  let nz = 0;
  for (const w of WATER_VOLUMES) {
    const dx = rx - w.x;
    const dz = rz - w.z;
    const d = Math.hypot(dx, dz);
    const limit = deepOnly ? w.radius * w.shallowMinRatio : w.radius + margin;
    if (d < limit) {
      const dirX = d > 0.001 ? dx / d : 0;
      const dirZ = d > 0.001 ? dz / d : 1;
      rx = w.x + dirX * limit;
      rz = w.z + dirZ * limit;
      nx = dirX;
      nz = dirZ;
      hitWater = true;
    }
  }
  return { x: rx, z: rz, hitWater, normalX: nx, normalZ: nz };
}

/**
 * Steering detour helper: if moving straight from (x, z) -> (tx, tz) crosses a water volume,
 * return a safe tangential waypoint skirting around the nearest shoreline edge.
 */
export function steerAroundWater(
  x: number,
  z: number,
  tx: number,
  tz: number,
  extraMargin = 0.4,
): { x: number; z: number; detouring: boolean } {
  const vx = tx - x;
  const vz = tz - z;
  const segLenSq = vx * vx + vz * vz;
  if (segLenSq < 0.01) return { x: tx, z: tz, detouring: false };

  for (const w of WATER_VOLUMES) {
    const limit = w.radius + w.navMargin + extraMargin;
    const t = Math.max(0, Math.min(1, ((w.x - x) * vx + (w.z - z) * vz) / segLenSq));
    const cx = x + vx * t;
    const cz = z + vz * t;
    const dClosest = Math.hypot(cx - w.x, cz - w.z);
    if (dClosest < limit) {
      const dx = x - w.x;
      const dz = z - w.z;
      const baseAng = Math.atan2(dz, dx);
      // Choose clockwise or counter-clockwise tangent that points closer to target
      const tangA = baseAng + 0.95;
      const tangB = baseAng - 0.95;
      const ax = w.x + Math.cos(tangA) * (limit + 1.1);
      const az = w.z + Math.sin(tangA) * (limit + 1.1);
      const bx = w.x + Math.cos(tangB) * (limit + 1.1);
      const bz = w.z + Math.sin(tangB) * (limit + 1.1);
      const useA = Math.hypot(tx - ax, tz - az) < Math.hypot(tx - bx, tz - bz);
      return { x: useA ? ax : bx, z: useA ? az : bz, detouring: true };
    }
  }
  return { x: tx, z: tz, detouring: false };
}

/** Validate that a prop/fountain never spawns inside roads, water, or solid building footprints */
export function validateWorldPropPlacement(
  x: number,
  z: number,
  radius: number,
  colliders: WorldBoxCollider[],
  allowOasisPlazaEdge = false,
): { valid: boolean; reason?: string } {
  if (!allowOasisPlazaEdge && isOnRoadOrClearway(x, z, radius)) {
    return { valid: false, reason: 'Prop overlaps a road lane or clearway.' };
  }
  if (isInWaterNavRestriction(x, z, Math.max(0, radius - 0.4))) {
    return { valid: false, reason: 'Prop overlaps a water volume or shoreline margin.' };
  }
  for (const c of colliders) {
    if (!c.solid || c.maxY < 0.8) continue;
    if (
      x + radius > c.minX &&
      x - radius < c.maxX &&
      z + radius > c.minZ &&
      z - radius < c.maxZ
    ) {
      return { valid: false, reason: `Prop overlaps collider ${c.id}.` };
    }
  }
  return { valid: true };
}

/** Find a guaranteed dry-land navigation point outside water, solid walls, and road center lanes */
export function pickSafeLandPoint(
  centerX: number,
  centerZ: number,
  minR: number,
  maxR: number,
  colliders: WorldBoxCollider[],
  rng: () => number,
  avoidRoadCenter = true,
  margin = 0.75,
): { x: number; z: number } {
  for (let attempt = 0; attempt < 36; attempt++) {
    const a = rng() * Math.PI * 2;
    const r = minR + rng() * Math.max(0.5, maxR - minR);
    const x = centerX + Math.cos(a) * r;
    const z = centerZ + Math.sin(a) * r;
    if (isInWaterNavRestriction(x, z, 0.35)) continue;
    if (avoidRoadCenter && Math.abs(x) < 2.9 && z > -31 && z < 32) continue;
    let hit = false;
    for (const c of colliders) {
      if (!c.solid || c.maxY < 0.8) continue;
      if (x > c.minX - margin && x < c.maxX + margin && z > c.minZ - margin && z < c.maxZ + margin) {
        hit = true;
        break;
      }
    }
    if (!hit) return { x, z };
  }
  // Safe fallback plaza edge
  return { x: -10.5, z: 14.5 };
}

/** Compute terrain surface normal via central finite differences for realistic slopes & suspension */
export function getTerrainNormal(x: number, z: number, sampleDist = 0.65): { nx: number; ny: number; nz: number } {
  const hL = getTerrainHeight(x - sampleDist, z);
  const hR = getTerrainHeight(x + sampleDist, z);
  const hD = getTerrainHeight(x, z - sampleDist);
  const hU = getTerrainHeight(x, z + sampleDist);
  const dx = hL - hR;
  const dy = 2 * sampleDist;
  const dz = hD - hU;
  const len = Math.hypot(dx, dy, dz) || 1;
  return { nx: dx / len, ny: dy / len, nz: dz / len };
}

/** Dynamic rigid-body prop (crates, barrels, amphora jars, supply chests) */
export interface DynamicPropBody {
  id: string;
  label: string;
  kind: 'crate' | 'barrel' | 'amphora' | 'chest';
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  radius: number;
  height: number;
  massKg: number;
  restitution: number;
  friction: number;
  rotY: number;
  tiltX: number;
  tiltZ: number;
  carried: boolean;
  sleeping: boolean;
}

/** Advance dynamic rigid-body physics for movable props with distance LOD, gravity, slopes & solid collision */
export function stepDynamicProps(
  bodies: DynamicPropBody[],
  dt: number,
  playerX: number,
  playerY: number,
  playerZ: number,
  playerVx: number,
  playerVz: number,
  playerMassKg: number,
  colliders: WorldBoxCollider[],
  windX = 0,
  windZ = 0,
): void {
  const cappedDt = Math.min(0.05, Math.max(0.001, dt));
  for (let i = 0; i < bodies.length; i++) {
    const b = bodies[i];
    if (b.carried) continue;

    // Distance-based physics LOD: skip only already-resting distant props (never freeze falling objects mid-air!)
    const distP = Math.hypot(b.x - playerX, b.z - playerZ);
    if (distP > 95 && b.sleeping) continue;

    // Wake up if pushed by player
    if (distP < b.radius + 0.52 && Math.abs(playerY - b.y) < 1.8) {
      const dx = b.x - playerX;
      const dz = b.z - playerZ;
      const d = Math.hypot(dx, dz) || 0.001;
      const overlap = b.radius + 0.48 - d;
      if (overlap > 0) {
        const nx = dx / d;
        const nz = dz / d;
        // Heavier props resist player push proportionally!
        const pushRatio = Math.min(1, playerMassKg / (playerMassKg + b.massKg));
        b.x += nx * overlap * pushRatio;
        b.z += nz * overlap * pushRatio;
        const relSpd = Math.hypot(playerVx, playerVz);
        b.vx += nx * Math.max(0.8, relSpd * 0.65) * pushRatio;
        b.vz += nz * Math.max(0.8, relSpd * 0.65) * pushRatio;
        b.sleeping = false;
      }
    }

    const groundNow = getTerrainHeight(b.x, b.z);
    if (b.y > groundNow + 0.03) b.sleeping = false;

    if (b.sleeping) continue;

    // Gravity + gentle desert wind force on lighter items
    b.vy -= GRAVITY_ACCEL * cappedDt;
    const windFactor = b.massKg < 15 ? 0.04 : 0.008;
    b.vx += windX * windFactor * cappedDt;
    b.vz += windZ * windFactor * cappedDt;

    b.x += b.vx * cappedDt;
    b.y += b.vy * cappedDt;
    b.z += b.vz * cappedDt;

    // Ground contact, slope sliding & bounce
    const groundY = getTerrainHeight(b.x, b.z);
    const nrm = getTerrainNormal(b.x, b.z, 0.55);
    if (b.y <= groundY) {
      b.y = groundY;
      if (b.vy < -1.8) {
        b.vy = -b.vy * b.restitution;
      } else {
        b.vy = 0;
      }
      // Natural downhill slope sliding on steep dunes
      const slopeHoriz = Math.hypot(nrm.nx, nrm.nz);
      if (slopeHoriz > 0.24) {
        b.vx += nrm.nx * slopeHoriz * 5.2 * cappedDt;
        b.vz += nrm.nz * slopeHoriz * 5.2 * cappedDt;
      }
      // Ground friction damping
      const damp = Math.exp(-b.friction * cappedDt);
      b.vx *= damp;
      b.vz *= damp;
      // Align gentle visual tilt to ground slope normal
      b.tiltX += (nrm.nz * 0.55 - b.tiltX) * Math.min(1, cappedDt * 9);
      b.tiltZ += (-nrm.nx * 0.55 - b.tiltZ) * Math.min(1, cappedDt * 9);
    } else {
      // Airborne drag
      b.vx *= Math.exp(-0.25 * cappedDt);
      b.vz *= Math.exp(-0.25 * cappedDt);
    }

    // Water boundary bounce (keep crates/barrels out of deep lagoon)
    const wClamp = clampOutsideWater(b.x, b.z, b.radius + 0.15, true);
    if (wClamp.hitWater) {
      b.x = wClamp.x;
      b.z = wClamp.z;
      const vn = b.vx * wClamp.normalX + b.vz * wClamp.normalZ;
      if (vn < 0) {
        b.vx -= (1 + b.restitution) * vn * wClamp.normalX;
        b.vz -= (1 + b.restitution) * vn * wClamp.normalZ;
      }
    }

    // Solid world collider push-out so loose props never pass through walls/buildings
    for (const c of colliders) {
      if (!c.solid) continue;
      if (b.y + b.height < c.minY || b.y > c.maxY) continue;
      const cx = Math.max(c.minX, Math.min(b.x, c.maxX));
      const cz = Math.max(c.minZ, Math.min(b.z, c.maxZ));
      const dx = b.x - cx;
      const dz = b.z - cz;
      const dSq = dx * dx + dz * dz;
      if (dSq < b.radius * b.radius) {
        const d = Math.sqrt(dSq) || 0.001;
        const nx = dx / d;
        const nz = dz / d;
        const pen = b.radius - d;
        b.x += nx * pen;
        b.z += nz * pen;
        const vn = b.vx * nx + b.vz * nz;
        if (vn < 0) {
          b.vx -= (1 + b.restitution) * vn * nx;
          b.vz -= (1 + b.restitution) * vn * nz;
        }
      }
    }

    // Prop-to-prop elastic separation
    for (let j = i + 1; j < bodies.length; j++) {
      const o = bodies[j];
      if (o.carried) continue;
      const dx = o.x - b.x;
      const dz = o.z - b.z;
      const minD = b.radius + o.radius;
      const dSq = dx * dx + dz * dz;
      if (dSq > 0 && dSq < minD * minD && Math.abs(o.y - b.y) < 1.1) {
        const d = Math.sqrt(dSq);
        const nx = dx / d;
        const nz = dz / d;
        const overlap = minD - d;
        const totalM = b.massKg + o.massKg;
        const shareB = o.massKg / totalM;
        const shareO = b.massKg / totalM;
        b.x -= nx * overlap * shareB;
        b.z -= nz * overlap * shareB;
        o.x += nx * overlap * shareO;
        o.z += nz * overlap * shareO;
        const rvx = o.vx - b.vx;
        const rvz = o.vz - b.vz;
        const relN = rvx * nx + rvz * nz;
        if (relN < 0) {
          const imp = -relN * 1.2 / (1 / b.massKg + 1 / o.massKg);
          b.vx -= (imp / b.massKg) * nx;
          b.vz -= (imp / b.massKg) * nz;
          o.vx += (imp / o.massKg) * nx;
          o.vz += (imp / o.massKg) * nz;
          o.sleeping = false;
        }
      }
    }

    if (b.y <= groundY + 0.02 && Math.hypot(b.vx, b.vz) < 0.05 && Math.abs(b.vy) < 0.05) {
      b.vx = 0;
      b.vz = 0;
      b.vy = 0;
      b.sleeping = true;
    }
  }
}

export interface VehiclePhysicsState {
  vx: number;
  vz: number;
  suspensionOffset: number;
  suspensionVel: number;
  pitchTilt: number;
  rollTilt: number;
  wheelAngle: number;
}

/** Realistic vehicle momentum, tire traction, slope drag, suspension spring-damper & terrain tilt */
export function stepVehiclePhysics(
  state: VehiclePhysicsState,
  dt: number,
  inputForward: number,
  inputRight: number,
  yaw: number,
  maxSpeed: number,
  massKg: number,
  onRoad: boolean,
  px: number,
  pz: number,
): { targetVx: number; targetVz: number; pitchTilt: number; rollTilt: number; suspY: number } {
  const cappedDt = Math.min(0.05, Math.max(0.001, dt));
  const sinY = Math.sin(yaw);
  const cosY = Math.cos(yaw);
  const fwdX = -sinY;
  const fwdZ = -cosY;
  const rightX = cosY;
  const rightZ = -sinY;

  const wishVx = (fwdX * inputForward + rightX * inputRight) * maxSpeed;
  const wishVz = (fwdZ * inputForward + rightZ * inputRight) * maxSpeed;

  // Higher grip on sandstone road, driftier soft sliding on desert sand
  const traction = onRoad ? 9.5 : 4.8;
  const accelRate = Math.max(2.4, (traction * 1100) / Math.max(450, massKg));
  const blend = Math.min(1, cappedDt * accelRate);

  // Slope gravity resistance/assist along heading
  const nrm = getTerrainNormal(px, pz, 1.0);
  const slopePushX = nrm.nx * 9.8 * 0.45;
  const slopePushZ = nrm.nz * 9.8 * 0.45;

  state.vx += (wishVx - state.vx) * blend + slopePushX * cappedDt;
  state.vz += (wishVz - state.vz) * blend + slopePushZ * cappedDt;

  // Suspension spring-damper reacting to vertical bump delta
  const targetSusp = Math.max(-0.18, Math.min(0.18, (nrm.ny - 1) * 1.4));
  const springK = 36;
  const damperC = 7.5;
  const fSusp = (targetSusp - state.suspensionOffset) * springK - state.suspensionVel * damperC;
  state.suspensionVel += fSusp * cappedDt;
  state.suspensionOffset += state.suspensionVel * cappedDt;

  // Align pitch & roll smoothly with desert terrain normal
  const targetPitch = (nrm.nx * fwdX + nrm.nz * fwdZ) * 0.65;
  const targetRoll = -(nrm.nx * rightX + nrm.nz * rightZ) * 0.65;
  state.pitchTilt += (targetPitch - state.pitchTilt) * Math.min(1, cappedDt * 8);
  state.rollTilt += (targetRoll - state.rollTilt) * Math.min(1, cappedDt * 8);
  state.wheelAngle += Math.hypot(state.vx, state.vz) * cappedDt * 2.2;

  return {
    targetVx: state.vx,
    targetVz: state.vz,
    pitchTilt: state.pitchTilt,
    rollTilt: state.rollTilt,
    suspY: state.suspensionOffset,
  };
}

export interface WorldPhysicsAuditResult {
  passed: boolean;
  roadClearOfFountains: boolean;
  npcWaterBlockingOk: boolean;
  waterDetourOk: boolean;
  dynamicGravitySettleOk: boolean;
  dynamicWallBlockOk: boolean;
  vehiclePhysicsOk: boolean;
  issues: string[];
}

/** Comprehensive automated world physics & placement audit */
export function runWorldPhysicsAudit(staticColliders: WorldBoxCollider[]): WorldPhysicsAuditResult {
  const issues: string[] = [];

  // 1. No fountains/wells obstructing roads
  let roadClearOfFountains = true;
  for (const c of staticColliders) {
    if (c.id.includes('well') || c.id.includes('fountain')) {
      const cx = (c.minX + c.maxX) * 0.5;
      const cz = (c.minZ + c.maxZ) * 0.5;
      const rad = Math.max(c.maxX - c.minX, c.maxZ - c.minZ) * 0.5;
      if (isOnRoadOrClearway(cx, cz, rad - 0.1)) {
        roadClearOfFountains = false;
        issues.push(`Obstacle ${c.id} (${cx.toFixed(1)}, ${cz.toFixed(1)}) intrudes onto a road clearway.`);
      }
    }
  }

  // 2. Water navigation blocking check
  const npcWaterBlockingOk = isInWaterNavRestriction(OASIS_POOL_CENTER.x, OASIS_POOL_CENTER.z) &&
    isInDeepWater(OASIS_POOL_CENTER.x, OASIS_POOL_CENTER.z) &&
    !isInWaterNavRestriction(TOWN_SQUARE_WELL_POS.x, TOWN_SQUARE_WELL_POS.z);
  if (!npcWaterBlockingOk) issues.push('Water navigation volume boundaries misconfigured.');

  // 3. Path detour steers around oasis lagoon
  const detour = steerAroundWater(0, 8, 0, -28);
  const waterDetourOk = detour.detouring && !isInWaterNavRestriction(detour.x, detour.z, -0.5);
  if (!waterDetourOk) issues.push('NPC detour pathfinding failed to route around oasis lagoon.');

  // 4. Dropped rigid-body falls under gravity & settles on ground without sinking
  const prop: DynamicPropBody = {
    id: 'qa_crate',
    label: 'QA Crate',
    kind: 'crate',
    x: 20,
    y: getTerrainHeight(20, 20) + 4,
    z: 20,
    vx: 2,
    vy: 0,
    vz: 0,
    radius: 0.48,
    height: 0.85,
    massKg: 20,
    restitution: 0.25,
    friction: 5.5,
    rotY: 0,
    tiltX: 0,
    tiltZ: 0,
    carried: false,
    sleeping: false,
  };
  for (let i = 0; i < 180; i++) {
    stepDynamicProps([prop], 0.03, 99, 0, 99, 0, 0, 75, staticColliders);
  }
  const gEnd = getTerrainHeight(prop.x, prop.z);
  const dynamicGravitySettleOk = Math.abs(prop.y - gEnd) < 0.06 && prop.sleeping;
  if (!dynamicGravitySettleOk) issues.push(`Dropped prop failed to settle cleanly (y=${prop.y}, ground=${gEnd}).`);

  // 5. Dynamic prop cannot pass through solid building walls
  const wallBox: WorldBoxCollider = {
    id: 'qa_wall',
    minX: 40,
    maxX: 41,
    minY: -5,
    maxY: 10,
    minZ: -5,
    maxZ: 5,
    solid: true,
    kind: 'world',
  };
  const wallProp: DynamicPropBody = {
    ...prop,
    id: 'qa_wall_prop',
    x: 39.2,
    y: getTerrainHeight(39.2, 0),
    z: 0,
    vx: 14,
    vy: 0,
    vz: 0,
    sleeping: false,
  };
  for (let i = 0; i < 30; i++) {
    stepDynamicProps([wallProp], 0.02, 99, 0, 99, 0, 0, 75, [wallBox]);
  }
  const dynamicWallBlockOk = wallProp.x <= wallBox.minX - wallProp.radius + 0.08;
  if (!dynamicWallBlockOk) issues.push(`Dynamic prop tunneled into solid wall (x=${wallProp.x}).`);

  // 6. Vehicle momentum & suspension simulation sanity
  const vs: VehiclePhysicsState = { vx: 0, vz: 0, suspensionOffset: 0, suspensionVel: 0, pitchTilt: 0, rollTilt: 0, wheelAngle: 0 };
  const vr = stepVehiclePhysics(vs, 0.03, 1, 0, 0, 18, 1200, true, 0, 20);
  const vehiclePhysicsOk = Number.isFinite(vr.targetVz) && vr.targetVz < 0 && Number.isFinite(vr.suspY);
  if (!vehiclePhysicsOk) issues.push('Vehicle physics step produced invalid values.');

  return {
    passed: issues.length === 0,
    roadClearOfFountains,
    npcWaterBlockingOk,
    waterDetourOk,
    dynamicGravitySettleOk,
    dynamicWallBlockOk,
    vehiclePhysicsOk,
    issues,
  };
}
