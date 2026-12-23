import { LIVING_TRAILS, sampleTrail } from './desertLivingWorld';
import { OASIS_POOL_CENTER } from './worldData';

/**
 * STRICT GLOBAL PATH CLEARANCE SYSTEM
 * Authoritative shared geometry guard ensuring ZERO rocks, boulders, pillars,
 * walls, buildings, trees, plants, cacti, tents, or mountains ever spawn inside
 * or intersect any playable road or curved desert trail (plus a safety buffer on both sides).
 */

export interface PathSampleSegment {
  trailId: string;
  halfWidth: number;
  ax: number;
  az: number;
  bx: number;
  bz: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

const DEFAULT_SAFETY_BUFFER = 2.8;

function buildDensePathSegments(): PathSampleSegment[] {
  const segs: PathSampleSegment[] = [];

  // 1. Sample every curved Catmull-Rom Living Trail densely (48 segments per curve)
  for (const trail of LIVING_TRAILS) {
    const steps = 48;
    const hw = trail.width * 0.5;
    let prev = sampleTrail(trail, 0);
    for (let i = 1; i <= steps; i++) {
      const curr = sampleTrail(trail, i / steps);
      segs.push({
        trailId: trail.id,
        halfWidth: hw,
        ax: prev.x,
        az: prev.z,
        bx: curr.x,
        bz: curr.z,
        minX: Math.min(prev.x, curr.x),
        maxX: Math.max(prev.x, curr.x),
        minZ: Math.min(prev.z, curr.z),
        maxZ: Math.max(prev.z, curr.z),
      });
      prev = curr;
    }
  }

  // 2. Central Great Oasis stone main road (north-south plaza spine)
  const mainRoads: Array<{ id: string; halfWidth: number; ax: number; az: number; bx: number; bz: number }> = [
    { id: 'oasis_main_ns', halfWidth: 3.0, ax: 0, az: -23, bx: 0, bz: 42 },
    { id: 'oasis_stable_spur', halfWidth: 2.2, ax: 24, az: 2, bx: 32, bz: 2 },
    { id: 'oasis_cross_ew', halfWidth: 2.0, ax: -26, az: 4, bx: 24, bz: 4 },
  ];
  for (const r of mainRoads) {
    segs.push({
      trailId: r.id,
      halfWidth: r.halfWidth,
      ax: r.ax,
      az: r.az,
      bx: r.bx,
      bz: r.bz,
      minX: Math.min(r.ax, r.bx),
      maxX: Math.max(r.ax, r.bx),
      minZ: Math.min(r.az, r.bz),
      maxZ: Math.max(r.az, r.bz),
    });
  }

  return segs;
}

export const GLOBAL_PATH_SEGMENTS: PathSampleSegment[] = buildDensePathSegments();

function pointToSegDistSq(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const vx = bx - ax;
  const vz = bz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 1e-6) {
    const dx = px - ax;
    const dz = pz - az;
    return dx * dx + dz * dz;
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / lenSq));
  const cx = ax + vx * t;
  const cz = az + vz * t;
  const dx = px - cx;
  const dz = pz - cz;
  return dx * dx + dz * dz;
}

/** Exact nearest distance and clearance info from (x, z) to ANY trail/road */
export function getNearestPathInfo(x: number, z: number): {
  dist: number;
  halfWidth: number;
  clearanceMargin: number;
  trailId: string;
} {
  let bestDistSq = Infinity;
  let bestHw = 2.0;
  let bestId = '';

  for (let i = 0; i < GLOBAL_PATH_SEGMENTS.length; i++) {
    const s = GLOBAL_PATH_SEGMENTS[i];
    const dSq = pointToSegDistSq(x, z, s.ax, s.az, s.bx, s.bz);
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestHw = s.halfWidth;
      bestId = s.trailId;
    }
  }
  const dist = Math.sqrt(bestDistSq);
  return {
    dist,
    halfWidth: bestHw,
    clearanceMargin: dist - bestHw,
    trailId: bestId,
  };
}

/**
 * Returns TRUE if an object of radius `objectRadius` centered at `(x, z)`
 * violates ANY trail, road, or its protected safety buffer zone.
 */
export function isInsidePathClearance(
  x: number,
  z: number,
  objectRadius = 0,
  extraBuffer = DEFAULT_SAFETY_BUFFER,
): boolean {
  const pad = Math.max(0, objectRadius) + Math.max(0, extraBuffer);
  for (let i = 0; i < GLOBAL_PATH_SEGMENTS.length; i++) {
    const s = GLOBAL_PATH_SEGMENTS[i];
    const req = s.halfWidth + pad;
    // Fast AABB pre-reject
    if (x < s.minX - req || x > s.maxX + req || z < s.minZ - req || z > s.maxZ + req) {
      continue;
    }
    if (pointToSegDistSq(x, z, s.ax, s.az, s.bx, s.bz) < req * req) {
      return true;
    }
  }
  return false;
}

/**
 * Automatically relocate an environmental object `(x, z)` to the nearest valid spot
 * completely outside ALL path clearance zones (and out of the oasis lagoon).
 */
export function relocateOutsidePath(
  x: number,
  z: number,
  objectRadius = 1.0,
  extraBuffer = DEFAULT_SAFETY_BUFFER + 0.8,
  maxSearchRadius = 56,
): { x: number; z: number; moved: boolean } {
  if (!isInsidePathClearance(x, z, objectRadius, extraBuffer)) {
    return { x, z, moved: false };
  }

  for (let r = 3.5; r <= maxSearchRadius; r += 3.0) {
    const samples = 16;
    for (let i = 0; i < samples; i++) {
      const a = (i / samples) * Math.PI * 2;
      const cx = x + Math.cos(a) * r;
      const cz = z + Math.sin(a) * r;
      if (Math.hypot(cx - OASIS_POOL_CENTER.x, cz - OASIS_POOL_CENTER.z) < OASIS_POOL_CENTER.radius + objectRadius + 2.5) {
        continue;
      }
      if (!isInsidePathClearance(cx, cz, objectRadius, extraBuffer)) {
        return { x: cx, z: cz, moved: true };
      }
    }
  }
  return { x, z, moved: false };
}

/** Validate a list of solid AABBs against EVERY trail segment */
export function auditCollidersAgainstPaths(
  colliders: Array<{ id: string; minX: number; maxX: number; minZ: number; maxZ: number; solid: boolean; label?: string }>,
  minBuffer = 0.25,
): { passed: boolean; violations: Array<{ id: string; label?: string; trailId: string; dist: number; required: number }> } {
  const violations: Array<{ id: string; label?: string; trailId: string; dist: number; required: number }> = [];
  for (const c of colliders) {
    if (!c.solid) continue;
    const cx = (c.minX + c.maxX) * 0.5;
    const cz = (c.minZ + c.maxZ) * 0.5;
    const hx = (c.maxX - c.minX) * 0.5;
    const hz = (c.maxZ - c.minZ) * 0.5;
    // Test center + 4 corners for tight rectangular box accuracy
    const pts: Array<[number, number]> = [
      [cx, cz],
      [c.minX, c.minZ],
      [c.maxX, c.minZ],
      [c.minX, c.maxZ],
      [c.maxX, c.maxZ],
    ];
    for (const [px, pz] of pts) {
      const info = getNearestPathInfo(px, pz);
      const req = info.halfWidth + minBuffer;
      if (info.dist < req) {
        violations.push({
          id: c.id,
          label: c.label,
          trailId: info.trailId,
          dist: Number(info.dist.toFixed(2)),
          required: Number(req.toFixed(2)),
        });
        break;
      }
    }
    void hx;
    void hz;
  }
  return { passed: violations.length === 0, violations };
}
