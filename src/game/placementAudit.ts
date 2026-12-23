import * as THREE from 'three';
import { getTerrainHeight } from '../shared/worldData';

export interface PlacementIssue {
  name: string;
  x: number;
  y: number;
  z: number;
  terrainY: number;
  errorM: number;
  kind: 'floating' | 'buried';
  repaired: boolean;
}

export interface PlacementAuditReport {
  scanned: number;
  skippedIntentional: number;
  floatingFound: number;
  buriedFound: number;
  repairedCount: number;
  flaggedComplex: PlacementIssue[];
}

const SKIP_NAME_TOKENS = [
  'bird', 'eagle', 'vulture', 'owl', 'butterfly', 'dragonfly', 'fish',
  'flame', 'relic', 'shaft', 'smoke', 'banner', 'sign', 'lantern',
  'lotus_pad', 'water', 'star', 'sand_points', 'particle', 'restore_',
  'flying', 'canopy', 'roof', 'awning', 'bridge', 'aqueduct',
];

function isIntentionalElevated(obj: THREE.Object3D): boolean {
  const n = (obj.name || '').toLowerCase();
  for (const tok of SKIP_NAME_TOKENS) {
    if (n.includes(tok)) return true;
  }
  return Boolean(obj.userData?.isFlying || obj.userData?.allowElevated);
}

/**
 * Live world grounding & placement audit/repair tool.
 * Uses true world-space THREE.Box3 bottom vs actual getTerrainHeight(x, z),
 * safely auto-correcting grounded objects without flattening terrain or touching intentional elevated props.
 */
export function runLiveWorldPlacementAudit(
  groups: THREE.Object3D[],
  autoRepair = true,
  floatTolerance = 0.28,
  burialTolerance = -1.1,
): PlacementAuditReport {
  const box = new THREE.Box3();
  const report: PlacementAuditReport = {
    scanned: 0,
    skippedIntentional: 0,
    floatingFound: 0,
    buriedFound: 0,
    repairedCount: 0,
    flaggedComplex: [],
  };

  for (const grp of groups) {
    grp.updateMatrixWorld(true);
    for (const child of grp.children) {
      if (!child.visible) continue;
      if (isIntentionalElevated(child)) {
        report.skippedIntentional++;
        continue;
      }
      box.setFromObject(child);
      if (box.isEmpty() || !Number.isFinite(box.min.y)) continue;
      report.scanned++;

      const cx = (box.min.x + box.max.x) * 0.5;
      const cz = (box.min.z + box.max.z) * 0.5;
      const terrainY = getTerrainHeight(cx, cz);
      const err = box.min.y - terrainY;

      if (err > floatTolerance) {
        report.floatingFound++;
        const canFix = autoRepair && err < 6.0 && (box.max.y - box.min.y) < 16;
        if (canFix) {
          child.position.y -= err;
          child.updateMatrixWorld(true);
          report.repairedCount++;
        }
        if (report.flaggedComplex.length < 25) {
          report.flaggedComplex.push({
            name: child.name || child.type,
            x: Math.round(cx * 10) / 10,
            y: Math.round(box.min.y * 100) / 100,
            z: Math.round(cz * 10) / 10,
            terrainY: Math.round(terrainY * 100) / 100,
            errorM: Math.round(err * 100) / 100,
            kind: 'floating',
            repaired: canFix,
          });
        }
      } else if (err < burialTolerance) {
        report.buriedFound++;
        const span = box.max.y - box.min.y;
        const canFix = autoRepair && span < 8.5 && err > -4.0;
        if (canFix) {
          child.position.y -= err + 0.08;
          child.updateMatrixWorld(true);
          report.repairedCount++;
        }
        if (report.flaggedComplex.length < 25) {
          report.flaggedComplex.push({
            name: child.name || child.type,
            x: Math.round(cx * 10) / 10,
            y: Math.round(box.min.y * 100) / 100,
            z: Math.round(cz * 10) / 10,
            terrainY: Math.round(terrainY * 100) / 100,
            errorM: Math.round(err * 100) / 100,
            kind: 'buried',
            repaired: canFix,
          });
        }
      }
    }
  }
  return report;
}
