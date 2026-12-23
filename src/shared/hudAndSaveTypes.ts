import type { NotificationMsg, PlayerProfile } from './types';

export type GameMode = 'adventure' | 'free_roam';

export type HudPresetId = 'minimal' | 'standard' | 'detailed';

export interface HudSectionVisibility {
  profile: boolean;
  compass: boolean;
  currency: boolean;
  statusBars: boolean;
  hotbar: boolean;
  minimap: boolean;
  questTracker: boolean;
  notifications: boolean;
  modeHints: boolean;
}

export interface HudAccessibility {
  textSize: 'sm' | 'md' | 'lg';
  colorblindMode: boolean;
  highContrast: boolean;
  reducedMotion: boolean;
  subtitles: boolean;
  showLabels: boolean;
}

export interface HudNotificationPrefs {
  discovery: boolean;
  economy: boolean;
  warning: boolean;
  raid: boolean;
  storm: boolean;
  info: boolean;
}

export interface HudConfig {
  preset: HudPresetId;
  cinematicMode: boolean;
  uiScale: number; // 0.8 .. 1.25
  opacity: number; // 0.55 .. 1.0
  minimapSize: number; // 108 .. 180
  minimapRotate: boolean;
  minimapZoom: number; // 0.6 .. 2.0
  hideNormalStatusText: boolean;
  sections: HudSectionVisibility;
  accessibility: HudAccessibility;
  notifyCategories: HudNotificationPrefs;
  offsets: {
    questTrackerY: number;
    minimapY: number;
  };
  keybinds: {
    interact: string;
    inventory: string;
    build: string;
    map: string;
    hub: string;
    journal: string;
    photo: string;
  };
}

export const HUD_PRESET_CONFIGS: Record<HudPresetId, Pick<HudConfig, 'sections' | 'hideNormalStatusText'>> = {
  minimal: {
    hideNormalStatusText: true,
    sections: {
      profile: false,
      compass: true,
      currency: false,
      statusBars: true,
      hotbar: true,
      minimap: true,
      questTracker: false,
      notifications: true,
      modeHints: false,
    },
  },
  standard: {
    hideNormalStatusText: true,
    sections: {
      profile: true,
      compass: true,
      currency: true,
      statusBars: true,
      hotbar: true,
      minimap: true,
      questTracker: true,
      notifications: true,
      modeHints: true,
    },
  },
  detailed: {
    hideNormalStatusText: false,
    sections: {
      profile: true,
      compass: true,
      currency: true,
      statusBars: true,
      hotbar: true,
      minimap: true,
      questTracker: true,
      notifications: true,
      modeHints: true,
    },
  },
};

export const DEFAULT_HUD_CONFIG: HudConfig = {
  preset: 'standard',
  cinematicMode: false,
  uiScale: 1,
  opacity: 0.88,
  minimapSize: 132,
  minimapRotate: false,
  minimapZoom: 1,
  hideNormalStatusText: true,
  sections: { ...HUD_PRESET_CONFIGS.standard.sections },
  accessibility: {
    textSize: 'md',
    colorblindMode: false,
    highContrast: false,
    reducedMotion: false,
    subtitles: true,
    showLabels: true,
  },
  notifyCategories: {
    discovery: true,
    economy: true,
    warning: true,
    raid: true,
    storm: true,
    info: true,
  },
  offsets: {
    questTrackerY: 0,
    minimapY: 0,
  },
  keybinds: {
    interact: 'KeyE',
    inventory: 'KeyI',
    build: 'KeyB',
    map: 'KeyM',
    hub: 'KeyH',
    journal: 'KeyJ',
    photo: 'KeyP',
  },
};

// ── 3-Slot Save System Schema ──────────────────────────────────────────────
export interface SaveSlotSnapshot {
  version: number;
  slotIndex: 1 | 2 | 3;
  mode: GameMode;
  label: string;
  savedAt: number;
  playTimeSec: number;
  checksum: string;
  regionName: string;
  player: PlayerProfile;
  excavatedSiteIds: string[];
  settings?: {
    graphicsQuality: 'low' | 'medium' | 'high' | 'ultra' | 'cinematic';
    muted: boolean;
  };
}

export interface SaveSlotSummary {
  slotIndex: 1 | 2 | 3;
  mode: GameMode;
  empty: boolean;
  corrupted?: boolean;
  label?: string;
  savedAt?: number;
  level?: number;
  gold?: number;
  discoveries?: number;
  regionName?: string;
  playTimeSec?: number;
}

// ── Multiplayer Expedition Room & Lobby Types ──────────────────────────────
export interface ExpeditionMember {
  playerId: string;
  name: string;
  level: number;
  color: string;
  isHost: boolean;
  ready: boolean;
  online: boolean;
  joinedAt: number;
}

export interface ExpeditionChatMessage {
  id: string;
  senderName: string;
  text: string;
  timestamp: number;
}

export interface ExpeditionRoomSnapshot {
  code: string;
  name: string;
  mode: GameMode;
  isPublic: boolean;
  status: 'lobby' | 'active';
  hostId: string;
  maxPlayers: number;
  members: ExpeditionMember[];
  sharedExcavatedIds: string[];
  sharedLandmarks: string[];
  chat: ExpeditionChatMessage[];
  createdAt: number;
}

export interface PublicExpeditionSummary {
  code: string;
  name: string;
  mode: GameMode;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  status: 'lobby' | 'active';
}

export interface NotificationHistoryEntry extends NotificationMsg {
  read: boolean;
}
