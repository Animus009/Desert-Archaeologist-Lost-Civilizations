import type { BuildingTypeDef, PlacedBuilding } from './types';

export type ModularBuildCategory =
  | 'floors'
  | 'triangular'
  | 'walls'
  | 'roofs'
  | 'pillars'
  | 'stairs'
  | 'openings'
  | 'fences'
  | 'platforms'
  | 'decorations';

export type ModularShape =
  | 'square'
  | 'rect'
  | 'tri_equilateral'
  | 'tri_half_square'
  | 'tri_right'
  | 'tri_long'
  | 'tri_narrow'
  | 'diagonal'
  | 'pentagon'
  | 'hexagon'
  | 'octagon'
  | 'circle'
  | 'wall_rect'
  | 'wall_tri'
  | 'wall_slope'
  | 'wall_corner'
  | 'wall_window'
  | 'wall_doorframe'
  | 'roof_flat'
  | 'roof_tri'
  | 'roof_slope'
  | 'roof_gable'
  | 'roof_corner'
  | 'roof_pyramid'
  | 'pillar'
  | 'beam'
  | 'stair'
  | 'ladder'
  | 'railing'
  | 'fence'
  | 'gate'
  | 'balcony'
  | 'bridge'
  | 'trim'
  | 'room_storage';

export type SnapMode = 'auto' | 'grid' | 'free' | 'precision';

export type BuildMaterialId =
  | 'wood'
  | 'stone'
  | 'mudbrick'
  | 'clay'
  | 'sandstone'
  | 'metal'
  | 'reinforced'
  | 'palmwood';

export interface BuildMaterialDef {
  id: BuildMaterialId;
  name: string;
  colorHex: string;
  hpMult: number;
  costMult: number;
  roughness: number;
  metalness: number;
  baseMaterial: BuildingTypeDef['material'];
}

export const BUILD_MATERIALS: BuildMaterialDef[] = [
  { id: 'palmwood', name: 'Palm Wood', colorHex: '#8d653d', hpMult: 0.9, costMult: 0.85, roughness: 0.88, metalness: 0.02, baseMaterial: 'wood' },
  { id: 'wood', name: 'Cedar Wood', colorHex: '#734a28', hpMult: 1.0, costMult: 1.0, roughness: 0.78, metalness: 0.04, baseMaterial: 'wood' },
  { id: 'clay', name: 'Baked Clay', colorHex: '#b36b46', hpMult: 1.15, costMult: 1.05, roughness: 0.92, metalness: 0.02, baseMaterial: 'mudbrick' },
  { id: 'mudbrick', name: 'Mud Brick', colorHex: '#a57c53', hpMult: 1.35, costMult: 1.15, roughness: 0.94, metalness: 0.02, baseMaterial: 'mudbrick' },
  { id: 'sandstone', name: 'Sandstone', colorHex: '#c8a673', hpMult: 1.8, costMult: 1.4, roughness: 0.82, metalness: 0.04, baseMaterial: 'sandstone' },
  { id: 'stone', name: 'Quarried Stone', colorHex: '#7e7971', hpMult: 2.3, costMult: 1.75, roughness: 0.86, metalness: 0.06, baseMaterial: 'reinforced' },
  { id: 'metal', name: 'Forged Metal', colorHex: '#434b57', hpMult: 3.0, costMult: 2.25, roughness: 0.34, metalness: 0.85, baseMaterial: 'metal' },
  { id: 'reinforced', name: 'Reinforced Citadel', colorHex: '#595f6b', hpMult: 3.8, costMult: 2.8, roughness: 0.48, metalness: 0.58, baseMaterial: 'reinforced' },
];

export const BUILD_MATERIAL_MAP: Record<string, BuildMaterialDef> = Object.fromEntries(
  BUILD_MATERIALS.map((m) => [m.id, m]),
);

export const MODULAR_CATEGORIES: Array<{ id: ModularBuildCategory; label: string }> = [
  { id: 'floors', label: 'Foundations & Floors' },
  { id: 'triangular', label: 'Triangular Pieces' },
  { id: 'walls', label: 'Walls' },
  { id: 'roofs', label: 'Roofs' },
  { id: 'pillars', label: 'Pillars & Supports' },
  { id: 'stairs', label: 'Stairs & Ladders' },
  { id: 'openings', label: 'Doors & Windows' },
  { id: 'fences', label: 'Fences & Gates' },
  { id: 'platforms', label: 'Platforms & Bridges' },
  { id: 'decorations', label: 'Decorations' },
];

export interface ModularPieceMeta {
  id: string;
  shape: ModularShape;
  uiCategory: ModularBuildCategory;
  allowVerticalTilt?: boolean;
  snapKind: 'floor' | 'wall' | 'roof' | 'pillar' | 'stair' | 'prop';
  /** Local snap attachment edge vectors (x, z) relative to piece pivot at bottom-center */
  snapEdges: Array<{ lx: number; lz: number; nx: number; nz: number }>;
  /** 2D SVG path for crisp Build Menu silhouette preview (viewBox 0 0 60 60) */
  svgPath: string;
}

function makePiece(
  id: string,
  name: string,
  uiCategory: ModularBuildCategory,
  shape: ModularShape,
  w: number,
  h: number,
  d: number,
  costGold: number,
  durability: number,
  material: BuildingTypeDef['material'],
  snapKind: ModularPieceMeta['snapKind'],
  svgPath: string,
  extra: Partial<BuildingTypeDef> = {},
  allowVerticalTilt = false,
): { def: BuildingTypeDef; meta: ModularPieceMeta } {
  const hw = w * 0.5;
  const hd = d * 0.5;
  let snapEdges: ModularPieceMeta['snapEdges'] = [
    { lx: 0, lz: -hd, nx: 0, nz: -1 },
    { lx: 0, lz: hd, nx: 0, nz: 1 },
    { lx: -hw, lz: 0, nx: -1, nz: 0 },
    { lx: hw, lz: 0, nx: 1, nz: 0 },
  ];

  if (shape === 'tri_equilateral') {
    const triH = (Math.sqrt(3) / 2) * w;
    snapEdges = [
      { lx: 0, lz: -triH / 3, nx: 0, nz: -1 },
      { lx: w * 0.25, lz: triH / 6, nx: 0.866, nz: 0.5 },
      { lx: -w * 0.25, lz: triH / 6, nx: -0.866, nz: 0.5 },
    ];
  } else if (shape === 'tri_half_square' || shape === 'tri_right' || shape === 'tri_long' || shape === 'tri_narrow') {
    snapEdges = [
      { lx: 0, lz: hd, nx: 0, nz: 1 },
      { lx: -hw, lz: 0, nx: -1, nz: 0 },
      { lx: 0, lz: 0, nx: 0.707, nz: -0.707 },
    ];
  } else if (shape === 'hexagon') {
    snapEdges = Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const r = hw * 0.866;
      return { lx: Math.cos(a) * r, lz: Math.sin(a) * r, nx: Math.cos(a), nz: Math.sin(a) };
    });
  } else if (shape === 'pentagon') {
    snapEdges = Array.from({ length: 5 }, (_, i) => {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      const r = hw * 0.81;
      return { lx: Math.cos(a) * r, lz: Math.sin(a) * r, nx: Math.cos(a), nz: Math.sin(a) };
    });
  } else if (shape === 'octagon') {
    snapEdges = Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2;
      const r = hw * 0.92;
      return { lx: Math.cos(a) * r, lz: Math.sin(a) * r, nx: Math.cos(a), nz: Math.sin(a) };
    });
  }

  const buildingCat: BuildingTypeDef['category'] =
    snapKind === 'floor' ? 'foundation'
      : snapKind === 'wall' ? 'wall'
        : snapKind === 'roof' ? 'roof'
          : snapKind === 'stair' ? 'structure'
            : extra.isDoor ? 'opening'
              : uiCategory === 'decorations' ? 'utility'
                : 'structure';

  return {
    def: {
      id,
      name,
      category: buildingCat,
      tier: durability >= 1200 ? 4 : durability >= 600 ? 3 : durability >= 280 ? 2 : 1,
      width: w,
      height: h,
      depth: d,
      costGold,
      durability,
      material,
      solid: true,
      isFloor: snapKind === 'floor',
      isRoof: snapKind === 'roof',
      isStairs: snapKind === 'stair',
      description: `${name} (${w}×${d}×${h}m modular piece)`,
      ...extra,
    },
    meta: { id, shape, uiCategory, allowVerticalTilt, snapKind, snapEdges, svgPath },
  };
}

const RAW_MODULAR_PIECES = [
  // ── Floors & Foundations (15 non-triangle + 5 triangle below = 20 floor shapes!) ──
  makePiece('mod_flr_sq', 'Square Floor', 'floors', 'square', 4, 0.28, 4, 26, 220, 'sandstone', 'floor', 'M10 10 H50 V50 H10 Z'),
  makePiece('mod_flr_rect', 'Rectangular Floor', 'floors', 'rect', 6, 0.28, 3, 32, 260, 'wood', 'floor', 'M6 18 H54 V42 H6 Z'),
  makePiece('mod_flr_sm', 'Small Square Floor', 'floors', 'square', 2, 0.24, 2, 14, 150, 'wood', 'floor', 'M18 18 H42 V42 H18 Z'),
  makePiece('mod_flr_lg', 'Large Square Floor', 'floors', 'square', 6, 0.36, 6, 56, 480, 'sandstone', 'floor', 'M5 5 H55 V55 H5 Z'),
  makePiece('mod_flr_diag', 'Diagonal Floor', 'floors', 'diagonal', 4, 0.28, 4, 28, 220, 'sandstone', 'floor', 'M30 6 L54 30 L30 54 L6 30 Z'),
  makePiece('mod_flr_pent', 'Pentagon Floor', 'floors', 'pentagon', 4.4, 0.3, 4.4, 42, 310, 'sandstone', 'floor', 'M30 6 L54 24 L45 52 H15 L6 24 Z'),
  makePiece('mod_flr_hex', 'Hexagon Floor', 'floors', 'hexagon', 4.6, 0.3, 4.6, 48, 340, 'marble', 'floor', 'M18 8 H42 L54 30 L42 52 H18 L6 30 Z'),
  makePiece('mod_flr_oct', 'Octagon Floor', 'floors', 'octagon', 4.8, 0.32, 4.8, 58, 420, 'marble', 'floor', 'M20 7 H40 L53 20 V40 L40 53 H20 L7 40 V20 Z'),
  makePiece('mod_flr_circ', 'Circular Modular Floor', 'floors', 'circle', 4.8, 0.3, 4.8, 62, 380, 'marble', 'floor', 'M30 8 A22 22 0 1 0 30 52 A22 22 0 1 0 30 8 Z'),
  makePiece('mod_flr_stone', 'Stone Floor', 'floors', 'square', 4, 0.32, 4, 44, 520, 'sandstone', 'floor', 'M10 10 H50 V50 H10 Z M10 30 H50 M30 10 V50'),
  makePiece('mod_flr_mud', 'Mud Floor', 'floors', 'square', 4, 0.28, 4, 20, 190, 'mudbrick', 'floor', 'M10 10 H50 V50 H10 Z'),
  makePiece('mod_flr_metal', 'Metal Floor', 'floors', 'square', 4, 0.28, 4, 92, 950, 'metal', 'floor', 'M10 10 H50 V50 H10 Z M18 18 H42 V42 H18 Z'),
  makePiece('mod_flr_reinf', 'Reinforced Floor', 'floors', 'square', 4, 0.38, 4, 130, 1450, 'reinforced', 'floor', 'M8 8 H52 V52 H8 Z M8 8 L52 52 M52 8 L8 52'),
  makePiece('mod_fnd_heavy', 'Deep Foundation Slab', 'floors', 'square', 4, 0.85, 4, 52, 680, 'sandstone', 'floor', 'M10 14 H50 V48 H10 Z M10 26 H50'),

  // ── Triangular Pieces (Floors + Walls + Roofs!) ──
  makePiece('mod_tri_eq', 'Equilateral Triangle Floor', 'triangular', 'tri_equilateral', 4, 0.28, 3.46, 22, 210, 'wood', 'floor', 'M30 8 L52 48 H8 Z'),
  makePiece('mod_tri_half', 'Half-Square Triangle Floor', 'triangular', 'tri_half_square', 4, 0.28, 4, 22, 210, 'sandstone', 'floor', 'M10 10 L50 50 H10 Z'),
  makePiece('mod_tri_right', 'Right Triangle Floor', 'triangular', 'tri_right', 4, 0.28, 4, 22, 220, 'mudbrick', 'floor', 'M10 50 V10 L50 50 Z'),
  makePiece('mod_tri_long', 'Long Triangle Floor', 'triangular', 'tri_long', 6, 0.28, 2.8, 26, 230, 'wood', 'floor', 'M6 46 V14 L54 46 Z'),
  makePiece('mod_tri_narrow', 'Narrow Triangle Floor', 'triangular', 'tri_narrow', 2.4, 0.28, 4.8, 18, 190, 'sandstone', 'floor', 'M18 52 V8 L42 52 Z'),
  makePiece('mod_wl_tri', 'Triangular Gable Wall', 'triangular', 'wall_tri', 4, 3.0, 0.36, 26, 260, 'mudbrick', 'wall', 'M10 48 L30 12 L50 48 Z', {}, true),
  makePiece('mod_rf_tri', 'Triangular Roof Panel', 'triangular', 'roof_tri', 4.2, 0.3, 3.65, 28, 260, 'wood', 'roof', 'M30 8 L52 48 H8 Z', {}, true),

  // ── Walls (15 distinct elements) ──
  makePiece('mod_wl_sq', 'Square Wall', 'walls', 'wall_rect', 4, 3.2, 0.36, 28, 280, 'sandstone', 'wall', 'M10 10 H50 V50 H10 Z'),
  makePiece('mod_wl_half', 'Half Wall', 'walls', 'wall_rect', 4, 1.55, 0.34, 18, 220, 'mudbrick', 'wall', 'M10 26 H50 V50 H10 Z'),
  makePiece('mod_wl_tall', 'Tall Wall', 'walls', 'wall_rect', 4, 4.8, 0.4, 44, 420, 'sandstone', 'wall', 'M14 6 H46 V54 H14 Z'),
  makePiece('mod_wl_short', 'Short Wall', 'walls', 'wall_rect', 4, 0.9, 0.32, 12, 160, 'mudbrick', 'wall', 'M10 34 H50 V50 H10 Z'),
  makePiece('mod_wl_diag', 'Diagonal Wall', 'walls', 'wall_rect', 5.65, 3.2, 0.36, 36, 320, 'sandstone', 'wall', 'M8 46 L46 8 L52 14 L14 52 Z'),
  makePiece('mod_wl_slope', 'Sloped Wall', 'walls', 'wall_slope', 4, 3.2, 0.36, 30, 290, 'sandstone', 'wall', 'M10 50 V10 L50 32 V50 Z', {}, true),
  makePiece('mod_wl_corner', 'Corner L-Wall', 'walls', 'wall_corner', 2.4, 3.2, 2.4, 38, 360, 'sandstone', 'wall', 'M12 12 H48 V24 H24 V48 H12 Z'),
  makePiece('mod_wl_win', 'Window Wall', 'walls', 'wall_window', 4, 3.2, 0.36, 36, 260, 'sandstone', 'wall', 'M10 10 H50 V50 H10 Z M22 22 H38 V38 H22 Z'),
  makePiece('mod_wl_door', 'Door-Frame Wall', 'walls', 'wall_doorframe', 4, 3.2, 0.36, 34, 290, 'mudbrick', 'wall', 'M10 10 H50 V50 H36 V26 H24 V50 H10 Z'),
  makePiece('mod_wl_reinf', 'Reinforced Wall', 'walls', 'wall_rect', 4, 3.4, 0.52, 98, 1250, 'reinforced', 'wall', 'M8 8 H52 V52 H8 Z M16 16 H44 V44 H16 Z'),
  makePiece('mod_wl_mud', 'Mud-Brick Wall', 'walls', 'wall_rect', 4, 3.2, 0.42, 24, 240, 'mudbrick', 'wall', 'M10 12 H50 V48 H10 Z M10 24 H50 M10 36 H50'),
  makePiece('mod_wl_wood', 'Wooden Wall', 'walls', 'wall_rect', 4, 3.2, 0.28, 20, 180, 'wood', 'wall', 'M10 12 H50 V48 H10 Z M20 12 V48 M30 12 V48 M40 12 V48'),
  makePiece('mod_wl_stone', 'Stone Wall', 'walls', 'wall_rect', 4, 3.2, 0.46, 54, 680, 'sandstone', 'wall', 'M10 10 H50 V50 H10 Z M30 10 V30 M10 30 H50'),
  makePiece('mod_wl_metal', 'Metal Wall', 'walls', 'wall_rect', 4, 3.2, 0.34, 110, 1380, 'metal', 'wall', 'M10 10 H50 V50 H10 Z M16 10 V50 M44 10 V50'),

  // ── Roofs (12 distinct elements) ──
  makePiece('mod_rf_flat', 'Flat Roof', 'roofs', 'roof_flat', 4.2, 0.28, 4.2, 28, 250, 'sandstone', 'roof', 'M8 22 H52 V38 H8 Z'),
  makePiece('mod_rf_slope', 'Sloped Roof', 'roofs', 'roof_slope', 4.2, 1.5, 4.2, 34, 280, 'wood', 'roof', 'M8 44 L52 16 V44 Z', {}, true),
  makePiece('mod_rf_gable', 'Double-Sloped Roof', 'roofs', 'roof_gable', 4.4, 2.0, 4.4, 48, 360, 'wood', 'roof', 'M6 42 L30 14 L54 42 Z', {}, true),
  makePiece('mod_rf_corner', 'Corner Roof Piece', 'roofs', 'roof_corner', 4.2, 1.6, 4.2, 42, 320, 'sandstone', 'roof', 'M10 46 L10 14 L46 46 Z', {}, true),
  makePiece('mod_rf_pyramid', 'Pyramid Roof', 'roofs', 'roof_pyramid', 4.4, 2.2, 4.4, 64, 480, 'sandstone', 'roof', 'M30 8 L54 46 H6 Z M30 8 V46'),
  makePiece('mod_rf_wood', 'Wooden Roof', 'roofs', 'roof_flat', 4.2, 0.24, 4.2, 22, 180, 'wood', 'roof', 'M8 22 H52 V36 H8 Z M8 29 H52'),
  makePiece('mod_rf_mud', 'Mud Roof', 'roofs', 'roof_flat', 4.2, 0.34, 4.2, 24, 260, 'mudbrick', 'roof', 'M8 20 H52 V40 H8 Z'),
  makePiece('mod_rf_metal', 'Metal Roof', 'roofs', 'roof_flat', 4.2, 0.24, 4.2, 86, 1100, 'metal', 'roof', 'M8 22 H52 V36 H8 Z'),
  makePiece('mod_rf_support', 'Roof Support Truss', 'roofs', 'beam', 4.0, 1.2, 0.35, 22, 290, 'wood', 'roof', 'M8 42 L30 14 L52 42 Z'),
  makePiece('mod_rf_beam', 'Roof Cross Beam', 'roofs', 'beam', 4.2, 0.32, 0.32, 16, 260, 'wood', 'roof', 'M6 26 H54 V34 H6 Z', {}, true),
  makePiece('mod_rf_trim', 'Roof Eave Trim', 'roofs', 'trim', 4.3, 0.28, 0.38, 14, 180, 'sandstone', 'roof', 'M6 24 H54 V36 H6 Z'),

  // ── Pillars & Supports ──
  makePiece('mod_pil_wood', 'Wooden Pillar', 'pillars', 'pillar', 0.48, 3.2, 0.48, 14, 220, 'wood', 'pillar', 'M24 8 H36 V52 H24 Z'),
  makePiece('mod_pil_stone', 'Stone Pillar', 'pillars', 'pillar', 0.56, 3.2, 0.56, 28, 620, 'sandstone', 'pillar', 'M22 8 H38 V52 H22 Z M18 8 H42 M18 52 H42'),
  makePiece('mod_pil_mud', 'Mud-Brick Pillar', 'pillars', 'pillar', 0.62, 3.2, 0.62, 20, 380, 'mudbrick', 'pillar', 'M21 8 H39 V52 H21 Z'),
  makePiece('mod_sup_beam', 'Structural Support Beam', 'pillars', 'beam', 4.0, 0.35, 0.35, 18, 360, 'wood', 'pillar', 'M6 24 H54 V36 H6 Z', {}, true),

  // ── Stairs & Ladders ──
  makePiece('mod_st_mod', 'Modular Staircase', 'stairs', 'stair', 2.2, 3.2, 4.0, 42, 280, 'wood', 'stair', 'M10 50 V38 H22 V26 H34 V14 H50 V50 Z'),
  makePiece('mod_lad_mod', 'Timber Ladder', 'stairs', 'ladder', 0.9, 3.4, 0.26, 18, 150, 'wood', 'stair', 'M20 8 V52 M40 8 V52 M20 18 H40 M20 30 H40 M20 42 H40'),

  // ── Doors & Windows ──
  makePiece('mod_dr_mod', 'Modular Timber Door', 'openings', 'wall_doorframe', 1.8, 2.5, 0.3, 30, 260, 'wood', 'wall', 'M18 8 H42 V52 H18 Z M36 30 A2 2 0 1 0 36 30.1', { isDoor: true }),
  makePiece('mod_wn_mod', 'Modular Glass Window', 'openings', 'wall_window', 2.0, 1.5, 0.26, 26, 180, 'glass', 'wall', 'M12 14 H48 V46 H12 Z M30 14 V46 M12 30 H48'),

  // ── Fences & Gates ──
  makePiece('mod_rail_mod', 'Safety Railing', 'fences', 'railing', 4.0, 1.05, 0.18, 14, 160, 'wood', 'wall', 'M8 24 H52 M12 24 V50 M24 24 V50 M36 24 V50 M48 24 V50'),
  makePiece('mod_fence_mod', 'Perimeter Fence', 'fences', 'fence', 4.0, 1.4, 0.22, 18, 220, 'wood', 'wall', 'M8 20 H52 M8 38 H52 M14 14 V52 M30 14 V52 M46 14 V52'),
  makePiece('mod_gate_mod', 'Swing Compound Gate', 'fences', 'gate', 3.6, 2.4, 0.3, 48, 380, 'metal', 'wall', 'M10 14 H50 V50 H10 Z M30 14 V50', { isDoor: true }),

  // ── Platforms & Bridges ──
  makePiece('mod_plat_wood', 'Wooden Platform', 'platforms', 'square', 4.0, 0.45, 4.0, 32, 240, 'wood', 'floor', 'M8 16 H52 V28 H8 Z M14 28 V48 M46 28 V48'),
  makePiece('mod_plat_raised', 'Raised Platform', 'platforms', 'square', 4.0, 1.4, 4.0, 48, 340, 'wood', 'floor', 'M8 14 H52 V24 H8 Z M12 24 V52 M48 24 V52'),
  makePiece('mod_balc_mod', 'Cantilever Balcony', 'platforms', 'balcony', 4.0, 1.15, 2.0, 56, 360, 'sandstone', 'floor', 'M8 30 H52 V44 H8 Z M8 18 H52 M16 18 V30 M30 18 V30 M44 18 V30'),
  makePiece('mod_br_mod', 'Modular Bridge Deck', 'platforms', 'bridge', 3.4, 0.55, 6.0, 68, 480, 'wood', 'floor', 'M12 10 H48 V50 H12 Z M12 22 H48 M12 34 H48'),

  // ── Decorations & Storage ──
  makePiece('mod_dec_beam', 'Decorative Carved Beam', 'decorations', 'trim', 3.8, 0.3, 0.3, 18, 220, 'wood', 'prop', 'M6 25 H54 V35 H6 Z', {}, true),
  makePiece('mod_dec_wall', 'Wall Relief Medallion', 'decorations', 'trim', 1.4, 1.4, 0.16, 26, 160, 'sandstone', 'prop', 'M30 12 L48 30 L30 48 L12 30 Z'),
  makePiece('mod_room_stor', 'Modular Storage Room', 'decorations', 'room_storage', 4.4, 3.2, 4.0, 185, 760, 'mudbrick', 'prop', 'M10 14 H50 V50 H10 Z M24 50 V34 H36 V50'),
];

export const MODULAR_BUILDING_TYPES: BuildingTypeDef[] = RAW_MODULAR_PIECES.map((p) => p.def);
export const MODULAR_META_LIST: ModularPieceMeta[] = RAW_MODULAR_PIECES.map((p) => p.meta);
export const MODULAR_META_MAP: Record<string, ModularPieceMeta> = Object.fromEntries(
  MODULAR_META_LIST.map((m) => [m.id, m]),
);

/** Transform a local (lx, lz) point around Y by rotY */
function rotateLocalXZ(lx: number, lz: number, rotY: number): { x: number; z: number } {
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  return { x: lx * c + lz * s, z: -lx * s + lz * c };
}

/**
 * Intelligent edge-snap solver linking triangles to triangles, triangles to squares,
 * squares to squares, walls to floor edges, and roofs onto wall tops with zero gaps.
 */
export function computeSmartSnap(
  typeId: string,
  rawX: number,
  rawY: number,
  rawZ: number,
  rotY: number,
  snapMode: SnapMode,
  existing: PlacedBuilding[],
): { x: number; y: number; z: number; snapped: boolean; snapLabel?: string } {
  if (snapMode === 'free') {
    return { x: rawX, y: rawY, z: rawZ, snapped: false };
  }
  if (snapMode === 'precision') {
    return {
      x: Math.round(rawX * 10) / 10,
      y: Math.round(rawY * 10) / 10,
      z: Math.round(rawZ * 10) / 10,
      snapped: false,
    };
  }

  const gridStep = snapMode === 'grid' ? 1.0 : 0.5;
  const gx = Math.round(rawX / gridStep) * gridStep;
  const gz = Math.round(rawZ / gridStep) * gridStep;
  if (snapMode === 'grid') {
    return { x: gx, y: rawY, z: gz, snapped: true, snapLabel: 'Grid 1m' };
  }

  // 'auto': search nearby placed floors/walls for compatible edge sockets
  const myMeta = MODULAR_META_MAP[typeId];
  if (!myMeta) {
    return { x: gx, y: rawY, z: gz, snapped: false };
  }

  let bestDist = 2.6;
  let best: { x: number; y: number; z: number; snapped: boolean; snapLabel?: string } = {
    x: gx,
    y: rawY,
    z: gz,
    snapped: false,
  };

  for (let i = 0; i < existing.length; i++) {
    const b = existing[i];
    const dist = Math.hypot(b.x - rawX, b.z - rawZ);
    if (dist > 9.5) continue;

    const otherMeta = MODULAR_META_MAP[b.typeId];
    const otherEdges = otherMeta?.snapEdges ?? [
      { lx: 0, lz: -2, nx: 0, nz: -1 },
      { lx: 0, lz: 2, nx: 0, nz: 1 },
      { lx: -2, lz: 0, nx: -1, nz: 0 },
      { lx: 2, lz: 0, nx: 1, nz: 0 },
    ];

    for (const oe of otherEdges) {
      const worldOffset = rotateLocalXZ(oe.lx, oe.lz, b.rotY);
      const sockX = b.x + worldOffset.x;
      const sockZ = b.z + worldOffset.z;
      const dSock = Math.hypot(sockX - rawX, sockZ - rawZ);

      if (myMeta.snapKind === 'wall' && (!otherMeta || otherMeta.snapKind === 'floor')) {
        if (dSock < bestDist) {
          bestDist = dSock;
          best = { x: sockX, y: b.y + 0.25, z: sockZ, snapped: true, snapLabel: 'Edge → Wall' };
        }
      } else if (myMeta.snapKind === 'roof' && otherMeta?.snapKind === 'wall') {
        const dTop = Math.hypot(b.x - rawX, b.z - rawZ);
        if (dTop < bestDist) {
          bestDist = dTop;
          best = { x: b.x, y: b.y + 3.2, z: b.z, snapped: true, snapLabel: 'Wall Top → Roof' };
        }
      } else if (myMeta.snapKind === 'floor' && (!otherMeta || otherMeta.snapKind === 'floor')) {
        // Snap compatible floor edge directly opposite our own edge socket
        const outDir = rotateLocalXZ(oe.nx, oe.nz, b.rotY);
        const reach = Math.hypot(myMeta.snapEdges[0]?.lx ?? 0, myMeta.snapEdges[0]?.lz ?? 2);
        const cx = sockX + outDir.x * reach;
        const cz = sockZ + outDir.z * reach;
        const dCand = Math.hypot(cx - rawX, cz - rawZ);
        if (dCand < bestDist) {
          bestDist = dCand;
          best = { x: cx, y: b.y, z: cz, snapped: true, snapLabel: 'Floor ↔ Floor' };
        }
      } else if (myMeta.snapKind === 'pillar') {
        if (dSock < bestDist) {
          bestDist = dSock;
          best = { x: sockX, y: b.y, z: sockZ, snapped: true, snapLabel: 'Corner → Pillar' };
        }
      }
    }
  }

  return best;
}
