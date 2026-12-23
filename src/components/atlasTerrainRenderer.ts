import {
  GLOBAL_MOUNTAIN_RANGES,
  MOUNTAIN_VALLEY_LOCATIONS,
} from '../shared/mountainsAndValleys';
import {
  fbm2D,
  getRegionAt,
  getTerrainHeight,
  OASIS_POOL_CENTER,
  REGIONS,
  WORLD_SIZE,
} from '../shared/worldData';

/** Parse hex color into [r, g, b] 0..255 */
function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function clampByte(n: number): number {
  return n < 0 ? 0 : n > 255 ? 255 : Math.round(n);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Precomputed oriented ridge capsules for every real Global Mountain Range */
interface OrientedRidge {
  x: number;
  z: number;
  ux: number;
  uz: number;
  halfLen: number;
  halfWidth: number;
  peakBoost: number;
  seed: number;
  isDark: boolean;
  isRed: boolean;
}

const ORIENTED_RIDGES: OrientedRidge[] = GLOBAL_MOUNTAIN_RANGES.map((mr, i) => {
  // Deterministic orientation tangential-to-radial with organic drift matching world scatter
  const baseAngle = Math.atan2(mr.z, mr.x) + Math.PI * 0.35 + ((i * 1.17) % 1.4) - 0.7;
  const halfLen = Math.max(1500, mr.lengthKm * 235);
  const halfWidth = Math.max(900, halfLen * 0.34);
  return {
    x: mr.x,
    z: mr.z,
    ux: Math.cos(baseAngle),
    uz: Math.sin(baseAngle),
    halfLen,
    halfWidth,
    peakBoost: Math.max(18, mr.peakHeightM * 0.014),
    seed: 500 + i * 29,
    isDark: mr.formation === 'dark_granite',
    isRed: mr.formation === 'red_sandstone' || mr.formation === 'isolated_mesa',
  };
});

/**
 * Sample realistic elevation strictly from real world terrain height plus
 * oriented continuous ridge formations matching every Global Mountain Range
 * and playable inner Mountain & Valley landmark.
 */
function sampleAtlasElevation(wx: number, wz: number): {
  elev: number;
  ridgeFactor: number;
  duneShade: number;
  isValleyLush: boolean;
  isWater: boolean;
  isRiverBank: boolean;
  isDarkRock: boolean;
  isRedRock: boolean;
} {
  let elev = getTerrainHeight(wx, wz);
  const reg = getRegionAt(wx, wz);

  let mountainBoost = 0;
  let isDarkRock = reg.id === 'obsidian_mountains';
  let isRedRock = reg.id === 'crimson_canyon';

  // Continuous elongated ridge chains for all 24 real Global Mountain Ranges
  for (let i = 0; i < ORIENTED_RIDGES.length; i++) {
    const r = ORIENTED_RIDGES[i];
    const dx = wx - r.x;
    const dz = wz - r.z;
    // Project onto ridge spine and perpendicular slope
    const along = dx * r.ux + dz * r.uz;
    const perp = -dx * r.uz + dz * r.ux;
    const clampedAlong = Math.max(-r.halfLen, Math.min(r.halfLen, along));
    const endDist = Math.abs(along - clampedAlong);
    // Gentle organic S-bend along mountain spine
    const bend = Math.sin(along * 0.00055 + r.seed) * r.halfWidth * 0.28;
    const dPerp = Math.hypot(perp - bend, endDist);
    const maxW = r.halfWidth * 1.45;

    if (dPerp < maxW) {
      const t = 1 - dPerp / maxW;
      const spineWarp = fbm2D(wx * 0.00085, wz * 0.00085, 3, r.seed);
      const spur = fbm2D(wx * 0.0022, wz * 0.0022, 2, r.seed + 13);
      const sharp = Math.pow(Math.max(0, 1 - Math.abs(spineWarp - 0.5) * 2.2), 1.45);
      const ridgeH = t * t * (r.peakBoost * 0.42 + sharp * r.peakBoost * 0.72 + spur * 9.5);
      if (ridgeH > mountainBoost) {
        mountainBoost = ridgeH;
        if (r.isDark && ridgeH > 12) isDarkRock = true;
        if (r.isRed && ridgeH > 10) isRedRock = true;
      }
    }
  }

  // Regional elevation amplification for natural continuous ranges (highlands, canyons, volcanic spine)
  if (reg.elevationScale >= 18) {
    const regNoise = fbm2D(wx * 0.00042, wz * 0.00042, 3, 912);
    const sharpReg = Math.pow(Math.max(0, 1 - Math.abs(regNoise - 0.5) * 2.5), 1.6);
    mountainBoost = Math.max(mountainBoost, sharpReg * (reg.elevationScale * 0.92));
  }

  // Match real playable inner Mountain & Valley Landmarks
  let isValleyLush = false;
  let isWater = Math.hypot(wx - OASIS_POOL_CENTER.x, wz - OASIS_POOL_CENTER.z) <= OASIS_POOL_CENTER.radius + 170;
  let isRiverBank = Math.hypot(wx - OASIS_POOL_CENTER.x, wz - OASIS_POOL_CENTER.z) <= OASIS_POOL_CENTER.radius + 780;

  for (let i = 0; i < MOUNTAIN_VALLEY_LOCATIONS.length; i++) {
    const loc = MOUNTAIN_VALLEY_LOCATIONS[i];
    const dist = Math.hypot(wx - loc.x, wz - loc.z);
    if (dist < loc.radius * 3.0) {
      const t = Math.max(0, 1 - dist / (loc.radius * 3.0));
      mountainBoost = Math.max(mountainBoost, t * (loc.peakHeight * 0.34));
      if (loc.lushness === 'very_lush' && dist < loc.radius * 1.65) isValleyLush = true;
      if (loc.hasWater && dist < loc.waterRadius * 2.8) isWater = true;
      if (loc.hasWater && dist < loc.waterRadius * 5.2) isRiverBank = true;
    }
  }

  // Subtle natural water channel ribbon strictly inside Ancient Riverlands & Emerald Oasis
  if (reg.id === 'ancient_riverlands') {
    const riverZ = 20500 + Math.sin(wx * 0.00055) * 2200 + (fbm2D(wx * 0.0004, wz * 0.0004, 2, 331) - 0.5) * 950;
    const dRiver = Math.abs(wz - riverZ);
    if (dRiver < 260 && Math.abs(wx - 11500) < 5800) {
      isWater = true;
      elev = Math.min(elev, -1.8);
    } else if (dRiver < 1150 && Math.abs(wx - 11500) < 6100) {
      isRiverBank = true;
    }
  } else if (reg.id === 'emerald_oasis') {
    const dSpring = Math.hypot(wx - (-4800), wz - 15500);
    if (dSpring < 520) isWater = true;
    else if (dSpring < 2200) isRiverBank = true;
  }

  elev += mountainBoost;

  // Fine wind-sculpted sand dune ripple pattern across desert regions
  const isSandy = reg.rockDensity < 0.62 && reg.id !== 'emerald_oasis' && reg.id !== 'crystal_valley' && reg.id !== 'great_oasis';
  const duneFlow = fbm2D(wx * 0.00032, wz * 0.00032, 2, 91) * 5.2;
  const duneWave = isSandy
    ? Math.sin(wx * 0.0021 + wz * 0.0012 + duneFlow) * 0.5 + 0.5
    : 0.5;
  const duneCrest = Math.pow(duneWave, 1.5);
  const duneShade = (duneCrest - 0.45) * (isSandy ? 0.16 * (1 - Math.min(1, mountainBoost / 24)) : 0);

  return {
    elev,
    ridgeFactor: Math.min(1, mountainBoost / 34),
    duneShade,
    isValleyLush,
    isWater,
    isRiverBank,
    isDarkRock,
    isRedRock,
  };
}

export interface RenderedAtlasBase {
  dataUrl: string;
  size: number;
}

const cachedAtlasMap = new Map<string, RenderedAtlasBase>();

/** Natural atlas terrain palette keyed by real world region ID */
const ATLAS_PALETTES: Record<string, { low: [number, number, number]; mid: [number, number, number]; high: [number, number, number] }> = {
  great_oasis: { low: [108, 146, 86], mid: [176, 174, 114], high: [216, 184, 128] },
  golden_sands: { low: [216, 178, 114], mid: [204, 154, 86], high: [168, 118, 66] },
  ancient_kingdom: { low: [198, 160, 108], mid: [172, 130, 84], high: [134, 96, 62] },
  rocky_highlands: { low: [168, 142, 112], mid: [138, 114, 88], high: [110, 92, 74] },
  forgotten_valley: { low: [184, 158, 116], mid: [148, 124, 88], high: [116, 94, 68] },
  forbidden_desert: { low: [202, 144, 94], mid: [166, 104, 66], high: [122, 68, 46] },
  dune_expanse: { low: [228, 192, 128], mid: [212, 168, 98], high: [178, 130, 72] },
  lost_kingdom: { low: [188, 158, 114], mid: [158, 126, 84], high: [124, 98, 66] },
  crimson_canyon: { low: [186, 118, 86], mid: [154, 82, 58], high: [108, 52, 38] },
  emerald_oasis: { low: [98, 144, 88], mid: [126, 156, 96], high: [176, 172, 118] },
  sunken_desert: { low: [178, 168, 142], mid: [148, 138, 118], high: [112, 110, 102] },
  obsidian_mountains: { low: [122, 112, 108], mid: [92, 84, 84], high: [64, 58, 62] },
  ancient_riverlands: { low: [134, 156, 106], mid: [182, 162, 118], high: [152, 128, 90] },
  bone_wastes: { low: [206, 196, 174], mid: [182, 168, 144], high: [142, 128, 108] },
  crystal_valley: { low: [154, 174, 180], mid: [126, 148, 158], high: [102, 122, 136] },
  imperial_frontier: { low: [204, 172, 124], mid: [174, 138, 92], high: [138, 104, 68] },
};

/**
 * Generates and caches a high-resolution, bright cartographic shaded-relief atlas
 * strictly from real game-world coordinates, oriented mountain chains, region biomes,
 * dune systems, oasis basins, and water features.
 */
export function renderContinentAtlasBase(discoveredRegions: string[], size = 768): RenderedAtlasBase {
  const key = `v2|${size}|${discoveredRegions.slice().sort().join(',')}`;
  const hit = cachedAtlasMap.get(key);
  if (hit) return hit;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  const total = size * size;
  const elevGrid = new Float32Array(total);
  const regCache = new Array<string>(total);
  const waterMask = new Uint8Array(total);
  const bankMask = new Uint8Array(total);
  const lushMask = new Uint8Array(total);
  const darkRockMask = new Uint8Array(total);
  const redRockMask = new Uint8Array(total);
  const duneGrid = new Float32Array(total);
  const discSet = new Set(discoveredRegions);

  const half = WORLD_SIZE * 0.5;
  const step = WORLD_SIZE / size;

  // Pass 1: sample real world elevation, mountain spines & biome terrain flags
  for (let py = 0; py < size; py++) {
    const wz = -half + (py + 0.5) * step;
    for (let px = 0; px < size; px++) {
      const wx = -half + (px + 0.5) * step;
      const idx = py * size + px;
      const s = sampleAtlasElevation(wx, wz);

      // Gentle noise-warped region lookup so borders curve naturally with terrain instead of rigid circles
      const warpX = (fbm2D(wx * 0.00018, wz * 0.00018, 2, 41) - 0.5) * 2800;
      const warpZ = (fbm2D(wx * 0.00018 + 31, wz * 0.00018 - 19, 2, 73) - 0.5) * 2800;
      const reg = getRegionAt(wx + warpX, wz + warpZ);

      elevGrid[idx] = s.elev;
      regCache[idx] = reg.id;
      duneGrid[idx] = s.duneShade;
      if (s.isWater) waterMask[idx] = 1;
      if (s.isRiverBank) bankMask[idx] = 1;
      if (s.isValleyLush) lushMask[idx] = 1;
      if (s.isDarkRock) darkRockMask[idx] = 1;
      if (s.isRedRock) redRockMask[idx] = 1;
    }
  }

  const fallbackColors = new Map<string, [number, number, number]>();
  for (const r of REGIONS) {
    fallbackColors.set(r.id, hexToRgb(r.groundColor));
  }

  // Classic NW primary sunlight + soft warm NE bounce fill (keeps shadows rich, never muddy black)
  const lx1 = -0.64;
  const ly1 = -0.58;
  const lz1 = 0.5;
  const lx2 = 0.52;
  const ly2 = -0.45;
  const lz2 = 0.72;

  // Pass 2: multi-angle hillshading + hypsometric coloring + 2-tier contours + natural borders
  for (let py = 0; py < size; py++) {
    const wz = -half + (py + 0.5) * step;
    for (let px = 0; px < size; px++) {
      const wx = -half + (px + 0.5) * step;
      const idx = py * size + px;
      const p4 = idx * 4;

      const eC = elevGrid[idx];
      const eL = elevGrid[py * size + Math.max(0, px - 1)];
      const eR = elevGrid[py * size + Math.min(size - 1, px + 1)];
      const eU = elevGrid[Math.max(0, py - 1) * size + px];
      const eD = elevGrid[Math.min(size - 1, py + 1) * size + px];

      const gx = (eR - eL) * 0.34;
      const gy = (eD - eU) * 0.34;
      const nx = -gx;
      const ny = -gy;
      const nz = 1;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      const n1 = Math.max(0, (nx * lx1 + ny * ly1 + nz * lz1) * invLen);
      const n2 = Math.max(0, (nx * lx2 + ny * ly2 + nz * lz2) * invLen);
      const slope = Math.min(1, Math.hypot(gx, gy) * 0.42);
      const ndotl = Math.max(0.46, Math.min(1.24, 0.36 + n1 * 0.74 + n2 * 0.16 - slope * 0.12));

      const rid = regCache[idx];
      const fb = fallbackColors.get(rid) ?? [202, 168, 114];
      const pal = ATLAS_PALETTES[rid] ?? { low: fb, mid: fb, high: [138, 104, 68] };

      // Organic micro-grain for tactile satellite/parchment texture
      const microNoise = (fbm2D(wx * 0.0011, wz * 0.0011, 2, 707) - 0.5) * 0.13;
      const elevT = Math.max(0, Math.min(1, (eC + 1.5) / 44));

      let r: number;
      let g: number;
      let b: number;
      if (elevT < 0.48) {
        const k = elevT / 0.48;
        r = lerp(pal.low[0], pal.mid[0], k);
        g = lerp(pal.low[1], pal.mid[1], k);
        b = lerp(pal.low[2], pal.mid[2], k);
      } else {
        const k = (elevT - 0.48) / 0.52;
        r = lerp(pal.mid[0], pal.high[0], k);
        g = lerp(pal.mid[1], pal.high[1], k);
        b = lerp(pal.mid[2], pal.high[2], k);
      }

      // Specific mountain rock lithology
      if (darkRockMask[idx] && eC > 16) {
        const k = Math.min(0.65, (eC - 16) / 30);
        r = lerp(r, 78, k);
        g = lerp(g, 74, k);
        b = lerp(b, 80, k);
      } else if (redRockMask[idx] && eC > 14) {
        const k = Math.min(0.55, (eC - 14) / 28);
        r = lerp(r, 148, k);
        g = lerp(g, 74, k);
        b = lerp(b, 54, k);
      } else if (eC > 26) {
        // Pale wind-bleached ridge crest highlights
        const crest = Math.min(1, (eC - 26) / 24);
        r = lerp(r, 232, crest * 0.34);
        g = lerp(g, 214, crest * 0.32);
        b = lerp(b, 186, crest * 0.28);
      }

      // Fertile oasis vegetation aprons & riverbanks
      if (bankMask[idx] || lushMask[idx]) {
        const k = lushMask[idx] ? 0.52 : 0.38;
        r = lerp(r, 94, k);
        g = lerp(g, 138, k);
        b = lerp(b, 76, k);
      }

      // Natural blue-green water bodies with coastal shoreline blend
      if (waterMask[idx]) {
        const nearShore =
          (px > 0 && !waterMask[idx - 1]) ||
          (px < size - 1 && !waterMask[idx + 1]) ||
          (py > 0 && !waterMask[idx - size]) ||
          (py < size - 1 && !waterMask[idx + size]);
        if (nearShore) {
          r = 104;
          g = 178;
          b = 178;
        } else {
          r = 38;
          g = 136;
          b = 152;
        }
      }

      // Apply relief shading + wind dunes + organic micro-grain
      const shade = waterMask[idx] ? 1.0 + microNoise * 0.35 : ndotl * (1 + duneGrid[idx] + microNoise);
      r *= shade;
      g *= shade;
      b *= shade;

      // Two-tier cartographic topographic contour lines (fine every 6m, index every 18m)
      if (!waterMask[idx]) {
        const cFine = Math.floor(eC / 6);
        const cMajor = Math.floor(eC / 18);
        const hitMajor =
          (px < size - 1 && Math.floor(elevGrid[idx + 1] / 18) !== cMajor) ||
          (py < size - 1 && Math.floor(elevGrid[idx + size] / 18) !== cMajor);
        const hitFine =
          (px < size - 1 && Math.floor(elevGrid[idx + 1] / 6) !== cFine) ||
          (py < size - 1 && Math.floor(elevGrid[idx + size] / 6) !== cFine);
        if (hitMajor) {
          r = lerp(r, 82, 0.34);
          g = lerp(g, 58, 0.34);
          b = lerp(b, 38, 0.32);
        } else if (hitFine) {
          r *= 0.91;
          g *= 0.89;
          b *= 0.86;
        }
      }

      // Natural organic regional boundary lines (NO artificial circles!)
      const isBorder =
        (px < size - 1 && regCache[idx + 1] !== rid) ||
        (py < size - 1 && regCache[idx + size] !== rid);
      if (isBorder) {
        const dashed = ((px + py) & 7) < 5;
        if (dashed) {
          r = lerp(r, 86, 0.48);
          g = lerp(g, 58, 0.46);
          b = lerp(b, 32, 0.44);
        }
      }

      // Bright vintage-parchment cartographic fade for uncharted regions (NEVER dark muddy fog!)
      if (!discSet.has(rid)) {
        const lum = r * 0.3 + g * 0.59 + b * 0.11;
        const sepiaR = lum * 1.08 + 18;
        const sepiaG = lum * 0.94 + 10;
        const sepiaB = lum * 0.72;
        r = lerp(r, sepiaR, 0.28);
        g = lerp(g, sepiaG, 0.28);
        b = lerp(b, sepiaB, 0.26);
      }

      // Soft warm antique parchment vignette framing the edges of the continent
      const edgeDist = Math.max(Math.abs(px / size - 0.5), Math.abs(py / size - 0.5)) * 2;
      if (edgeDist > 0.84) {
        const v = Math.min(1, (edgeDist - 0.84) / 0.16);
        r = lerp(r, 64, v * 0.42);
        g = lerp(g, 48, v * 0.42);
        b = lerp(b, 34, v * 0.42);
      }

      data[p4] = clampByte(r);
      data[p4 + 1] = clampByte(g);
      data[p4 + 2] = clampByte(b);
      data[p4 + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);

  // Fine double-line antique atlas border frame
  ctx.strokeStyle = 'rgba(72, 50, 28, 0.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, size - 4, size - 4);
  ctx.strokeStyle = 'rgba(232, 198, 128, 0.55)';
  ctx.lineWidth = 1;
  ctx.strokeRect(7, 7, size - 14, size - 14);

  const out: RenderedAtlasBase = { dataUrl: canvas.toDataURL('image/png'), size };
  if (cachedAtlasMap.size > 6) cachedAtlasMap.clear();
  cachedAtlasMap.set(key, out);
  return out;
}
