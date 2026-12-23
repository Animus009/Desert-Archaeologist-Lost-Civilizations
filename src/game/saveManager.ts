import {
  DEFAULT_HUD_CONFIG,
  type GameMode,
  type HudConfig,
  type SaveSlotSnapshot,
  type SaveSlotSummary,
} from '../shared/hudAndSaveTypes';
import type { PlayerProfile } from '../shared/types';

const SAVE_VERSION = 1;
const HUD_CONFIG_KEY = 'da_hud_config_v2';
const HUD_PRESETS_KEY = 'da_hud_presets_v2';
const FRIENDS_KEY = 'da_recent_friends_v1';

function slotKey(mode: GameMode, slot: 1 | 2 | 3): string {
  return `da_save_${mode}_slot_${slot}`;
}

function backupKey(mode: GameMode, slot: 1 | 2 | 3): string {
  return `da_save_${mode}_slot_${slot}_bak`;
}

/** Deterministic lightweight FNV-1a integrity checksum for corruption protection */
export function computeSaveChecksum(payload: Omit<SaveSlotSnapshot, 'checksum'>): string {
  const str = JSON.stringify({
    v: payload.version,
    m: payload.mode,
    s: payload.slotIndex,
    id: payload.player.id,
    lvl: payload.player.level,
    g: payload.player.gold,
    xp: payload.player.xp,
    inv: payload.player.inventory.length,
    exc: payload.excavatedSiteIds.length,
  });
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function validateSaveSnapshot(raw: unknown): SaveSlotSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as SaveSlotSnapshot;
  if (!s.player || !s.mode || !s.slotIndex || !s.checksum) return null;
  const { checksum, ...rest } = s;
  const expected = computeSaveChecksum(rest);
  if (checksum !== expected) return null;
  return s;
}

export function saveGameToSlot(
  mode: GameMode,
  slot: 1 | 2 | 3,
  profile: PlayerProfile,
  excavatedSiteIds: string[],
  regionName: string,
  playTimeSec: number,
  settings?: { graphicsQuality: 'low' | 'medium' | 'high' | 'ultra' | 'cinematic'; muted: boolean },
  label?: string,
): SaveSlotSnapshot {
  const base: Omit<SaveSlotSnapshot, 'checksum'> = {
    version: SAVE_VERSION,
    slotIndex: slot,
    mode,
    label: label || `${profile.name} — ${mode === 'free_roam' ? 'Free Roam' : 'Adventure'} #${slot}`,
    savedAt: Date.now(),
    playTimeSec,
    regionName,
    player: JSON.parse(JSON.stringify(profile)),
    excavatedSiteIds: [...excavatedSiteIds],
    settings,
  };
  const snap: SaveSlotSnapshot = { ...base, checksum: computeSaveChecksum(base) };
  const serialized = JSON.stringify(snap);

  // Rotate previous valid save into backup slot before overwriting
  try {
    const prev = localStorage.getItem(slotKey(mode, slot));
    if (prev) localStorage.setItem(backupKey(mode, slot), prev);
    localStorage.setItem(slotKey(mode, slot), serialized);
  } catch {
    // Handle storage quota silently
  }
  return snap;
}

export function loadGameFromSlot(mode: GameMode, slot: 1 | 2 | 3): { snapshot: SaveSlotSnapshot | null; recoveredFromBackup: boolean } {
  try {
    const raw = localStorage.getItem(slotKey(mode, slot));
    if (raw) {
      const parsed = validateSaveSnapshot(JSON.parse(raw));
      if (parsed) return { snapshot: parsed, recoveredFromBackup: false };
    }
    const bak = localStorage.getItem(backupKey(mode, slot));
    if (bak) {
      const parsedBak = validateSaveSnapshot(JSON.parse(bak));
      if (parsedBak) {
        localStorage.setItem(slotKey(mode, slot), bak);
        return { snapshot: parsedBak, recoveredFromBackup: true };
      }
    }
  } catch {
    // Attempt backup recovery on JSON parse error
    try {
      const bak = localStorage.getItem(backupKey(mode, slot));
      if (bak) {
        const parsedBak = validateSaveSnapshot(JSON.parse(bak));
        if (parsedBak) return { snapshot: parsedBak, recoveredFromBackup: true };
      }
    } catch {
      return { snapshot: null, recoveredFromBackup: false };
    }
  }
  return { snapshot: null, recoveredFromBackup: false };
}

export function listSaveSlots(mode: GameMode): SaveSlotSummary[] {
  return ([1, 2, 3] as const).map((slotIndex) => {
    const raw = localStorage.getItem(slotKey(mode, slotIndex));
    if (!raw) return { slotIndex, mode, empty: true };
    const { snapshot } = loadGameFromSlot(mode, slotIndex);
    if (!snapshot) return { slotIndex, mode, empty: false, corrupted: true };
    return {
      slotIndex,
      mode,
      empty: false,
      label: snapshot.label,
      savedAt: snapshot.savedAt,
      level: snapshot.player.level,
      gold: snapshot.player.gold,
      discoveries: snapshot.player.discoveredSites.length + (snapshot.player.discoveredLandmarks?.length ?? 0),
      regionName: snapshot.regionName,
      playTimeSec: snapshot.playTimeSec,
    };
  });
}

export function deleteSaveSlot(mode: GameMode, slot: 1 | 2 | 3): void {
  localStorage.removeItem(slotKey(mode, slot));
  localStorage.removeItem(backupKey(mode, slot));
}

export function exportSaveJson(mode: GameMode, slot: 1 | 2 | 3): string | null {
  const { snapshot } = loadGameFromSlot(mode, slot);
  return snapshot ? JSON.stringify(snapshot, null, 2) : null;
}

export function importSaveJson(mode: GameMode, slot: 1 | 2 | 3, jsonText: string): boolean {
  try {
    const parsed = validateSaveSnapshot(JSON.parse(jsonText));
    if (!parsed) return false;
    const normalized: Omit<SaveSlotSnapshot, 'checksum'> = {
      ...parsed,
      mode,
      slotIndex: slot,
      savedAt: Date.now(),
    };
    const finalSnap: SaveSlotSnapshot = { ...normalized, checksum: computeSaveChecksum(normalized) };
    localStorage.setItem(slotKey(mode, slot), JSON.stringify(finalSnap));
    return true;
  } catch {
    return false;
  }
}

export function getLatestSave(mode: GameMode): SaveSlotSummary | null {
  const valid = listSaveSlots(mode).filter((s) => !s.empty && !s.corrupted && s.savedAt);
  if (valid.length === 0) return null;
  valid.sort((a, b) => (b.savedAt ?? 0) - (a.savedAt ?? 0));
  return valid[0];
}

// ── HUD Config & Custom Presets Persistence ────────────────────────────────
export function loadHudConfig(): HudConfig {
  try {
    const raw = localStorage.getItem(HUD_CONFIG_KEY);
    if (!raw) return DEFAULT_HUD_CONFIG;
    const parsed = JSON.parse(raw) as Partial<HudConfig>;
    const clamp = (val: unknown, fallback: number, min: number, max: number) =>
      typeof val === 'number' && Number.isFinite(val)
        ? Math.max(min, Math.min(max, val))
        : fallback;
    return {
      ...DEFAULT_HUD_CONFIG,
      ...parsed,
      // Always show HUD on fresh launch (player can still press F10 in-session for cinematic view)
      cinematicMode: false,
      opacity: clamp(parsed.opacity, DEFAULT_HUD_CONFIG.opacity, 0.55, 1),
      uiScale: clamp(parsed.uiScale, DEFAULT_HUD_CONFIG.uiScale, 0.8, 1.25),
      minimapSize: clamp(parsed.minimapSize, DEFAULT_HUD_CONFIG.minimapSize, 108, 184),
      sections: { ...DEFAULT_HUD_CONFIG.sections, ...(parsed.sections ?? {}) },
      accessibility: { ...DEFAULT_HUD_CONFIG.accessibility, ...(parsed.accessibility ?? {}) },
      notifyCategories: { ...DEFAULT_HUD_CONFIG.notifyCategories, ...(parsed.notifyCategories ?? {}) },
      offsets: { ...DEFAULT_HUD_CONFIG.offsets, ...(parsed.offsets ?? {}) },
      keybinds: { ...DEFAULT_HUD_CONFIG.keybinds, ...(parsed.keybinds ?? {}) },
    };
  } catch {
    return DEFAULT_HUD_CONFIG;
  }
}

export function saveHudConfig(cfg: HudConfig): void {
  try {
    localStorage.setItem(HUD_CONFIG_KEY, JSON.stringify(cfg));
  } catch {
    // ignore quota errors
  }
}

export function loadSavedHudPresets(): Array<{ name: string; config: HudConfig }> {
  try {
    const raw = localStorage.getItem(HUD_PRESETS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveCustomHudPreset(name: string, config: HudConfig): Array<{ name: string; config: HudConfig }> {
  const list = loadSavedHudPresets().filter((p) => p.name !== name);
  const next = [{ name, config }, ...list].slice(0, 6);
  localStorage.setItem(HUD_PRESETS_KEY, JSON.stringify(next));
  return next;
}

export function recordRecentPlayer(name: string): void {
  if (!name) return;
  try {
    const list: string[] = JSON.parse(localStorage.getItem(FRIENDS_KEY) || '[]');
    const next = [name, ...list.filter((n) => n !== name)].slice(0, 12);
    localStorage.setItem(FRIENDS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

export function loadRecentPlayers(): string[] {
  try {
    return JSON.parse(localStorage.getItem(FRIENDS_KEY) || '[]');
  } catch {
    return [];
  }
}
