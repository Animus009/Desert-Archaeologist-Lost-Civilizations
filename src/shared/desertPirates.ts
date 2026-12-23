import { relocateOutsidePath } from './pathClearance';
import { mulberry32 } from './worldData';

export type PirateFactionId =
  | 'dune_reapers'
  | 'crimson_corsairs'
  | 'black_compass'
  | 'golden_marauders'
  | 'forgotten_fleet';

export type PirateRank =
  | 'captain'
  | 'elite_raider'
  | 'veteran'
  | 'regular'
  | 'scout'
  | 'treasure_hunter'
  | 'merchant'
  | 'guard'
  | 'desert_nomad'
  | 'specialist';

export interface PirateFactionDef {
  id: PirateFactionId;
  name: string;
  insignia: string;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  flagHex: string;
  description: string;
  temperament: 'roving' | 'fortified' | 'cunning' | 'opulent' | 'mysterious';
  dialogueLine: string;
}

export const PIRATE_FACTIONS: Record<PirateFactionId, PirateFactionDef> = {
  dune_reapers: {
    id: 'dune_reapers',
    name: 'The Dune Reapers',
    insignia: 'Crossed Scythes & Crescent',
    primaryHex: '#6b4c35',
    secondaryHex: '#3e2c20',
    accentHex: '#d9a452',
    flagHex: '#5c3b28',
    description: 'Swift nomads traversing the towering sand seas with mobile tent camps.',
    temperament: 'roving',
    dialogueLine: 'The dunes belong to whoever reads the wind first.',
  },
  crimson_corsairs: {
    id: 'crimson_corsairs',
    name: 'The Crimson Corsairs',
    insignia: 'Scarlet Sun Fang',
    primaryHex: '#7d2621',
    secondaryHex: '#3d1514',
    accentHex: '#e0a94c',
    flagHex: '#8a231d',
    description: 'Fierce canyon raiders garrisoning red sandstone mesas and ruined forts.',
    temperament: 'fortified',
    dialogueLine: 'Pay the ridge toll, or keep moving past our banners.',
  },
  black_compass: {
    id: 'black_compass',
    name: 'The Black Compass',
    insignia: 'Obsidian Eight-Point Rose',
    primaryHex: '#2c3138',
    secondaryHex: '#181c21',
    accentHex: '#64d2c7',
    flagHex: '#222831',
    description: 'Relic hunters charting hidden tombs, broken vaults, and lost trade maps.',
    temperament: 'cunning',
    dialogueLine: 'A brass compass buys more truth than a caravan of gold.',
  },
  golden_marauders: {
    id: 'golden_marauders',
    name: 'The Golden Marauders',
    insignia: 'Gilded Crowned Anchor',
    primaryHex: '#9a7128',
    secondaryHex: '#4f3812',
    accentHex: '#f8d777',
    flagHex: '#b07d24',
    description: 'Wealthy desert brokers clad in embroidered silks and brass trinkets.',
    temperament: 'opulent',
    dialogueLine: 'If it gleams beneath ancient stone, we already know its price.',
  },
  forgotten_fleet: {
    id: 'forgotten_fleet',
    name: 'The Forgotten Fleet',
    insignia: 'Shattered Astrolabe Sail',
    primaryHex: '#344c54',
    secondaryHex: '#1d2b30',
    accentHex: '#9dd6e8',
    flagHex: '#2b4752',
    description: 'Enigmatic wanderers guarding relics around ancient ruins and buried ports.',
    temperament: 'mysterious',
    dialogueLine: 'Even the dry desert remembers the tides of an older age.',
  },
};

export interface PirateCharacterVariant {
  id: string;
  name: string;
  rank: PirateRank;
  factionId: PirateFactionId;
  skinHex: string;
  robeHex: string;
  accentHex: string;
  hairHex: string;
  headwear: 'turban' | 'hood' | 'none';
  beardStyle: 'none' | 'stubble' | 'short' | 'full';
  heightScale: number;
  buildScale: number;
  walkStyle: 'stride' | 'prowl' | 'swagger' | 'measured';
  accessory: string;
  personality: string;
}

const RANK_COUNTS: Array<[PirateRank, number]> = [
  ['captain', 20],
  ['elite_raider', 35],
  ['veteran', 40],
  ['regular', 70],
  ['scout', 25],
  ['treasure_hunter', 25],
  ['merchant', 20],
  ['guard', 25],
  ['desert_nomad', 20],
  ['specialist', 20],
]; // Total = exactly 300 unique pirate character designs!

const FIRST_NAMES = [
  'Tariq', 'Zara', 'Malik', 'Nadia', 'Kamil', 'Soraya', 'Rami', 'Farah', 'Hakim', 'Layla',
  'Darius', 'Yasmin', 'Nabil', 'Amina', 'Samir', 'Salma', 'Jamil', 'Ranya', 'Qasim', 'Hana',
];
const EPITHETS = [
  'Dune-Walker', 'Red-Eye', 'Compass-Keeper', 'Gold-Tooth', 'Wind-Blade', 'Ash-Born',
  'Sun-Scar', 'Salt-Cloak', 'Star-Chart', 'Saffron-Hand', 'Vault-Breaker', 'Sand-Fox',
];
const SKINS = ['#c9966f', '#b57f57', '#9c6844', '#d8ae86', '#835436', '#c18960'];
const HAIRS = ['#1b1410', '#2c1e14', '#3b2b1d', '#4a3c2e', '#6d655b'];
const ACCESSORIES = [
  'Brass Compass & Map Case',
  'Layered Leather Pouches',
  'Tarnished Medallion Sash',
  'Protective Dust Goggles',
  'Twin Canteen Harness',
  'Carved Relic Trinket',
  'Embroidered Signal Scarf',
  'Rusted Key Ring',
];
const PERSONALITIES = ['Stoic', 'Boisterous', 'Observant', 'Shrewd', 'Restless', 'Honor-Bound', 'Secretive'];
const WALK_STYLES: PirateCharacterVariant['walkStyle'][] = ['stride', 'prowl', 'swagger', 'measured'];

function buildPirateRoster(): PirateCharacterVariant[] {
  const factionIds = Object.keys(PIRATE_FACTIONS) as PirateFactionId[];
  const rng = mulberry32(300777);
  const out: PirateCharacterVariant[] = [];
  let idx = 0;

  for (const [rank, count] of RANK_COUNTS) {
    for (let i = 0; i < count; i++) {
      const fId = factionIds[(idx + i) % factionIds.length];
      const fac = PIRATE_FACTIONS[fId];
      const heightScale =
        rank === 'captain' ? 1.04 + rng() * 0.08
          : rank === 'scout' ? 0.94 + rng() * 0.08
            : 0.95 + rng() * 0.14;
      const buildScale =
        rank === 'guard' || rank === 'elite_raider' ? 1.04 + rng() * 0.1
          : rank === 'scout' ? 0.9 + rng() * 0.08
            : 0.94 + rng() * 0.12;
      out.push({
        id: `pirate_${rank}_${String(i + 1).padStart(2, '0')}`,
        name: `${FIRST_NAMES[(idx + i * 3) % FIRST_NAMES.length]} "${EPITHETS[(idx * 2 + i) % EPITHETS.length]}"`,
        rank,
        factionId: fId,
        skinHex: SKINS[Math.floor(rng() * SKINS.length)],
        robeHex: i % 3 === 0 ? fac.secondaryHex : fac.primaryHex,
        accentHex: fac.accentHex,
        hairHex: HAIRS[Math.floor(rng() * HAIRS.length)],
        headwear: rank === 'captain' ? 'turban' : (['turban', 'hood', 'none'] as const)[(idx + i) % 3],
        beardStyle: (['none', 'stubble', 'short', 'full'] as const)[Math.floor(rng() * 4)],
        heightScale: Number(heightScale.toFixed(3)),
        buildScale: Number(buildScale.toFixed(3)),
        walkStyle: WALK_STYLES[(idx + i) % WALK_STYLES.length],
        accessory: ACCESSORIES[(idx + i) % ACCESSORIES.length],
        personality: PERSONALITIES[(idx + i) % PERSONALITIES.length],
      });
      idx++;
    }
  }
  return out;
}

export const DESERT_PIRATE_ROSTER: PirateCharacterVariant[] = buildPirateRoster();

// ── 40 Unique Pirate Camp & Hideout Layouts (30–50 Target) ────────────────────

export interface PirateCampLayout {
  id: string;
  name: string;
  factionId: PirateFactionId;
  x: number;
  z: number;
  rotY: number;
  radius: number;
  tier: 'outpost' | 'caravan_camp' | 'fortified_hideout';
  hasWatchtower: boolean;
  tentCount: number;
  pirateCount: number;
}

function buildPirateCamps(): PirateCampLayout[] {
  const factionIds = Object.keys(PIRATE_FACTIONS) as PirateFactionId[];
  const rng = mulberry32(400881);
  const out: PirateCampLayout[] = [];

  for (let i = 0; i < 40; i++) {
    const fId = factionIds[i % factionIds.length];
    const fac = PIRATE_FACTIONS[fId];
    const isNear = i < 6;
    const ang = isNear ? (i / 6) * Math.PI * 2 + 0.35 : rng() * Math.PI * 2;
    const dist = isNear ? 125 + (i % 2) * 32 : 240 + rng() * 1450;
    let x = Math.round(Math.cos(ang) * dist);
    let z = Math.round(Math.sin(ang) * dist);
    const tier: PirateCampLayout['tier'] =
      i % 5 === 0 ? 'fortified_hideout' : i % 2 === 0 ? 'caravan_camp' : 'outpost';
    const radius = tier === 'fortified_hideout' ? 20 : tier === 'caravan_camp' ? 15 : 11;
    const safe = relocateOutsidePath(x, z, radius * 0.85, 4.5, 96);
    x = Math.round(safe.x);
    z = Math.round(safe.z);
    out.push({
      id: `pirate_camp_${i + 1}`,
      name: `${fac.name.replace('The ', '')} ${tier === 'fortified_hideout' ? 'Hideout' : tier === 'caravan_camp' ? 'Camp' : 'Outpost'} #${i + 1}`,
      factionId: fId,
      x,
      z,
      rotY: rng() * Math.PI * 2,
      radius,
      tier,
      hasWatchtower: tier !== 'outpost' || i % 3 === 0,
      tentCount: tier === 'fortified_hideout' ? 4 : tier === 'caravan_camp' ? 3 : 2,
      pirateCount: tier === 'fortified_hideout' ? 5 : 3,
    });
  }
  return out;
}

export const PIRATE_CAMP_LAYOUTS: PirateCampLayout[] = buildPirateCamps();

export interface PirateQuestDef {
  id: string;
  factionId: PirateFactionId;
  title: string;
  objective: string;
  rewardGold: number;
  rewardXp: number;
}

export const PIRATE_QUESTS: PirateQuestDef[] = [
  { id: 'pq_reapers_map', factionId: 'dune_reapers', title: 'Lost Dune Chart', objective: 'Locate a weathered caravan chart along the southern sand sea.', rewardGold: 160, rewardXp: 110 },
  { id: 'pq_crimson_seal', factionId: 'crimson_corsairs', title: 'Canyon Toll Relic', objective: 'Recover a stolen bronze seal from the red ridge pass.', rewardGold: 190, rewardXp: 130 },
  { id: 'pq_compass_scroll', factionId: 'black_compass', title: 'Ciphered Scroll', objective: 'Survey an ancient monument inscription for the Black Compass.', rewardGold: 175, rewardXp: 120 },
  { id: 'pq_golden_trade', factionId: 'golden_marauders', title: 'Silk Caravan Escrow', objective: 'Deliver recovered antiquities to a Marauder trade camp.', rewardGold: 220, rewardXp: 145 },
  { id: 'pq_fleet_vault', factionId: 'forgotten_fleet', title: 'Echoes of the Dry Port', objective: 'Photograph a Forgotten Dynasty ruin near the outer basin.', rewardGold: 210, rewardXp: 150 },
];
