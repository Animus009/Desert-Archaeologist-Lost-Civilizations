import * as THREE from 'three';
import type { PbrMaterialSet } from './textures';
import {
  ANCIENT_MONUMENTS,
  CIVILIZATION_PALETTES,
  SMALL_ANCIENT_STRUCTURES,
  type CivilizationStyle,
  type MonumentDef,
} from '../shared/monuments';
import { isInsidePathClearance, relocateOutsidePath } from '../shared/pathClearance';
import type { WorldBoxCollider } from '../shared/types';
import { getTerrainHeight, mulberry32 } from '../shared/worldData';

interface MonumentTextureSuite {
  stonePrimaryMap: THREE.CanvasTexture;
  stonePrimaryBump: THREE.CanvasTexture;
  stonePrimaryRough: THREE.CanvasTexture;
  stoneSecondaryMap: THREE.CanvasTexture;
  stoneSecondaryBump: THREE.CanvasTexture;
  stoneSecondaryRough: THREE.CanvasTexture;
  friezeMap: THREE.CanvasTexture;
  friezeBump: THREE.CanvasTexture;
  trimMap: THREE.CanvasTexture;
  trimBump: THREE.CanvasTexture;
  trimRough: THREE.CanvasTexture;
  floorMap: THREE.CanvasTexture;
  floorBump: THREE.CanvasTexture;
  floorRough: THREE.CanvasTexture;
  sandDriftMap: THREE.CanvasTexture;
}

const SUITE_CACHE = new Map<CivilizationStyle, MonumentTextureSuite>();

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function clamp255(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

function makeCanvasTex(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

/** Generate high-detail weathered ashlar masonry stone (albedo + deep relief bump + roughness) */
function generateAshlarMaps(
  baseHex: string,
  accentHex: string,
  seed: number,
  rows: number,
  sandDustAmount: number,
  hasMoss: boolean,
): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture; rough: THREE.CanvasTexture } {
  const size = 512;
  const cMap = document.createElement('canvas');
  const cBump = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  cMap.width = cBump.width = cRough.width = size;
  cMap.height = cBump.height = cRough.height = size;

  const ctxM = cMap.getContext('2d')!;
  const ctxB = cBump.getContext('2d')!;
  const ctxR = cRough.getContext('2d')!;
  const rng = mulberry32(seed);
  const [br, bg, bb] = hexToRgb(baseHex);
  const [ar, ag, ab] = hexToRgb(accentHex);

  // Dark recessed mortar crevice background
  ctxM.fillStyle = `rgb(${clamp255(br * 0.36)},${clamp255(bg * 0.34)},${clamp255(bb * 0.32)})`;
  ctxM.fillRect(0, 0, size, size);
  ctxB.fillStyle = '#141414';
  ctxB.fillRect(0, 0, size, size);
  ctxR.fillStyle = '#f2f2f2';
  ctxR.fillRect(0, 0, size, size);

  const rowH = size / rows;
  const mortar = 5;

  for (let r = 0; r < rows; r++) {
    const cols = 3 + Math.floor(rng() * 3);
    const offset = r % 2 === 0 ? 0 : (size / cols) * 0.48;
    const widths: number[] = [];
    let totalW = 0;
    for (let c = 0; c < cols; c++) {
      const w = 0.72 + rng() * 0.62;
      widths.push(w);
      totalW += w;
    }

    let cx = -offset;
    for (let c = 0; c <= cols + 1; c++) {
      const bw = (widths[c % cols] / totalW) * size;
      const x0 = cx + mortar * 0.5;
      const y0 = r * rowH + mortar * 0.5;
      const w = bw - mortar;
      const h = rowH - mortar;

      if (x0 + w > 0 && x0 < size && w > 6) {
        // Natural per-block stone hue & shade variation
        const tone = 0.8 + rng() * 0.36;
        const warmShift = (rng() - 0.5) * 18;
        const rr = clamp255(br * tone + warmShift);
        const gg = clamp255(bg * tone + warmShift * 0.6);
        const bb2 = clamp255(bb * tone - warmShift * 0.35);

        const gradM = ctxM.createLinearGradient(x0, y0, x0, y0 + h);
        gradM.addColorStop(0, `rgb(${clamp255(rr * 1.1)},${clamp255(gg * 1.1)},${clamp255(bb2 * 1.08)})`);
        gradM.addColorStop(0.75, `rgb(${rr},${gg},${bb2})`);
        gradM.addColorStop(1, `rgb(${clamp255(rr * 0.76)},${clamp255(gg * 0.75)},${clamp255(bb2 * 0.72)})`);
        ctxM.fillStyle = gradM;
        ctxM.fillRect(x0, y0, w, h);

        // High-relief beveled block surface for bump map
        const blkHeight = 165 + Math.floor(rng() * 72);
        const gradB = ctxB.createLinearGradient(x0, y0, x0, y0 + h);
        gradB.addColorStop(0, `rgb(${blkHeight + 18},${blkHeight + 18},${blkHeight + 18})`);
        gradB.addColorStop(0.14, `rgb(${blkHeight},${blkHeight},${blkHeight})`);
        gradB.addColorStop(0.86, `rgb(${blkHeight - 10},${blkHeight - 10},${blkHeight - 10})`);
        gradB.addColorStop(1, `rgb(${blkHeight - 52},${blkHeight - 52},${blkHeight - 52})`);
        ctxB.fillStyle = gradB;
        ctxB.fillRect(x0, y0, w, h);

        // Crisp chiseled top/left edge highlight & right/bottom shadow
        ctxM.fillStyle = `rgba(255,244,220,${0.12 + rng() * 0.1})`;
        ctxM.fillRect(x0, y0, w, 2);
        ctxM.fillRect(x0, y0, 2, h);
        ctxM.fillStyle = 'rgba(18,12,8,0.28)';
        ctxM.fillRect(x0, y0 + h - 3, w, 3);
        ctxM.fillRect(x0 + w - 3, y0, 3, h);

        // Per-block roughness variation
        const rv = 178 + Math.floor(rng() * 62);
        ctxR.fillStyle = `rgb(${rv},${rv},${rv})`;
        ctxR.fillRect(x0, y0, w, h);

        // Subtle wind-scoured horizontal geological strata bands
        const strataCount = 2 + Math.floor(rng() * 3);
        for (let s = 0; s < strataCount; s++) {
          const sy = y0 + rng() * h;
          const sh = 1.5 + rng() * 3.5;
          ctxM.fillStyle = rng() > 0.5
            ? `rgba(${clamp255(rr * 0.7)},${clamp255(gg * 0.68)},${clamp255(bb2 * 0.65)},0.18)`
            : `rgba(${clamp255(rr * 1.18)},${clamp255(gg * 1.15)},${clamp255(bb2 * 1.06)},0.16)`;
          ctxM.fillRect(x0, sy, w, sh);
          ctxB.fillStyle = 'rgba(70,70,70,0.24)';
          ctxB.fillRect(x0, sy, w, sh * 0.7);
        }

        // Chiseled mason tool marks inside some blocks
        if (rng() > 0.45) {
          ctxM.strokeStyle = `rgba(30,20,12,0.12)`;
          ctxB.strokeStyle = 'rgba(100,100,100,0.26)';
          ctxM.lineWidth = 1;
          ctxB.lineWidth = 1.2;
          for (let d = 0; d < 4; d++) {
            const lx = x0 + 8 + rng() * Math.max(4, w - 16);
            const ly = y0 + 6 + rng() * Math.max(4, h - 12);
            ctxM.beginPath();
            ctxM.moveTo(lx, ly);
            ctxM.lineTo(lx + 10 + rng() * 14, ly + (rng() - 0.5) * 3);
            ctxM.stroke();
            ctxB.beginPath();
            ctxB.moveTo(lx, ly);
            ctxB.lineTo(lx + 10 + rng() * 14, ly + (rng() - 0.5) * 3);
            ctxB.stroke();
          }
        }

        // Weathered cracks across occasional stone blocks
        if (rng() > 0.52) {
          let px = x0 + w * (0.18 + rng() * 0.64);
          let py = y0 + rng() * h * 0.25;
          ctxM.strokeStyle = 'rgba(22,16,12,0.52)';
          ctxB.strokeStyle = 'rgba(12,12,12,0.85)';
          ctxM.lineWidth = 1.2 + rng() * 1.1;
          ctxB.lineWidth = 2.0 + rng() * 1.2;
          ctxM.beginPath();
          ctxB.beginPath();
          ctxM.moveTo(px, py);
          ctxB.moveTo(px, py);
          const steps = 3 + Math.floor(rng() * 4);
          for (let st = 0; st < steps; st++) {
            px += (rng() - 0.5) * 20;
            py += h * (0.16 + rng() * 0.22);
            ctxM.lineTo(px, Math.min(y0 + h, py));
            ctxB.lineTo(px, Math.min(y0 + h, py));
          }
          ctxM.stroke();
          ctxB.stroke();
        }

        // Subtle windblown pale sand settled along bottom ledge of each course
        if (sandDustAmount > 0 && rng() < 0.72) {
          ctxM.fillStyle = `rgba(222,193,140,${0.18 + sandDustAmount * 0.28})`;
          ctxM.fillRect(x0, y0 + h - 4, w * (0.4 + rng() * 0.6), 4);
        }

        // Optional aged patina / mineral lichen on emerald & forgotten stones
        if (hasMoss && rng() > 0.55) {
          const mx = x0 + rng() * w * 0.6;
          const my = y0 + h * (0.6 + rng() * 0.3);
          const mr = 8 + rng() * 16;
          ctxM.fillStyle = `rgba(${ar},${ag},${ab},0.22)`;
          ctxM.beginPath();
          ctxM.ellipse(mx, my, mr, mr * 0.5, 0, 0, Math.PI * 2);
          ctxM.fill();
        }
      }
      cx += bw;
    }
  }

  // Fine mineral pitting, erosion grains & wind streaks across the whole tile
  for (let i = 0; i < 4200; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 0.7 + rng() * 1.9;
    const dark = rng() > 0.42;
    ctxM.fillStyle = dark ? 'rgba(20,14,10,0.13)' : 'rgba(255,244,218,0.12)';
    ctxM.fillRect(x, y, r, r);
    ctxB.fillStyle = dark ? 'rgba(30,30,30,0.28)' : 'rgba(245,245,245,0.2)';
    ctxB.fillRect(x, y, r, r);
  }

  // Vertical rain & dust drip streaks for dramatic monumental aging
  for (let i = 0; i < 42; i++) {
    const sx = rng() * size;
    const sw = 4 + rng() * 14;
    const sh = 90 + rng() * 260;
    const sy = rng() * (size - 60);
    const gStreak = ctxM.createLinearGradient(sx, sy, sx, sy + sh);
    gStreak.addColorStop(0, 'rgba(32,22,14,0.18)');
    gStreak.addColorStop(0.55, 'rgba(32,22,14,0.06)');
    gStreak.addColorStop(1, 'rgba(32,22,14,0)');
    ctxM.fillStyle = gStreak;
    ctxM.fillRect(sx, sy, sw, sh);
  }

  return {
    map: makeCanvasTex(cMap, true),
    bump: makeCanvasTex(cBump, false),
    rough: makeCanvasTex(cRough, false),
  };
}

/** Generate carved hieroglyphic/geometric frieze band for lintels, cornices, obelisks & pedestals */
function generateFriezeMaps(
  baseHex: string,
  trimHex: string,
  accentHex: string,
  seed: number,
): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const w = 512;
  const h = 256;
  const cMap = document.createElement('canvas');
  const cBump = document.createElement('canvas');
  cMap.width = cBump.width = w;
  cMap.height = cBump.height = h;

  const ctxM = cMap.getContext('2d')!;
  const ctxB = cBump.getContext('2d')!;
  const rng = mulberry32(seed + 77);
  const [br, bg, bb] = hexToRgb(baseHex);

  ctxM.fillStyle = baseHex;
  ctxM.fillRect(0, 0, w, h);
  ctxB.fillStyle = '#a0a0a0';
  ctxB.fillRect(0, 0, w, h);

  // Upper & lower recessed geometric key borders
  ctxM.fillStyle = `rgb(${clamp255(br * 0.45)},${clamp255(bg * 0.42)},${clamp255(bb * 0.38)})`;
  ctxM.fillRect(0, 0, w, 26);
  ctxM.fillRect(0, h - 26, w, 26);
  ctxB.fillStyle = '#383838';
  ctxB.fillRect(0, 0, w, 26);
  ctxB.fillRect(0, h - 26, w, 26);

  // Raised chevron / tooth molding strips
  for (let x = 0; x < w; x += 32) {
    ctxM.fillStyle = trimHex;
    ctxM.fillRect(x + 4, 8, 16, 12);
    ctxM.fillRect(x + 4, h - 20, 16, 12);
    ctxB.fillStyle = '#e8e8e8';
    ctxB.fillRect(x + 4, 8, 16, 12);
    ctxB.fillRect(x + 4, h - 20, 16, 12);
  }

  // Carved glyph cartouches across center band
  const glyphCount = 8;
  const cellW = w / glyphCount;
  for (let i = 0; i < glyphCount; i++) {
    const cx = i * cellW + cellW * 0.5;
    const cy = h * 0.5;
    // Recessed divider
    ctxM.fillStyle = `rgba(22,16,10,0.45)`;
    ctxM.fillRect(i * cellW, 34, 3, h - 68);
    ctxB.fillStyle = '#202020';
    ctxB.fillRect(i * cellW, 34, 4, h - 68);

    // Carved outer cartouche oval
    ctxM.strokeStyle = trimHex;
    ctxM.lineWidth = 4;
    ctxB.strokeStyle = '#f2f2f2';
    ctxB.lineWidth = 5;
    ctxM.strokeRect(cx - 20, cy - 56, 40, 112);
    ctxB.strokeRect(cx - 20, cy - 56, 40, 112);

    // Distinct carved solar/dynastic symbol inside
    const sym = (i + seed) % 4;
    ctxM.fillStyle = rng() > 0.35 ? accentHex : trimHex;
    ctxB.fillStyle = '#dcdcdc';
    if (sym === 0) {
      // Solar disc & wings
      ctxM.beginPath();
      ctxM.arc(cx, cy - 16, 12, 0, Math.PI * 2);
      ctxM.fill();
      ctxB.beginPath();
      ctxB.arc(cx, cy - 16, 12, 0, Math.PI * 2);
      ctxB.fill();
      ctxM.fillRect(cx - 14, cy + 8, 28, 8);
      ctxM.fillRect(cx - 4, cy + 16, 8, 24);
      ctxB.fillRect(cx - 14, cy + 8, 28, 8);
    } else if (sym === 1) {
      // Twin diamonds / ankh motif
      ctxM.beginPath();
      ctxM.moveTo(cx, cy - 38);
      ctxM.lineTo(cx + 12, cy - 12);
      ctxM.lineTo(cx, cy + 14);
      ctxM.lineTo(cx - 12, cy - 12);
      ctxM.closePath();
      ctxM.fill();
      ctxB.beginPath();
      ctxB.moveTo(cx, cy - 38);
      ctxB.lineTo(cx + 12, cy - 12);
      ctxB.lineTo(cx, cy + 14);
      ctxB.lineTo(cx - 12, cy - 12);
      ctxB.closePath();
      ctxB.fill();
      ctxM.fillRect(cx - 10, cy + 26, 20, 6);
    } else if (sym === 2) {
      // Stepped pyramid emblem
      for (let st = 0; st < 4; st++) {
        const sw = 28 - st * 6;
        ctxM.fillRect(cx - sw * 0.5, cy + 26 - st * 14, sw, 10);
        ctxB.fillRect(cx - sw * 0.5, cy + 26 - st * 14, sw, 10);
      }
    } else {
      // Chevron & crescent glyph
      ctxM.fillRect(cx - 12, cy - 36, 24, 6);
      ctxM.fillRect(cx - 6, cy - 22, 12, 46);
      ctxM.fillRect(cx - 14, cy + 12, 28, 7);
      ctxB.fillRect(cx - 12, cy - 36, 24, 6);
      ctxB.fillRect(cx - 6, cy - 22, 12, 46);
    }
  }

  // Weathered dust pitting over painted carvings so they look ancient
  for (let i = 0; i < 1800; i++) {
    const x = rng() * w;
    const y = rng() * h;
    ctxM.fillStyle = rng() > 0.45 ? 'rgba(210,185,140,0.16)' : 'rgba(28,18,12,0.2)';
    ctxM.fillRect(x, y, 2, 2);
  }

  return {
    map: makeCanvasTex(cMap, true),
    bump: makeCanvasTex(cBump, false),
  };
}

/** Generate hammered ancient metallic trim / gilded capstone patina */
function generateTrimMaps(trimHex: string, accentHex: string, seed: number) {
  const size = 256;
  const cMap = document.createElement('canvas');
  const cBump = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  cMap.width = cBump.width = cRough.width = size;
  cMap.height = cBump.height = cRough.height = size;

  const ctxM = cMap.getContext('2d')!;
  const ctxB = cBump.getContext('2d')!;
  const ctxR = cRough.getContext('2d')!;
  const rng = mulberry32(seed + 193);

  ctxM.fillStyle = trimHex;
  ctxM.fillRect(0, 0, size, size);
  ctxB.fillStyle = '#909090';
  ctxB.fillRect(0, 0, size, size);
  ctxR.fillStyle = '#707070';
  ctxR.fillRect(0, 0, size, size);

  // Hammered bronze panel seams
  ctxM.strokeStyle = 'rgba(20,14,10,0.45)';
  ctxM.lineWidth = 3;
  ctxM.strokeRect(2, 2, size - 4, size - 4);
  ctxM.beginPath();
  ctxM.moveTo(0, size * 0.5);
  ctxM.lineTo(size, size * 0.5);
  ctxM.moveTo(size * 0.5, 0);
  ctxM.lineTo(size * 0.5, size);
  ctxM.stroke();

  // Hammered dimples & aged scratches
  for (let i = 0; i < 420; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 2 + rng() * 6;
    ctxM.fillStyle = rng() > 0.5 ? accentHex + '24' : 'rgba(25,18,12,0.14)';
    ctxM.beginPath();
    ctxM.arc(x, y, r, 0, Math.PI * 2);
    ctxM.fill();
    ctxB.fillStyle = rng() > 0.5 ? '#c6c6c6' : '#646464';
    ctxB.beginPath();
    ctxB.arc(x, y, r * 0.75, 0, Math.PI * 2);
    ctxB.fill();
    const rv = 70 + Math.floor(rng() * 115);
    ctxR.fillStyle = `rgb(${rv},${rv},${rv})`;
    ctxR.fillRect(x, y, r * 1.6, r * 1.6);
  }

  // Corner rivets
  for (const [rx, ry] of [[14, 14], [114, 14], [142, 14], [242, 14], [14, 114], [142, 114], [14, 142], [242, 242], [114, 242], [142, 242]]) {
    ctxM.fillStyle = 'rgba(255,240,200,0.6)';
    ctxM.beginPath();
    ctxM.arc(rx, ry, 4, 0, Math.PI * 2);
    ctxM.fill();
    ctxB.fillStyle = '#ffffff';
    ctxB.beginPath();
    ctxB.arc(rx, ry, 4, 0, Math.PI * 2);
    ctxB.fill();
  }

  return {
    map: makeCanvasTex(cMap, true),
    bump: makeCanvasTex(cBump, false),
    rough: makeCanvasTex(cRough, false),
  };
}

/** Generate worn sandstone flagstone paving texture with windblown sand inside joints */
function generateFlagstoneMaps(baseHex: string, seed: number) {
  const size = 512;
  const cMap = document.createElement('canvas');
  const cBump = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  cMap.width = cBump.width = cRough.width = size;
  cMap.height = cBump.height = cRough.height = size;

  const ctxM = cMap.getContext('2d')!;
  const ctxB = cBump.getContext('2d')!;
  const ctxR = cRough.getContext('2d')!;
  const rng = mulberry32(seed + 311);
  const [br, bg, bb] = hexToRgb(baseHex);

  // Drifted desert sand inside paving joints
  ctxM.fillStyle = '#cfb07a';
  ctxM.fillRect(0, 0, size, size);
  ctxB.fillStyle = '#262626';
  ctxB.fillRect(0, 0, size, size);
  ctxR.fillStyle = '#efefef';
  ctxR.fillRect(0, 0, size, size);

  const grid = 6;
  const cell = size / grid;
  for (let gx = 0; gx < grid; gx++) {
    for (let gy = 0; gy < grid; gy++) {
      const gap = 4 + rng() * 4;
      const sx = gx * cell + gap;
      const sy = gy * cell + gap;
      const sw = cell - gap * 2;
      const sh = cell - gap * 2;
      const tone = 0.78 + rng() * 0.34;
      ctxM.fillStyle = `rgb(${clamp255(br * tone)},${clamp255(bg * tone)},${clamp255(bb * tone)})`;
      ctxM.fillRect(sx, sy, sw, sh);
      const bh = 160 + Math.floor(rng() * 68);
      ctxB.fillStyle = `rgb(${bh},${bh},${bh})`;
      ctxB.fillRect(sx, sy, sw, sh);
      const rv = 155 + Math.floor(rng() * 75);
      ctxR.fillStyle = `rgb(${rv},${rv},${rv})`;
      ctxR.fillRect(sx, sy, sw, sh);

      if (rng() > 0.65) {
        ctxM.fillStyle = 'rgba(218,188,136,0.28)';
        ctxM.fillRect(sx, sy, sw * (0.3 + rng() * 0.5), sh * 0.25);
      }
    }
  }

  for (let i = 0; i < 2400; i++) {
    ctxM.fillStyle = rng() > 0.5 ? 'rgba(255,244,218,0.1)' : 'rgba(25,16,10,0.12)';
    ctxM.fillRect(rng() * size, rng() * size, 2, 2);
  }

  return {
    map: makeCanvasTex(cMap, true),
    bump: makeCanvasTex(cBump, false),
    rough: makeCanvasTex(cRough, false),
  };
}

function getMonumentSuite(style: CivilizationStyle): MonumentTextureSuite {
  const existing = SUITE_CACHE.get(style);
  if (existing) return existing;

  const pal = CIVILIZATION_PALETTES[style];
  const seed = style.split('').reduce((a, c) => a + c.charCodeAt(0) * 31, 7);
  const hasMoss = style === 'emerald_civilization' || style === 'forgotten_dynasty';
  const sandAmt = style === 'golden_empire' || style === 'sun_kingdom' ? 0.85 : 0.45;

  const p1 = generateAshlarMaps(pal.primaryStone, pal.accentHex, seed, 6, sandAmt, hasMoss);
  const p2 = generateAshlarMaps(pal.secondaryStone, pal.trimHex, seed + 13, 8, sandAmt * 0.7, hasMoss);
  const fr = generateFriezeMaps(pal.secondaryStone, pal.trimHex, pal.accentHex, seed);
  const tr = generateTrimMaps(pal.trimHex, pal.accentHex, seed);
  const fl = generateFlagstoneMaps(pal.secondaryStone, seed);

  // Subtle sand drift material texture
  const sandCanvas = document.createElement('canvas');
  sandCanvas.width = sandCanvas.height = 256;
  const sctx = sandCanvas.getContext('2d')!;
  const srng = mulberry32(seed + 509);
  sctx.fillStyle = '#d5b276';
  sctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 3) {
    const wave = Math.sin(y * 0.19) * 14;
    sctx.fillStyle = `rgba(255,235,190,${0.08 + srng() * 0.08})`;
    sctx.fillRect(0, y, 256, 2 + (wave > 0 ? 1 : 0));
  }
  const sandDriftMap = makeCanvasTex(sandCanvas, true, 2, 2);

  const suite: MonumentTextureSuite = {
    stonePrimaryMap: p1.map,
    stonePrimaryBump: p1.bump,
    stonePrimaryRough: p1.rough,
    stoneSecondaryMap: p2.map,
    stoneSecondaryBump: p2.bump,
    stoneSecondaryRough: p2.rough,
    friezeMap: fr.map,
    friezeBump: fr.bump,
    trimMap: tr.map,
    trimBump: tr.bump,
    trimRough: tr.rough,
    floorMap: fl.map,
    floorBump: fl.bump,
    floorRough: fl.rough,
    sandDriftMap,
  };
  SUITE_CACHE.set(style, suite);
  return suite;
}

/** Create UV-scaled MeshStandardMaterial so masonry courses look crisp and unstretched at any size */
function makeTiledMat(
  map: THREE.CanvasTexture,
  bump: THREE.CanvasTexture,
  rough: THREE.CanvasTexture | undefined,
  rx: number,
  ry: number,
  roughness: number,
  metalness: number,
  bumpScale: number,
  side: THREE.Side = THREE.FrontSide,
): THREE.MeshStandardMaterial {
  const m = map.clone();
  m.needsUpdate = true;
  m.repeat.set(rx, ry);
  const b = bump.clone();
  b.needsUpdate = true;
  b.repeat.set(rx, ry);
  let r: THREE.CanvasTexture | undefined;
  if (rough) {
    r = rough.clone();
    r.needsUpdate = true;
    r.repeat.set(rx, ry);
  }
  return new THREE.MeshStandardMaterial({
    map: m,
    bumpMap: b,
    bumpScale,
    roughnessMap: r,
    roughness,
    metalness,
    side,
  });
}

function addTorchBrazier(parent: THREE.Group, x: number, y: number, z: number, matMetal: THREE.Material): void {
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 0.24, 8), matMetal);
  base.position.set(x, y + 0.12, z);
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 1.1, 8), matMetal);
  stand.position.set(x, y + 0.72, z);
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.2, 0.3, 10), matMetal);
  bowl.position.set(x, y + 1.32, z);
  const embers = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.32, 0.12, 8),
    new THREE.MeshStandardMaterial({ color: '#451a03', emissive: '#ff5a1f', emissiveIntensity: 0.9 }),
  );
  embers.position.set(x, y + 1.44, z);
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.26, 0.72, 6),
    new THREE.MeshBasicMaterial({ color: '#ffae34', transparent: true, opacity: 0.9 }),
  );
  flame.position.set(x, y + 1.78, z);
  flame.name = 'monument_flame';
  parent.add(base, stand, bowl, embers, flame);
}

function addLightShaft(parent: THREE.Group, x: number, y: number, z: number, height: number, colorHex: string): void {
  const shaft = new THREE.Mesh(
    new THREE.ConeGeometry(3.0, height, 10, 1, true),
    new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.085,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  shaft.position.set(x, y + height * 0.5, z);
  parent.add(shaft);
}

function addInteriorRelicAltar(
  parent: THREE.Group,
  y: number,
  z: number,
  trimMat: THREE.Material,
  friezeMat: THREE.Material,
  accentHex: string,
): void {
  const stepBase = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.26, 2.8), friezeMat);
  stepBase.position.set(0, y + 0.13, z);
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, 1.6), friezeMat);
  plinth.position.set(0, y + 0.7, z);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.16, 1.85), trimMat);
  cap.position.set(0, y + 1.2, z);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.68, 0.05, 8, 20),
    new THREE.MeshStandardMaterial({
      color: accentHex,
      emissive: accentHex,
      emissiveIntensity: 0.45,
      metalness: 0.72,
      roughness: 0.22,
    }),
  );
  ring.rotation.x = Math.PI * 0.5;
  ring.position.set(0, y + 1.62, z);
  const relic = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.42, 1),
    new THREE.MeshStandardMaterial({
      color: accentHex,
      emissive: accentHex,
      emissiveIntensity: 0.65,
      metalness: 0.7,
      roughness: 0.2,
    }),
  );
  relic.position.set(0, y + 1.92, z);
  relic.name = 'monument_relic';
  parent.add(stepBase, plinth, cap, ring, relic);
}

function addColumn(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  height: number,
  radius: number,
  mat: THREE.Material,
  trimMat: THREE.Material,
  broken = false,
): void {
  // Molded square base plinth
  const basePlinth = new THREE.Mesh(new THREE.BoxGeometry(radius * 2.5, 0.36, radius * 2.5), mat);
  basePlinth.position.set(x, y + 0.18, z);
  basePlinth.receiveShadow = true;
  parent.add(basePlinth);
  const torusBase = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.08, radius * 1.22, 0.28, 12), trimMat);
  torusBase.position.set(x, y + 0.46, z);
  parent.add(torusBase);

  const h = broken ? height * 0.46 : height;
  // Fluted ancient column shaft (14-sided subtle facets catching sunlight)
  const col = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.88, radius, h, 14), mat);
  col.position.set(x, y + h * 0.5 + 0.4, z);
  col.castShadow = true;
  col.receiveShadow = true;
  parent.add(col);
  if (!broken) {
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.18, radius * 0.88, 0.52, 12), trimMat);
    neck.position.set(x, y + h + 0.35, z);
    const abacus = new THREE.Mesh(new THREE.BoxGeometry(radius * 2.55, radius * 0.62, radius * 2.55), mat);
    abacus.position.set(x, y + h + 0.72, z);
    abacus.castShadow = true;
    parent.add(neck, abacus);
  } else {
    const fallen = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.86, radius * 0.92, height * 0.32, 12), mat);
    fallen.rotation.z = Math.PI * 0.47;
    fallen.rotation.y = 0.55;
    fallen.position.set(x + radius * 2.2, y + radius * 0.72, z + 0.5);
    fallen.castShadow = true;
    parent.add(fallen);
  }
}

function addSandDrifts(parent: THREE.Group, radius: number, sandMat: THREE.Material, seed: number): void {
  const rng = mulberry32(seed + 919);
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2 + rng() * 0.45;
    const d = radius * (0.76 + rng() * 0.25);
    const mound = new THREE.Mesh(new THREE.SphereGeometry(radius * (0.18 + rng() * 0.11), 10, 7), sandMat);
    mound.scale.set(1.6 + rng() * 0.7, 0.32 + rng() * 0.16, 1.1 + rng() * 0.5);
    mound.position.set(Math.cos(ang) * d, -0.05, Math.sin(ang) * d);
    mound.rotation.y = ang + 0.5;
    mound.receiveShadow = true;
    parent.add(mound);
  }
}

function addFallenBlocks(parent: THREE.Group, spread: number, count: number, mat: THREE.Material, seed: number): void {
  const rng = mulberry32(seed);
  for (let i = 0; i < count; i++) {
    const ang = rng() * Math.PI * 2;
    const d = spread * (0.68 + rng() * 0.48);
    const sx = 0.95 + rng() * 2.3;
    const sy = 0.58 + rng() * 1.15;
    const sz = 0.95 + rng() * 2.05;
    const blk = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
    blk.position.set(Math.cos(ang) * d, sy * 0.3, Math.sin(ang) * d);
    blk.rotation.set((rng() - 0.5) * 0.2, rng() * Math.PI, (rng() - 0.5) * 0.2);
    blk.castShadow = true;
    blk.receiveShadow = true;
    parent.add(blk);
  }
}

/** Build a single colossal ancient monument with richly textured weathered PBR masonry, carved friezes & interior chamber */
export function buildMonumentMesh(def: MonumentDef, mats: PbrMaterialSet): THREE.Group {
  const pal = CIVILIZATION_PALETTES[def.civilization];
  const suite = getMonumentSuite(def.civilization);
  const g = new THREE.Group();
  g.name = `monument_${def.id}`;
  const baseY = getTerrainHeight(def.x, def.z);
  g.position.set(def.x, baseY - 0.35, def.z);
  g.rotation.y = def.rotY;

  const stone1 = makeTiledMat(
    suite.stonePrimaryMap,
    suite.stonePrimaryBump,
    suite.stonePrimaryRough,
    Math.max(1.5, Math.round(def.radius * 0.22)),
    Math.max(1.5, Math.round(def.height * 0.16)),
    pal.roughness,
    pal.metalness,
    0.22,
  );
  const stone2 = makeTiledMat(
    suite.stoneSecondaryMap,
    suite.stoneSecondaryBump,
    suite.stoneSecondaryRough,
    Math.max(1.5, Math.round(def.radius * 0.2)),
    Math.max(1.5, Math.round(def.height * 0.14)),
    Math.min(0.96, pal.roughness + 0.05),
    pal.metalness,
    0.25,
  );
  const friezeMat = makeTiledMat(
    suite.friezeMap,
    suite.friezeBump,
    undefined,
    Math.max(1, Math.round(def.radius * 0.16)),
    1,
    0.72,
    0.18,
    0.24,
  );
  const trimMat = makeTiledMat(
    suite.trimMap,
    suite.trimBump,
    suite.trimRough,
    1.5,
    1.5,
    0.38,
    0.62,
    0.14,
  );
  const floorMat = makeTiledMat(
    suite.floorMap,
    suite.floorBump,
    suite.floorRough,
    Math.max(2, Math.round(def.radius * 0.26)),
    Math.max(2, Math.round(def.radius * 0.26)),
    0.9,
    0.04,
    0.18,
  );
  const sandDriftMat = new THREE.MeshStandardMaterial({
    map: suite.sandDriftMap,
    roughness: 0.96,
    metalness: 0.0,
  });

  const isDamaged = def.condition !== 'preserved';
  const seed = def.id.split('').reduce((a, c) => a + c.charCodeAt(0) * 17, 1);

  switch (def.archetype) {
    case 'great_pyramid':
    case 'step_pyramid': {
      const tiers = def.archetype === 'step_pyramid' ? 6 : 1;
      const baseW = def.radius * 1.65;
      // Stepped carved flagstone apron around pyramid
      const apron = new THREE.Mesh(new THREE.BoxGeometry(baseW + 8, 0.7, baseW + 8), floorMat);
      apron.position.y = 0.35;
      apron.receiveShadow = true;
      g.add(apron);

      if (tiers > 1) {
        for (let t = 0; t < tiers; t++) {
          const frac = 1 - t * 0.135;
          const tw = baseW * frac;
          const th = def.height / tiers;
          const tierMesh = new THREE.Mesh(new THREE.BoxGeometry(tw, th, tw), t % 2 === 0 ? stone1 : stone2);
          tierMesh.position.y = 0.55 + t * th + th * 0.5;
          tierMesh.castShadow = true;
          tierMesh.receiveShadow = true;
          g.add(tierMesh);
          const cornice = new THREE.Mesh(new THREE.BoxGeometry(tw + 0.55, 0.48, tw + 0.55), friezeMat);
          cornice.position.y = 0.55 + (t + 1) * th;
          g.add(cornice);
        }
      } else {
        // Stepped base courses + textured pyramid faces + hammered golden capstone
        const baseCourse = new THREE.Mesh(new THREE.BoxGeometry(baseW * 1.04, 1.8, baseW * 1.04), stone2);
        baseCourse.position.y = 1.2;
        baseCourse.receiveShadow = true;
        g.add(baseCourse);
        const pyrMat = makeTiledMat(suite.stonePrimaryMap, suite.stonePrimaryBump, suite.stonePrimaryRough, 5, 5, pal.roughness, pal.metalness, 0.28);
        const pyr = new THREE.Mesh(new THREE.ConeGeometry(baseW * 0.72, def.height, 4), pyrMat);
        pyr.rotation.y = Math.PI / 4;
        pyr.position.y = def.height * 0.5 + 0.5;
        pyr.castShadow = true;
        pyr.receiveShadow = true;
        g.add(pyr);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(baseW * 0.145, def.height * 0.19, 4), trimMat);
        cap.rotation.y = Math.PI / 4;
        cap.position.y = def.height * 0.915 + 0.5;
        cap.castShadow = true;
        g.add(cap);
      }

      // Carved entrance pylon with frieze lintel & dark recessed sanctum
      const portalZ = baseW * 0.46;
      const pL = new THREE.Mesh(new THREE.BoxGeometry(2.4, 7.6, 4.8), stone2);
      pL.position.set(-3.5, 4.0, portalZ);
      const pR = pL.clone();
      pR.position.x = 3.5;
      const pBand = new THREE.Mesh(new THREE.BoxGeometry(9.8, 2.2, 5.2), friezeMat);
      pBand.position.set(0, 8.2, portalZ);
      const pCap = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.7, 5.8), trimMat);
      pCap.position.set(0, 9.5, portalZ);
      const darkVoid = new THREE.Mesh(new THREE.BoxGeometry(4.6, 6.4, 0.4), new THREE.MeshBasicMaterial({ color: '#0c0907' }));
      darkVoid.position.set(0, 3.4, portalZ - 0.6);
      [pL, pR, pBand, pCap].forEach((m) => {
        m.castShadow = true;
        m.receiveShadow = true;
        g.add(m);
      });
      g.add(darkVoid);
      addTorchBrazier(g, -2.9, 0.65, portalZ + 3.0, mats.metal);
      addTorchBrazier(g, 2.9, 0.65, portalZ + 3.0, mats.metal);
      addLightShaft(g, 0, 0.7, portalZ - 1.5, 10, pal.accentHex);
      addInteriorRelicAltar(g, 0.65, portalZ - 1.5, trimMat, friezeMat, pal.accentHex);
      break;
    }

    case 'colossal_obelisk': {
      const apron = new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.5, 14.5), floorMat);
      apron.position.y = 0.25;
      apron.receiveShadow = true;
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(7.6, 3.4, 7.6), stone2);
      plinth.position.y = 2.0;
      plinth.castShadow = true;
      const band = new THREE.Mesh(new THREE.BoxGeometry(8.1, 0.9, 8.1), friezeMat);
      band.position.y = 3.85;
      const shaftMat = makeTiledMat(suite.friezeMap, suite.friezeBump, undefined, 1, 6, 0.76, 0.16, 0.26);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.95, def.height - 7.5, 4), shaftMat);
      shaft.rotation.y = Math.PI / 4;
      shaft.position.y = 4.1 + (def.height - 7.5) * 0.5;
      shaft.castShadow = true;
      shaft.receiveShadow = true;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(1.6, 4.4, 4), trimMat);
      tip.rotation.y = Math.PI / 4;
      tip.position.y = def.height - 1.5;
      g.add(apron, plinth, band, shaft, tip);
      for (const [cx, cz] of [[-5.6, -5.6], [5.6, -5.6], [-5.6, 5.6], [5.6, 5.6]]) {
        addColumn(g, cx, 0.5, cz, 7.8, 0.58, stone2, friezeMat, isDamaged && cx < 0);
      }
      addTorchBrazier(g, -2.5, 0.5, 6.2, mats.metal);
      addTorchBrazier(g, 2.5, 0.5, 6.2, mats.metal);
      addInteriorRelicAltar(g, 0.5, 5.3, trimMat, friezeMat, pal.accentHex);
      break;
    }

    case 'colossal_statue':
    case 'guardian_statue': {
      const buildFigure = (ox: number, fallen: boolean) => {
        const fig = new THREE.Group();
        fig.position.set(ox, 0, 0);
        if (fallen) {
          fig.rotation.z = Math.PI * 0.44;
          fig.position.y = 2.6;
        }
        const ped = new THREE.Mesh(new THREE.BoxGeometry(8.8, 3.8, 9.8), stone2);
        ped.position.y = 1.9;
        const pedTrim = new THREE.Mesh(new THREE.BoxGeometry(9.3, 0.9, 10.3), friezeMat);
        pedTrim.position.y = 3.9;
        const legs = new THREE.Mesh(new THREE.BoxGeometry(5.6, 8.2, 4.4), stone1);
        legs.position.set(0, 8.2, 0.6);
        const belt = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.0, 4.6), friezeMat);
        belt.position.set(0, 12.1, 0.2);
        const torso = new THREE.Mesh(new THREE.BoxGeometry(6.8, 7.6, 3.8), stone1);
        torso.position.set(0, 15.8, -0.4);
        const collar = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.1, 4.2), trimMat);
        collar.position.set(0, 19.3, -0.2);
        const head = new THREE.Mesh(new THREE.BoxGeometry(3.8, 4.4, 3.8), stone1);
        head.position.set(0, 21.8, -0.2);
        const crown = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.3, 3.8, 6), trimMat);
        crown.position.set(0, 25.4, -0.2);
        const beard = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.4, 1.0), stone2);
        beard.position.set(0, 19.1, 1.7);
        fig.add(ped, pedTrim, legs, belt, torso, collar, head, crown, beard);
        fig.traverse((c) => {
          if (c instanceof THREE.Mesh) {
            c.castShadow = true;
            c.receiveShadow = true;
          }
        });
        return fig;
      };
      if (def.archetype === 'guardian_statue') {
        g.add(buildFigure(-7.2, false));
        g.add(buildFigure(7.8, true));
      } else {
        g.add(buildFigure(0, false));
      }
      addTorchBrazier(g, -4.5, 0.35, 6.2, mats.metal);
      addTorchBrazier(g, 4.5, 0.35, 6.2, mats.metal);
      addInteriorRelicAltar(g, 0.35, 5.8, trimMat, friezeMat, pal.accentHex);
      break;
    }

    case 'sphinx_sculpture': {
      const base = new THREE.Mesh(new THREE.BoxGeometry(15.2, 1.4, 25.2), floorMat);
      base.position.y = 0.7;
      base.receiveShadow = true;
      const body = new THREE.Mesh(new THREE.BoxGeometry(8.5, 5.6, 16), stone1);
      body.position.set(0, 4.1, -2);
      const bodyTrim = new THREE.Mesh(new THREE.BoxGeometry(8.9, 1.0, 16.4), friezeMat);
      bodyTrim.position.set(0, 6.8, -2);
      const back = new THREE.Mesh(new THREE.BoxGeometry(9.6, 6.2, 4.5), stone1);
      back.position.set(0, 4.6, 4.5);
      for (const sx of [-3.4, 3.4]) {
        const paw = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.2, 8.2), stone2);
        paw.position.set(sx, 2.2, 8.6);
        paw.castShadow = true;
        paw.receiveShadow = true;
        g.add(paw);
      }
      const head = new THREE.Mesh(new THREE.BoxGeometry(4.8, 5.4, 4.8), stone1);
      head.position.set(0, 9.6, 5.8);
      const nemes = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.5, 5.8, 6), friezeMat);
      nemes.position.set(0, 9.2, 4.9);
      const uraeus = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.8, 0.8), trimMat);
      uraeus.position.set(0, 12.1, 8.0);
      g.add(base, body, bodyTrim, back, head, nemes, uraeus);
      addTorchBrazier(g, -1.8, 1.4, 9.6, mats.metal);
      addTorchBrazier(g, 1.8, 1.4, 9.6, mats.metal);
      addInteriorRelicAltar(g, 1.4, 7.6, trimMat, friezeMat, pal.accentHex);
      break;
    }

    case 'stone_gateway':
    case 'ruined_city_gate':
    case 'sandstone_arch': {
      const span = 12;
      const pylonH = def.height;
      const roadPad = new THREE.Mesh(new THREE.BoxGeometry(span * 2.2, 0.4, 14), floorMat);
      roadPad.position.y = 0.2;
      roadPad.receiveShadow = true;
      g.add(roadPad);

      const pL = new THREE.Mesh(new THREE.BoxGeometry(5.8, pylonH, 6.4), stone1);
      pL.position.set(-span * 0.65, pylonH * 0.5, 0);
      const pR = new THREE.Mesh(
        new THREE.BoxGeometry(5.8, def.archetype === 'ruined_city_gate' ? pylonH * 0.72 : pylonH, 6.4),
        stone1,
      );
      pR.position.set(span * 0.65, (def.archetype === 'ruined_city_gate' ? pylonH * 0.72 : pylonH) * 0.5, 0);
      // Carved plinth bases & frieze collars around both gate pylons
      const bL = new THREE.Mesh(new THREE.BoxGeometry(6.4, 1.6, 7.0), stone2);
      bL.position.set(-span * 0.65, 0.8, 0);
      const bR = bL.clone();
      bR.position.x = span * 0.65;
      const fL = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.6, 6.8), friezeMat);
      fL.position.set(-span * 0.65, pylonH * 0.58, 0);
      const fR = fL.clone();
      fR.position.x = span * 0.65;
      fR.position.y = Math.min(pylonH * 0.58, pylonH * 0.5);

      [pL, pR, bL, bR, fL, fR].forEach((m) => {
        m.castShadow = true;
        m.receiveShadow = true;
        g.add(m);
      });

      if (def.archetype === 'sandstone_arch') {
        const arch = new THREE.Mesh(new THREE.TorusGeometry(span * 0.62, 2.55, 10, 22, Math.PI), stone2);
        arch.position.set(0, pylonH * 0.52, 0);
        arch.castShadow = true;
        g.add(arch);
      } else if (def.archetype === 'stone_gateway') {
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(span * 1.95, 3.8, 7.0), friezeMat);
        lintel.position.set(0, pylonH - 2.4, 0);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(span * 2.1, 0.9, 7.8), trimMat);
        cap.position.set(0, pylonH - 0.1, 0);
        lintel.castShadow = true;
        g.add(lintel, cap);
      } else {
        const stub = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.8, 5.2), friezeMat);
        stub.position.set(-span * 0.35, pylonH - 2.2, 0);
        stub.rotation.z = -0.14;
        g.add(stub);
      }
      addTorchBrazier(g, -4.6, 0.4, 4.2, mats.metal);
      addTorchBrazier(g, 4.6, 0.4, 4.2, mats.metal);
      if (def.hasInterior) addInteriorRelicAltar(g, 0.4, 0, trimMat, friezeMat, pal.accentHex);
      break;
    }

    case 'amphitheatre':
    case 'circular_observatory':
    case 'calendar_monument': {
      const rings = def.archetype === 'amphitheatre' ? 5 : 1;
      for (let i = 0; i < rings; i++) {
        const rad = def.radius * (0.95 - i * 0.14);
        const h = def.archetype === 'amphitheatre' ? (rings - i) * 2.1 : 6.5;
        const arc = def.archetype === 'amphitheatre' ? Math.PI * 1.55 : Math.PI * 2;
        const wMat = makeTiledMat(
          i % 2 === 0 ? suite.stonePrimaryMap : suite.stoneSecondaryMap,
          i % 2 === 0 ? suite.stonePrimaryBump : suite.stoneSecondaryBump,
          i % 2 === 0 ? suite.stonePrimaryRough : suite.stoneSecondaryRough,
          Math.max(4, Math.round(rad * 0.45)),
          2,
          pal.roughness,
          pal.metalness,
          0.24,
          THREE.DoubleSide,
        );
        const wall = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad + 0.65, h, 22, 1, true, 0, arc), wMat);
        wall.position.y = h * 0.5;
        wall.castShadow = true;
        wall.receiveShadow = true;
        g.add(wall);
      }
      if (def.archetype === 'circular_observatory') {
        const arm1 = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.48, 8, 30), trimMat);
        arm1.position.y = 12.2;
        arm1.rotation.x = Math.PI * 0.28;
        const arm2 = new THREE.Mesh(new THREE.TorusGeometry(5.1, 0.36, 8, 26), trimMat);
        arm2.position.y = 12.2;
        arm2.rotation.y = Math.PI * 0.35;
        g.add(arm1, arm2);
        addLightShaft(g, 0, 0.5, 0, 16, pal.accentHex);
      } else if (def.archetype === 'calendar_monument') {
        for (let m = 0; m < 12; m++) {
          const a = (m / 12) * Math.PI * 2;
          const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.5, 7.2 + (m % 3) * 1.5, 0.95), m % 2 === 0 ? stone1 : friezeMat);
          pillar.position.set(Math.cos(a) * 11, 3.6, Math.sin(a) * 11);
          pillar.lookAt(0, 3.6, 0);
          pillar.castShadow = true;
          g.add(pillar);
        }
      }
      const floor = new THREE.Mesh(new THREE.CylinderGeometry(def.radius * 0.56, def.radius * 0.6, 0.6, 22), floorMat);
      floor.position.y = 0.3;
      floor.receiveShadow = true;
      g.add(floor);
      addTorchBrazier(g, -4.5, 0.6, 4.5, mats.metal);
      addTorchBrazier(g, 4.5, 0.6, 4.5, mats.metal);
      addInteriorRelicAltar(g, 0.6, 0, trimMat, friezeMat, pal.accentHex);
      break;
    }

    case 'water_aqueduct':
    case 'stone_bridge': {
      const arches = 5;
      const spacing = 7.4;
      const totalL = arches * spacing;
      for (let i = 0; i <= arches; i++) {
        const px = -totalL * 0.5 + i * spacing;
        const pier = new THREE.Mesh(new THREE.BoxGeometry(2.3, def.height, 4.4), stone1);
        pier.position.set(px, def.height * 0.5, 0);
        pier.castShadow = true;
        pier.receiveShadow = true;
        g.add(pier);
        const capBand = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.7, 4.9), friezeMat);
        capBand.position.set(px, def.height * 0.55, 0);
        g.add(capBand);
        if (i < arches) {
          const arch = new THREE.Mesh(new THREE.TorusGeometry(spacing * 0.42, 0.9, 8, 16, Math.PI), stone2);
          arch.position.set(px + spacing * 0.5, def.height * 0.52, 0);
          g.add(arch);
        }
      }
      const deck = new THREE.Mesh(new THREE.BoxGeometry(totalL + 2.4, 1.5, 5.0), floorMat);
      deck.position.y = def.height - 0.6;
      deck.castShadow = true;
      deck.receiveShadow = true;
      g.add(deck);
      if (def.archetype === 'water_aqueduct') {
        const waterTrough = new THREE.Mesh(new THREE.BoxGeometry(totalL + 1, 0.45, 2.6), mats.water);
        waterTrough.position.y = def.height + 0.18;
        g.add(waterTrough);
      }
      break;
    }

    case 'astronomical_tower': {
      const levels = 5;
      for (let l = 0; l < levels; l++) {
        const r = 6.2 - l * 0.85;
        const h = def.height / levels;
        const drum = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.92, r, h, 14), l % 2 === 0 ? stone1 : stone2);
        drum.position.y = l * h + h * 0.5;
        drum.castShadow = true;
        drum.receiveShadow = true;
        g.add(drum);
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.5, r + 0.36, 0.82, 14), friezeMat);
        rim.position.y = (l + 1) * h;
        g.add(rim);
      }
      const beacon = new THREE.Mesh(
        new THREE.OctahedronGeometry(1.45, 1),
        new THREE.MeshStandardMaterial({
          color: pal.accentHex,
          emissive: pal.accentHex,
          emissiveIntensity: 0.72,
          metalness: 0.5,
          roughness: 0.18,
        }),
      );
      beacon.position.y = def.height + 2.2;
      g.add(beacon);
      addTorchBrazier(g, -4.5, 0.35, 6.2, mats.metal);
      addTorchBrazier(g, 4.5, 0.35, 6.2, mats.metal);
      addInteriorRelicAltar(g, 0.35, 5.2, trimMat, friezeMat, pal.accentHex);
      break;
    }

    case 'memorial_plaza': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(def.radius * 0.95, def.radius, 0.7, 16), floorMat);
      base.position.y = 0.35;
      base.receiveShadow = true;
      g.add(base);
      const ring2 = new THREE.Mesh(new THREE.CylinderGeometry(def.radius * 0.62, def.radius * 0.68, 0.6, 12), stone2);
      ring2.position.y = 0.95;
      g.add(ring2);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const stele = new THREE.Mesh(new THREE.BoxGeometry(1.7, 5.2 + (i % 2) * 1.4, 0.7), i % 2 === 0 ? friezeMat : stone1);
        stele.position.set(Math.cos(a) * def.radius * 0.56, 3.0, Math.sin(a) * def.radius * 0.56);
        stele.lookAt(0, 3.0, 0);
        stele.castShadow = true;
        g.add(stele);
      }
      const cenotaph = new THREE.Mesh(new THREE.BoxGeometry(4.2, 6.8, 2.4), stone1);
      cenotaph.position.y = 4.2;
      cenotaph.castShadow = true;
      const crown = new THREE.Mesh(new THREE.ConeGeometry(2.6, 3.2, 4), trimMat);
      crown.rotation.y = Math.PI / 4;
      crown.position.y = 9.0;
      g.add(cenotaph, crown);
      addTorchBrazier(g, -4.2, 0.7, 5.4, mats.metal);
      addTorchBrazier(g, 4.2, 0.7, 5.4, mats.metal);
      addInteriorRelicAltar(g, 1.25, 3.2, trimMat, friezeMat, pal.accentHex);
      break;
    }

    case 'fortress_bastion': {
      const w = def.radius * 1.5;
      const d = def.radius * 1.3;
      const wallH = 10.5;
      const floor = new THREE.Mesh(new THREE.BoxGeometry(w + 2, 0.8, d + 2), floorMat);
      floor.position.y = 0.4;
      floor.receiveShadow = true;
      g.add(floor);
      // Four angular corner bastion towers with battlements
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const tw = new THREE.Mesh(new THREE.BoxGeometry(6.2, def.height, 6.2), stone1);
          tw.position.set(sx * w * 0.46, def.height * 0.5, sz * d * 0.44);
          tw.castShadow = true;
          tw.receiveShadow = true;
          g.add(tw);
          const cap = new THREE.Mesh(new THREE.BoxGeometry(6.9, 1.3, 6.9), friezeMat);
          cap.position.set(sx * w * 0.46, def.height + 0.5, sz * d * 0.44);
          g.add(cap);
          for (let b = -1; b <= 1; b += 2) {
            const merlon = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.5, 1.2), stone2);
            merlon.position.set(sx * w * 0.46 + b * 2.1, def.height + 1.85, sz * d * 0.44 + 2.8);
            g.add(merlon);
          }
        }
      }
      // Curtain walls leaving open southern gate
      const backW = new THREE.Mesh(new THREE.BoxGeometry(w * 0.85, wallH, 2.2), stone2);
      backW.position.set(0, wallH * 0.5, -d * 0.44);
      const lW = new THREE.Mesh(new THREE.BoxGeometry(2.2, wallH, d * 0.78), stone2);
      lW.position.set(-w * 0.46, wallH * 0.5, 0);
      const rW = lW.clone();
      rW.position.x = w * 0.46;
      const gateLintel = new THREE.Mesh(new THREE.BoxGeometry(11.5, 2.8, 3.0), friezeMat);
      gateLintel.position.set(0, wallH - 1.2, d * 0.44);
      [backW, lW, rW, gateLintel].forEach((m) => { m.castShadow = true; m.receiveShadow = true; g.add(m); });
      addTorchBrazier(g, -4.4, 0.8, d * 0.46 + 2.2, mats.metal);
      addTorchBrazier(g, 4.4, 0.8, d * 0.46 + 2.2, mats.metal);
      addInteriorRelicAltar(g, 0.8, -d * 0.16, trimMat, friezeMat, pal.accentHex);
      break;
    }

    case 'monumental_fountain': {
      const apron = new THREE.Mesh(new THREE.CylinderGeometry(def.radius * 0.92, def.radius, 0.5, 18), floorMat);
      apron.position.y = 0.25;
      apron.receiveShadow = true;
      g.add(apron);
      const outerRim = new THREE.Mesh(new THREE.TorusGeometry(def.radius * 0.62, 0.9, 10, 28), stone1);
      outerRim.rotation.x = Math.PI / 2;
      outerRim.position.y = 1.1;
      g.add(outerRim);
      const basinWater = new THREE.Mesh(new THREE.CylinderGeometry(def.radius * 0.59, def.radius * 0.59, 0.3, 24), mats.water);
      basinWater.position.y = 0.85;
      g.add(basinWater);
      for (let t = 0; t < 3; t++) {
        const r = 4.6 - t * 1.4;
        const bowl = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.52, 1.1, 14), t % 2 === 0 ? stone2 : friezeMat);
        bowl.position.y = 2.1 + t * 2.4;
        bowl.castShadow = true;
        g.add(bowl);
      }
      const finial = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 1), trimMat);
      finial.position.y = 9.2;
      finial.name = 'monument_relic';
      g.add(finial);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
        addColumn(g, Math.cos(a) * def.radius * 0.78, 0.5, Math.sin(a) * def.radius * 0.78, 6.2, 0.52, stone1, friezeMat, isDamaged && i === 1);
      }
      break;
    }

    case 'ceremonial_pool': {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(def.radius * 1.7, 0.6, def.radius * 1.9), floorMat);
      deck.position.y = 0.3;
      deck.receiveShadow = true;
      g.add(deck);
      const poolWater = new THREE.Mesh(new THREE.BoxGeometry(def.radius * 0.92, 0.25, def.radius * 1.25), mats.water);
      poolWater.position.y = 0.55;
      g.add(poolWater);
      for (const sx of [-1, 1]) {
        for (let i = -2; i <= 2; i++) {
          addColumn(g, sx * def.radius * 0.65, 0.6, i * 4.8, 6.8, 0.54, stone1, friezeMat, isDamaged && i === 2 && sx > 0);
        }
        const beam = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.9, def.radius * 1.45), friezeMat);
        beam.position.set(sx * def.radius * 0.65, 8.0, 0);
        g.add(beam);
      }
      const stele = new THREE.Mesh(new THREE.BoxGeometry(3.2, 7.6, 1.1), trimMat);
      stele.position.set(0, 4.4, -def.radius * 0.72);
      g.add(stele);
      addTorchBrazier(g, -4.2, 0.6, def.radius * 0.72, mats.metal);
      addTorchBrazier(g, 4.2, 0.6, def.radius * 0.72, mats.metal);
      break;
    }

    case 'royal_palace': {
      const w = def.radius * 1.75;
      const d = def.radius * 1.35;
      const h = 13.5;
      const floor = new THREE.Mesh(new THREE.BoxGeometry(w + 4, 1.0, d + 4), floorMat);
      floor.position.y = 0.5;
      floor.receiveShadow = true;
      g.add(floor);
      // Central throne pavilion
      const backW = new THREE.Mesh(new THREE.BoxGeometry(w * 0.65, h, 1.8), stone1);
      backW.position.set(0, h * 0.5 + 0.5, -d * 0.45);
      const wingL = new THREE.Mesh(new THREE.BoxGeometry(w * 0.28, h * 0.78, d * 0.85), stone2);
      wingL.position.set(-w * 0.42, h * 0.39 + 0.5, 0);
      const wingR = wingL.clone();
      wingR.position.x = w * 0.42;
      const roof = new THREE.Mesh(new THREE.BoxGeometry(w * 0.68, 1.4, d * 0.72), friezeMat);
      roof.position.set(0, h + 1.0, -d * 0.12);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(5.6, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), trimMat);
      dome.position.set(0, h + 1.6, -d * 0.12);
      [backW, wingL, wingR, roof, dome].forEach((m) => { m.castShadow = true; m.receiveShadow = true; g.add(m); });
      for (let i = -2; i <= 2; i++) {
        addColumn(g, i * 4.4, 1.0, d * 0.38, 10.2, 0.72, stone1, trimMat, isDamaged && i === 2);
      }
      for (let st = 0; st < 5; st++) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.24, 1.1), floorMat);
        step.position.set(0, 0.12 + st * 0.2, d * 0.52 + 4.8 - st * 1.05);
        g.add(step);
      }
      addTorchBrazier(g, -4.8, 1.0, d * 0.42 + 1.8, mats.metal);
      addTorchBrazier(g, 4.8, 1.0, d * 0.42 + 1.8, mats.metal);
      addLightShaft(g, 0, 1.0, -2.5, h + 1, pal.accentHex);
      addInteriorRelicAltar(g, 1.0, -d * 0.26, trimMat, friezeMat, pal.accentHex);
      break;
    }

    default: {
      const w = def.radius * 1.45;
      const d = def.radius * 1.3;
      const h = Math.min(16, def.height * 0.78);
      const floor = new THREE.Mesh(new THREE.BoxGeometry(w + 2.8, 0.9, d + 2.8), floorMat);
      floor.position.y = 0.45;
      floor.receiveShadow = true;
      g.add(floor);

      const backW = new THREE.Mesh(new THREE.BoxGeometry(w, h, 1.5), stone1);
      backW.position.set(0, h * 0.5 + 0.5, -d * 0.5 + 0.75);
      const leftW = new THREE.Mesh(new THREE.BoxGeometry(1.5, h, d), stone1);
      leftW.position.set(-w * 0.5 + 0.75, h * 0.5 + 0.5, 0);
      const rightW = leftW.clone();
      rightW.position.x = w * 0.5 - 0.75;
      const sideSeg = Math.max(2.2, (w - 7.2) * 0.5);
      const fL = new THREE.Mesh(new THREE.BoxGeometry(sideSeg, h, 1.5), stone1);
      fL.position.set(-w * 0.5 + sideSeg * 0.5, h * 0.5 + 0.5, d * 0.5 - 0.75);
      const fR = fL.clone();
      fR.position.x = w * 0.5 - sideSeg * 0.5;
      const fBand = new THREE.Mesh(new THREE.BoxGeometry(w + 1.4, 2.3, 2.3), friezeMat);
      fBand.position.set(0, h - 0.9, d * 0.5 - 0.75);
      const fCap = new THREE.Mesh(new THREE.BoxGeometry(w + 2.2, 0.75, 2.8), trimMat);
      fCap.position.set(0, h + 0.55, d * 0.5 - 0.75);

      const pBack = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 1.4, 1.9), stone2);
      pBack.position.set(0, 1.2, -d * 0.5 + 0.75);
      const pLeft = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.4, d + 0.6), stone2);
      pLeft.position.set(-w * 0.5 + 0.75, 1.2, 0);
      const pRight = pLeft.clone();
      pRight.position.x = w * 0.5 - 0.75;

      [backW, leftW, rightW, fL, fR, fBand, fCap, pBack, pLeft, pRight].forEach((m) => {
        m.castShadow = true;
        m.receiveShadow = true;
        g.add(m);
      });

      if (def.archetype !== 'royal_courtyard' && def.archetype !== 'ceremonial_staircase') {
        const roofL = new THREE.Mesh(new THREE.BoxGeometry(w * 0.42, 1.2, d * 0.94), stone2);
        roofL.position.set(-w * 0.28, h + 0.9, 0);
        const roofR = roofL.clone();
        roofR.position.x = w * 0.28;
        g.add(roofL, roofR);
      }

      const colSpan = Math.max(3, Math.floor(w / 7));
      for (let i = 0; i < colSpan; i++) {
        const cx = -w * 0.35 + (i / Math.max(1, colSpan - 1)) * w * 0.7;
        addColumn(g, cx, 0.9, -d * 0.16, h * 0.85, 0.68, stone2, friezeMat, isDamaged && i === colSpan - 1);
        addColumn(g, cx, 0.9, d * 0.5 + 2.4, h * 0.8, 0.62, stone1, friezeMat, isDamaged && i === 0);
      }

      for (let st = 0; st < 4; st++) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.28, 1.2), floorMat);
        step.position.set(0, 0.14 + st * 0.2, d * 0.5 + 4.4 - st * 1.15);
        step.receiveShadow = true;
        g.add(step);
      }

      // Interior storytelling furniture (stone reading table, scroll shelves & amphorae)
      const tbl = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, 1.3), stone2);
      tbl.position.set(-w * 0.24, 1.35, -d * 0.08);
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.65, 3.2, 3.4), mats.wood);
      shelf.position.set(w * 0.34, 2.5, -d * 0.18);
      for (let ji = 0; ji < 2; ji++) {
        const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.85, 8), mats.terracotta);
        jar.position.set(-w * 0.3 + ji * 0.8, 1.32, d * 0.22);
        g.add(jar);
      }
      g.add(tbl, shelf);

      addTorchBrazier(g, -3.2, 0.9, d * 0.5 + 1.4, mats.metal);
      addTorchBrazier(g, 3.2, 0.9, d * 0.5 + 1.4, mats.metal);
      addTorchBrazier(g, -4.2, 0.9, -d * 0.22, mats.metal);
      addTorchBrazier(g, 4.2, 0.9, -d * 0.22, mats.metal);
      addLightShaft(g, 0, 0.9, -1.2, h + 1, pal.accentHex);
      addInteriorRelicAltar(g, 0.9, -d * 0.32, trimMat, friezeMat, pal.accentHex);
      break;
    }
  }

  // Carved boundary stelae & broken pottery around monument grounds
  const stRng = mulberry32(seed + 443);
  for (let s = 0; s < 4; s++) {
    const sa = (s / 4) * Math.PI * 2 + 0.4;
    const sd = def.radius * 1.12;
    const stele = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.1 + stRng() * 1.1, 0.45), s % 2 === 0 ? friezeMat : stone2);
    stele.position.set(Math.cos(sa) * sd, 1.0, Math.sin(sa) * sd);
    stele.rotation.y = -sa;
    stele.rotation.z = (stRng() - 0.5) * 0.14;
    stele.castShadow = true;
    g.add(stele);
    if (s < 3) {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 0.65, 8), mats.terracotta);
      pot.position.set(Math.cos(sa + 0.2) * (sd - 1.2), 0.3, Math.sin(sa + 0.2) * (sd - 1.2));
      pot.rotation.z = s === 1 ? 1.1 : 0.1;
      g.add(pot);
    }
  }

  // Small desert tufts growing through ancient masonry cracks
  const weedMat = new THREE.MeshStandardMaterial({ color: '#5f6f42', roughness: 0.94 });
  for (let wi = 0; wi < 4; wi++) {
    const wa = stRng() * Math.PI * 2;
    const wd = def.radius * (0.7 + stRng() * 0.22);
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.72, 5), weedMat);
    tuft.position.set(Math.cos(wa) * wd, 0.32, Math.sin(wa) * wd);
    g.add(tuft);
  }

  // Windblown sand drifts banking against the monument base
  addSandDrifts(g, def.radius, sandDriftMat, seed);

  // Scattered weathered masonry blocks around damaged ruins
  if (isDamaged) {
    addFallenBlocks(g, def.radius * 0.95, 8, stone2, seed);
  }

  // ── Dynamic Visible Restoration Overlays (hidden until player restores stages!) ──
  const restorePillars = new THREE.Group();
  restorePillars.name = 'restore_pillars';
  restorePillars.visible = false;
  for (const sx of [-1, 1]) {
    addColumn(restorePillars, sx * (def.radius * 0.68), 0.5, def.radius * 0.62, Math.min(11, def.height * 0.65), 0.68, trimMat, friezeMat, false);
  }
  g.add(restorePillars);

  const restoreFrieze = new THREE.Group();
  restoreFrieze.name = 'restore_frieze';
  restoreFrieze.visible = false;
  const gleamBand = new THREE.Mesh(
    new THREE.BoxGeometry(Math.min(16, def.radius * 1.15), 1.6, 1.4),
    new THREE.MeshStandardMaterial({
      color: pal.accentHex,
      emissive: pal.trimHex,
      emissiveIntensity: 0.25,
      metalness: 0.62,
      roughness: 0.28,
    }),
  );
  gleamBand.position.set(0, Math.min(9.5, def.height * 0.52), def.radius * 0.56);
  restoreFrieze.add(gleamBand);
  g.add(restoreFrieze);

  const restoreSanctum = new THREE.Group();
  restoreSanctum.name = 'restore_sanctum';
  restoreSanctum.visible = false;
  const beaconCrown = new THREE.Mesh(
    new THREE.OctahedronGeometry(1.5, 1),
    new THREE.MeshStandardMaterial({
      color: pal.accentHex,
      emissive: pal.accentHex,
      emissiveIntensity: 0.85,
      metalness: 0.72,
      roughness: 0.16,
    }),
  );
  beaconCrown.position.set(0, def.height + 2.4, 0);
  beaconCrown.name = 'monument_relic';
  restoreSanctum.add(beaconCrown);
  addLightShaft(restoreSanctum, 0, 1.0, 0, def.height + 6, pal.accentHex);
  g.add(restoreSanctum);

  return g;
}

/** Build all 108 smaller scattered ancient structures (shrines, arches, stelae, watchtowers, dry basins) */
export function buildSmallAncientStructuresGroup(mats: PbrMaterialSet, isLowQuality: boolean): THREE.Group {
  const grp = new THREE.Group();
  grp.name = 'small_ancient_structures';
  const count = isLowQuality ? 64 : SMALL_ANCIENT_STRUCTURES.length;
  const sharedMats = new Map<CivilizationStyle, THREE.MeshStandardMaterial>();
  for (const style of Object.keys(CIVILIZATION_PALETTES) as CivilizationStyle[]) {
    const pal = CIVILIZATION_PALETTES[style];
    sharedMats.set(
      style,
      new THREE.MeshStandardMaterial({
        color: pal.primaryStone,
        map: mats.sandstone.map,
        bumpMap: mats.sandstone.bumpMap,
        bumpScale: 0.12,
        roughness: pal.roughness,
        metalness: pal.metalness,
      }),
    );
  }
  const colGeo = new THREE.CylinderGeometry(0.46, 0.56, 3.8, 10);
  const steleGeo = new THREE.BoxGeometry(1.3, 3.4, 0.48);
  const baseGeo = new THREE.BoxGeometry(2.8, 0.55, 2.8);
  const archGeo = new THREE.TorusGeometry(2.2, 0.5, 6, 14, Math.PI);
  const basinGeo = new THREE.TorusGeometry(2.1, 0.36, 6, 16);
  const towerGeo = new THREE.CylinderGeometry(1.6, 2.1, 5.2, 8);
  const obGeo = new THREE.CylinderGeometry(0.32, 0.72, 4.4, 4);
  const cairnGeo = new THREE.DodecahedronGeometry(0.95, 0);

  for (let i = 0; i < count; i++) {
    const s = SMALL_ANCIENT_STRUCTURES[i];
    const safe = relocateOutsidePath(s.x, s.z, 3.0 * s.scale, 4.0, 56);
    if (isInsidePathClearance(safe.x, safe.z, 3.0 * s.scale, 3.4)) continue;
    const m = sharedMats.get(s.civilization) || mats.sandstone;
    const item = new THREE.Group();
    const gy = getTerrainHeight(safe.x, safe.z);
    item.position.set(safe.x, gy - 0.15, safe.z);
    item.rotation.y = s.rotY;
    item.scale.setScalar(s.scale);

    switch (s.kind) {
      case 'mini_shrine': {
        const b = new THREE.Mesh(baseGeo, m);
        b.position.y = 0.25;
        const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 3.0, 0.5), m);
        p1.position.set(-0.9, 1.8, 0);
        const p2 = p1.clone();
        p2.position.x = 0.9;
        const top = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.55, 1.1), m);
        top.position.y = 3.5;
        item.add(b, p1, p2, top);
        break;
      }
      case 'fallen_column': {
        const c1 = new THREE.Mesh(colGeo, m);
        c1.position.set(-0.8, 1.8, 0);
        const c2 = new THREE.Mesh(colGeo, m);
        c2.rotation.z = Math.PI * 0.48;
        c2.position.set(1.2, 0.46, 0.3);
        item.add(c1, c2);
        break;
      }
      case 'boundary_stele': {
        const st = new THREE.Mesh(steleGeo, m);
        st.position.y = 1.65;
        st.rotation.z = 0.08;
        item.add(st);
        break;
      }
      case 'broken_arch': {
        const ar = new THREE.Mesh(archGeo, m);
        ar.position.y = 1.6;
        item.add(ar);
        break;
      }
      case 'dry_basin': {
        const bn = new THREE.Mesh(basinGeo, m);
        bn.rotation.x = Math.PI * 0.5;
        bn.position.y = 0.32;
        item.add(bn);
        break;
      }
      case 'collapsed_watchtower': {
        const tw = new THREE.Mesh(towerGeo, m);
        tw.position.y = 2.4;
        tw.rotation.x = 0.07;
        item.add(tw);
        break;
      }
      case 'obelisk_fragment': {
        const ob = new THREE.Mesh(obGeo, m);
        ob.rotation.y = Math.PI / 4;
        ob.position.y = 2.1;
        item.add(ob);
        break;
      }
      default: {
        const c1 = new THREE.Mesh(cairnGeo, m);
        c1.position.y = 0.65;
        const c2 = new THREE.Mesh(cairnGeo, m);
        c2.scale.setScalar(0.65);
        c2.position.set(0.15, 1.65, 0.05);
        item.add(c1, c2);
      }
    }
    grp.add(item);
  }
  return grp;
}

/** Generate lightweight solid perimeter colliders for monuments while preserving open walkable doorways */
export function buildMonumentColliders(): WorldBoxCollider[] {
  const out: WorldBoxCollider[] = [];
  for (const m of ANCIENT_MONUMENTS) {
    const baseY = getTerrainHeight(m.x, m.z);
    if (m.archetype === 'great_pyramid' || m.archetype === 'step_pyramid' || m.archetype === 'colossal_obelisk') {
      const coreR = m.archetype === 'colossal_obelisk' ? 3.8 : m.radius * 0.52;
      out.push({
        id: `mon_core_${m.id}`,
        minX: m.x - coreR,
        maxX: m.x + coreR,
        minY: baseY - 2,
        maxY: baseY + m.height,
        minZ: m.z - coreR,
        maxZ: m.z + coreR,
        solid: true,
        kind: 'world',
        label: m.name,
      });
    } else if (m.archetype === 'stone_gateway' || m.archetype === 'ruined_city_gate' || m.archetype === 'sandstone_arch') {
      for (const side of [-1, 1]) {
        const lx = side * 7.8;
        const wx = m.x + Math.cos(m.rotY) * lx;
        const wz = m.z - Math.sin(m.rotY) * lx;
        out.push({
          id: `mon_pier_${m.id}_${side}`,
          minX: wx - 2.9,
          maxX: wx + 2.9,
          minY: baseY - 2,
          maxY: baseY + m.height,
          minZ: wz - 2.9,
          maxZ: wz + 2.9,
          solid: true,
          kind: 'world',
          label: m.name,
        });
      }
    } else if (m.hasInterior && m.archetype !== 'amphitheatre' && m.archetype !== 'circular_observatory' && m.archetype !== 'calendar_monument') {
      const backDist = m.radius * 0.58;
      const bx = m.x - Math.sin(m.rotY) * backDist;
      const bz = m.z - Math.cos(m.rotY) * backDist;
      out.push({
        id: `mon_back_${m.id}`,
        minX: bx - 4.2,
        maxX: bx + 4.2,
        minY: baseY - 2,
        maxY: baseY + 14,
        minZ: bz - 2.2,
        maxZ: bz + 2.2,
        solid: true,
        kind: 'world',
        label: m.name,
      });
    }
  }
  return out;
}
