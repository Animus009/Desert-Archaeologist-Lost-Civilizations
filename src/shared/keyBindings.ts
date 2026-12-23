export type KeybindAction =
  | 'moveForward'
  | 'moveBackward'
  | 'moveLeft'
  | 'moveRight'
  | 'sprint'
  | 'walkSlow'
  | 'jump'
  | 'crouchHold'
  | 'crouchToggle'
  | 'interact'
  | 'dropItem'
  | 'toggleDetector'
  | 'tool1'
  | 'tool2'
  | 'tool3'
  | 'tool4'
  | 'tool5'
  | 'backpack'
  | 'profile'
  | 'worldMap'
  | 'journal'
  | 'quests'
  | 'skills'
  | 'buildMenu'
  | 'crafting'
  | 'vehicleInv'
  | 'toggleCamera'
  | 'resetCamera'
  | 'buildRotateLeft'
  | 'buildRotateRight'
  | 'buildTilt'
  | 'buildSnapToggle'
  | 'buildHeightUp'
  | 'buildHeightDown'
  | 'buildFreeToggle'
  | 'buildDelete'
  | 'buildConfirm'
  | 'consumeOrLight'
  | 'toggleMarkers'
  | 'multiplayer'
  | 'emotes'
  | 'voiceToggle'
  | 'chat'
  | 'screenshot';

export interface KeybindMeta {
  action: KeybindAction;
  label: string;
  group: 'Movement' | 'Tools & Digging' | 'Menus' | 'Base Building' | 'Utility & Social';
  defaultCode: string;
}

export const KEYBIND_DEFINITIONS: KeybindMeta[] = [
  // Movement
  { action: 'moveForward', label: 'Move Forward', group: 'Movement', defaultCode: 'KeyW' },
  { action: 'moveBackward', label: 'Move Backward', group: 'Movement', defaultCode: 'KeyS' },
  { action: 'moveLeft', label: 'Move Left', group: 'Movement', defaultCode: 'KeyA' },
  { action: 'moveRight', label: 'Move Right', group: 'Movement', defaultCode: 'KeyD' },
  { action: 'sprint', label: 'Sprint', group: 'Movement', defaultCode: 'ShiftLeft' },
  { action: 'walkSlow', label: 'Walk Slowly', group: 'Movement', defaultCode: 'AltLeft' },
  { action: 'jump', label: 'Jump / Handbrake', group: 'Movement', defaultCode: 'Space' },
  { action: 'crouchHold', label: 'Crouch (Hold)', group: 'Movement', defaultCode: 'ControlLeft' },
  { action: 'crouchToggle', label: 'Crouch (Toggle)', group: 'Movement', defaultCode: 'KeyC' },
  { action: 'interact', label: 'Interact / Collect / Enter', group: 'Movement', defaultCode: 'KeyE' },
  { action: 'toggleCamera', label: 'Switch 1st / 3rd Person', group: 'Movement', defaultCode: 'KeyV' },
  { action: 'resetCamera', label: 'Reset Camera', group: 'Movement', defaultCode: 'Home' },

  // Tools & Digging
  { action: 'tool1', label: 'Equip Shovel', group: 'Tools & Digging', defaultCode: 'Digit1' },
  { action: 'tool2', label: 'Equip Metal Detector', group: 'Tools & Digging', defaultCode: 'Digit2' },
  { action: 'tool3', label: 'Equip Brush', group: 'Tools & Digging', defaultCode: 'Digit3' },
  { action: 'tool4', label: 'Equip Pickaxe', group: 'Tools & Digging', defaultCode: 'Digit4' },
  { action: 'tool5', label: 'Equip Scanner / Tool 5', group: 'Tools & Digging', defaultCode: 'Digit5' },
  { action: 'toggleDetector', label: 'Toggle Metal Detector', group: 'Tools & Digging', defaultCode: 'KeyX' },
  { action: 'dropItem', label: 'Drop / Cycle Item', group: 'Tools & Digging', defaultCode: 'KeyG' },

  // Menus
  { action: 'backpack', label: 'Backpack', group: 'Menus', defaultCode: 'Tab' },
  { action: 'buildMenu', label: 'Build Menu', group: 'Menus', defaultCode: 'KeyB' },
  { action: 'worldMap', label: 'World Map', group: 'Menus', defaultCode: 'KeyM' },
  { action: 'journal', label: 'Journal & Discoveries', group: 'Menus', defaultCode: 'KeyJ' },
  { action: 'quests', label: 'Quest List / Hub', group: 'Menus', defaultCode: 'KeyK' },
  { action: 'skills', label: 'Skills & Unstuck', group: 'Menus', defaultCode: 'KeyU' },
  { action: 'profile', label: 'Photo / Character View', group: 'Menus', defaultCode: 'KeyP' },
  { action: 'vehicleInv', label: 'Vehicle / Pack Inventory', group: 'Menus', defaultCode: 'KeyI' },
  { action: 'crafting', label: 'Crafting / Farming', group: 'Menus', defaultCode: 'KeyF' },

  // Base Building
  { action: 'buildRotateLeft', label: 'Rotate Piece Left', group: 'Base Building', defaultCode: 'KeyQ' },
  { action: 'buildRotateRight', label: 'Rotate Piece Right', group: 'Base Building', defaultCode: 'KeyR' },
  { action: 'buildTilt', label: 'Tilt Piece Vertically', group: 'Base Building', defaultCode: 'KeyT' },
  { action: 'buildSnapToggle', label: 'Toggle Grid Snapping', group: 'Base Building', defaultCode: 'KeyG' },
  { action: 'buildHeightUp', label: 'Raise Building Height', group: 'Base Building', defaultCode: 'PageUp' },
  { action: 'buildHeightDown', label: 'Lower Building Height', group: 'Base Building', defaultCode: 'PageDown' },
  { action: 'buildFreeToggle', label: 'Toggle Free Placement', group: 'Base Building', defaultCode: 'KeyV' },
  { action: 'buildDelete', label: 'Remove Selected Piece', group: 'Base Building', defaultCode: 'Delete' },
  { action: 'buildConfirm', label: 'Confirm Placement', group: 'Base Building', defaultCode: 'Enter' },

  // Utility & Social
  { action: 'consumeOrLight', label: 'Use Food / Water / Light', group: 'Utility & Social', defaultCode: 'KeyF' },
  { action: 'toggleMarkers', label: 'Toggle Map Markers', group: 'Utility & Social', defaultCode: 'KeyN' },
  { action: 'multiplayer', label: 'Multiplayer Lobby', group: 'Utility & Social', defaultCode: 'F1' },
  { action: 'emotes', label: 'Emote Menu', group: 'Utility & Social', defaultCode: 'F2' },
  { action: 'voiceToggle', label: 'Voice / Audio Mute', group: 'Utility & Social', defaultCode: 'F3' },
  { action: 'chat', label: 'Open Chat / Confirm', group: 'Utility & Social', defaultCode: 'Enter' },
  { action: 'screenshot', label: 'Screenshot / Photo', group: 'Utility & Social', defaultCode: 'F12' },
];

export type KeyBindingsMap = Record<KeybindAction, string>;

export interface ControlPreferences {
  toggleSprint: boolean;
  toggleCrouch: boolean;
  interactSensitivity: number; // 0.6 .. 1.6
  bindings: KeyBindingsMap;
}

export const DEFAULT_KEY_BINDINGS: KeyBindingsMap = Object.fromEntries(
  KEYBIND_DEFINITIONS.map((d) => [d.action, d.defaultCode]),
) as KeyBindingsMap;

export const DEFAULT_CONTROL_PREFS: ControlPreferences = {
  toggleSprint: false,
  toggleCrouch: true,
  interactSensitivity: 1.0,
  bindings: { ...DEFAULT_KEY_BINDINGS },
};

const STORAGE_KEY = 'da_controls_v1';

export function loadControlPreferences(): ControlPreferences {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CONTROL_PREFS, bindings: { ...DEFAULT_KEY_BINDINGS } };
    const parsed = JSON.parse(raw) as Partial<ControlPreferences>;
    return {
      toggleSprint: Boolean(parsed.toggleSprint),
      toggleCrouch: parsed.toggleCrouch !== undefined ? Boolean(parsed.toggleCrouch) : true,
      interactSensitivity: typeof parsed.interactSensitivity === 'number'
        ? Math.max(0.6, Math.min(1.6, parsed.interactSensitivity))
        : 1.0,
      bindings: { ...DEFAULT_KEY_BINDINGS, ...(parsed.bindings || {}) },
    };
  } catch {
    return { ...DEFAULT_CONTROL_PREFS, bindings: { ...DEFAULT_KEY_BINDINGS } };
  }
}

export function saveControlPreferences(prefs: ControlPreferences): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

export function formatKeyCode(code: string): string {
  if (!code) return 'Unbound';
  return code
    .replace(/^Key/, '')
    .replace(/^Digit/, '')
    .replace('ShiftLeft', 'L-Shift')
    .replace('ShiftRight', 'R-Shift')
    .replace('ControlLeft', 'L-Ctrl')
    .replace('ControlRight', 'R-Ctrl')
    .replace('AltLeft', 'L-Alt')
    .replace('AltRight', 'R-Alt')
    .replace('PageUp', 'PgUp')
    .replace('PageDown', 'PgDn')
    .replace('Space', 'Space');
}

export function detectBindingConflicts(bindings: KeyBindingsMap): Record<string, KeybindAction[]> {
  // Contextual groups that intentionally share keys (e.g. Base Building vs normal play)
  const byCodeAndGroup = new Map<string, KeybindAction[]>();
  for (const def of KEYBIND_DEFINITIONS) {
    const code = bindings[def.action];
    if (!code) continue;
    const scope = def.group === 'Base Building' ? 'build' : 'play';
    const k = `${scope}:${code}`;
    const arr = byCodeAndGroup.get(k) ?? [];
    arr.push(def.action);
    byCodeAndGroup.set(k, arr);
  }
  const out: Record<string, KeybindAction[]> = {};
  for (const [k, arr] of byCodeAndGroup.entries()) {
    if (arr.length > 1) out[k] = arr;
  }
  return out;
}
