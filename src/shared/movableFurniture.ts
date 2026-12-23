import { getTerrainHeight } from './worldData';

export type FurnitureKind =
  | 'chair'
  | 'table'
  | 'bench'
  | 'stool'
  | 'crate'
  | 'barrel'
  | 'pot'
  | 'basket'
  | 'storage_box';

export interface MovableFurnitureState {
  id: string;
  kind: FurnitureKind;
  label: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  massKg: number;
  width: number;
  height: number;
  depth: number;
  colorHex: string;
}

export const INITIAL_MOVABLE_FURNITURE: MovableFurnitureState[] = [
  // Bazaar plaza seating & props (clear of main road x in [-3.2, 3.2] and doorways!)
  { id: 'furn_chair_1', kind: 'chair', label: 'Carved Wooden Chair', x: -7.6, y: 0, z: 12.8, rotY: 0.4, massKg: 7, width: 0.65, height: 0.92, depth: 0.65, colorHex: '#7d5232' },
  { id: 'furn_chair_2', kind: 'chair', label: 'Carved Wooden Chair', x: -6.4, y: 0, z: 13.6, rotY: -1.1, massKg: 7, width: 0.65, height: 0.92, depth: 0.65, colorHex: '#7d5232' },
  { id: 'furn_table_1', kind: 'table', label: 'Low Bazaar Tea Table', x: -7.2, y: 0, z: 13.8, rotY: 0.12, massKg: 14, width: 1.2, height: 0.68, depth: 0.85, colorHex: '#6b4429' },
  { id: 'furn_bench_1', kind: 'bench', label: 'Oasis Plaza Bench', x: 7.4, y: 0, z: 14.2, rotY: -0.25, massKg: 18, width: 1.75, height: 0.56, depth: 0.55, colorHex: '#70492b' },
  { id: 'furn_stool_1', kind: 'stool', label: 'Merchant Stool', x: 8.6, y: 0, z: 11.4, rotY: 0.5, massKg: 4, width: 0.48, height: 0.48, depth: 0.48, colorHex: '#875934' },
  { id: 'furn_crate_1', kind: 'crate', label: 'Spice Supply Crate', x: 11.2, y: 0, z: 6.2, rotY: 0.3, massKg: 20, width: 0.86, height: 0.82, depth: 0.86, colorHex: '#8b623c' },
  { id: 'furn_barrel_1', kind: 'barrel', label: 'Oak Water Barrel', x: -11.4, y: 0, z: 6.8, rotY: 0, massKg: 22, width: 0.72, height: 0.95, depth: 0.72, colorHex: '#6a4224' },
  { id: 'furn_pot_1', kind: 'pot', label: 'Painted Clay Pot', x: -9.8, y: 0, z: 18.2, rotY: 0, massKg: 6, width: 0.52, height: 0.68, depth: 0.52, colorHex: '#b96942' },
  { id: 'furn_basket_1', kind: 'basket', label: 'Woven Date Basket', x: 9.6, y: 0, z: 18.6, rotY: 0.8, massKg: 5, width: 0.62, height: 0.44, depth: 0.62, colorHex: '#c49d56' },
  { id: 'furn_box_1', kind: 'storage_box', label: 'Brass-Strapped Chest', x: -13.2, y: 0, z: 22.8, rotY: 0.18, massKg: 26, width: 1.05, height: 0.62, depth: 0.62, colorHex: '#5e3c23' },
  // Camel Stable movable props
  { id: 'furn_stable_stool', kind: 'stool', label: 'Stable Groom Stool', x: 41.2, y: 0, z: -2.4, rotY: 0.9, massKg: 4, width: 0.48, height: 0.48, depth: 0.48, colorHex: '#7d5232' },
  { id: 'furn_stable_crate', kind: 'crate', label: 'Feed Grain Crate', x: 41.6, y: 0, z: 4.8, rotY: 0.15, massKg: 19, width: 0.82, height: 0.78, depth: 0.82, colorHex: '#946a3f' },
  { id: 'furn_stable_bucket', kind: 'barrel', label: 'Oat Storage Barrel', x: 41.2, y: 0, z: 7.4, rotY: 0, massKg: 21, width: 0.68, height: 0.88, depth: 0.68, colorHex: '#6c4427' },
  { id: 'furn_stable_bench', kind: 'bench', label: 'Tack Room Bench', x: 42.4, y: 0, z: -4.2, rotY: 0, massKg: 16, width: 1.5, height: 0.52, depth: 0.5, colorHex: '#784e2e' },
];

export function loadMovableFurnitureState(key = 'da_furniture_v1'): MovableFurnitureState[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return INITIAL_MOVABLE_FURNITURE.map((f) => ({ ...f, y: getTerrainHeight(f.x, f.z) }));
    const saved = JSON.parse(raw) as Record<string, { x: number; y: number; z: number; rotY: number }>;
    return INITIAL_MOVABLE_FURNITURE.map((f) => {
      const ov = saved[f.id];
      if (ov && Number.isFinite(ov.x) && Number.isFinite(ov.z)) {
        return { ...f, x: ov.x, y: Number.isFinite(ov.y) ? ov.y : getTerrainHeight(ov.x, ov.z), z: ov.z, rotY: ov.rotY || 0 };
      }
      return { ...f, y: getTerrainHeight(f.x, f.z) };
    });
  } catch {
    return INITIAL_MOVABLE_FURNITURE.map((f) => ({ ...f, y: getTerrainHeight(f.x, f.z) }));
  }
}

export function saveMovableFurnitureState(items: MovableFurnitureState[], key = 'da_furniture_v1'): void {
  try {
    const map: Record<string, { x: number; y: number; z: number; rotY: number }> = {};
    for (const f of items) {
      map[f.id] = { x: Number(f.x.toFixed(3)), y: Number(f.y.toFixed(3)), z: Number(f.z.toFixed(3)), rotY: Number(f.rotY.toFixed(3)) };
    }
    localStorage.setItem(key, JSON.stringify(map));
  } catch {
    // Ignore quota errors
  }
}
