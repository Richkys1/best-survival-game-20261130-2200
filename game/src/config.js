// Emberfall — every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends
// on the screen size.
export const FIELD = { width: 1280, height: 720 };

// One full day: 48 s of daylight, 32 s of night. Five days to the rescue window.
export const DAY_LENGTH = 80;
export const DAY_FRACTION = 0.6; // fraction of the day that is daylight
export const WIN_DAY = 5;

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 16,
  speed: 205,
  gatherRange: 62,
  attackRange: 78,
  attackArc: 1.9, // radians of the spear swing
  attackCooldown: 0.38,
  gatherCooldown: 0.32,
  maxHealth: 100,
  maxHunger: 100,
  maxWarmth: 100,
};

export const NEEDS = {
  hungerDrain: 0.55, // per second; ~3 minutes from full to empty
  hungerDamage: 1.6, // health per second while starving
  warmthDrainNight: 1.6, // per second at night, outside any light
  warmthRegenFire: 6, // per second inside firelight
  coldDamage: 2.0, // health per second while freezing
  berryHunger: 14,
  mushroomHunger: 9,
  mealHunger: 48,
  mealHeal: 12,
  bandageHeal: 32,
};

// What each node yields and how many hits it takes.
export const NODE = {
  tree: { hits: 3, yield: 'wood', amount: 2 },
  rock: { hits: 3, yield: 'stone', amount: 2 },
  bush: { hits: 1, yield: 'berries', amount: 3 },
  mushroom: { hits: 1, yield: 'mushrooms', amount: 2 },
  grass: { hits: 1, yield: 'fiber', amount: 2 },
};

export const CRAFT = {
  campfire: { wood: 5, stone: 3, label: 'Campfire' },
  torch: { wood: 2, fiber: 1, label: 'Torch' },
  bandage: { fiber: 2, label: 'Bandage' },
  meal: { berries: 2, meat: 1, label: 'Cooked meal' },
  beacon: { wood: 12, stone: 6, label: 'Signal beacon' },
};

export const WOLF = {
  radius: 15,
  speed: 132,
  speedNight: 152,
  hp: 50,
  damage: 6,
  biteCooldown: 1.4,
  attackDamage: 25,
  meatDrop: 2,
};

export const FIRE = { campfireRadius: 175, torchRadius: 125, torchBurn: 70 };

export const PALETTE = {
  backdrop: '#0d1410',
  grass: '#4a7c3a',
  grassDark: '#3d6b31',
  grassLight: '#5a8f47',
  dirt: '#8a6b45',
  pond: '#3f7fa8',
  pondDeep: '#2e6488',
  treeTrunk: '#6b4a2b',
  treeLeaf: '#2e6b2a',
  treeLeaf2: '#3a7d33',
  rock: '#8d8d94',
  rockDark: '#6e6e75',
  berry: '#c94f6d',
  mushroomCap: '#d95f4b',
  player: '#e8b64c',
  playerCloak: '#b8452e',
  wolf: '#4a4a55',
  wolfDark: '#33333c',
  fireCore: '#ffd23f',
  fireMid: '#ff7b2f',
  fireEdge: '#e84a1f',
  night: 'rgba(8, 12, 34, 0.82)',
  panel: '#1d241c',
  panelEdge: '#3a4a38',
  text: '#f2ead8',
  muted: '#a8b39a',
  health: '#e5534b',
  hunger: '#f2c94c',
  warmth: '#ff8c42',
  day: '#ffd23f',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'emberfall.best';
