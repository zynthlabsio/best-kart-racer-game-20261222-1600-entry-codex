// EMBER KART GP — config.js
// Every tunable number for the game lives here: sizes, speeds, colours,
// racer names, item odds. No logic, only data.

export const VIEW = { width: 1280, height: 800 };
export const WORLD = { width: 2000, height: 1600 };

// v2: the camera zooms in so karts read big on screen and frames stay
// dense. Visible world area is VIEW / CAMERA_ZOOM; race.js clamps the
// camera to it and render.js scales the world by it. HUD is screen space
// and is unaffected.
export const CAMERA_ZOOM = 1.3;

export const RACE = {
  laps: 3,
  karts: 8,
  countdownSeconds: 3,
  // Fixed simulation step (seconds) — the race, the AI and the staged
  // screenshot scenes all step by this, so a scene replays identically.
  step: 1 / 60,
};

export const KART = {
  length: 36,
  width: 24,
  maxSpeed: 430, // px/s on asphalt
  grassMaxSpeed: 235,
  boostMaxSpeed: 640,
  starMaxSpeed: 520,
  accel: 400,
  brake: 620,
  reverseMax: 140,
  steerRate: 2.9, // rad/s at full lock, scaled down at high speed
  driftSteerRate: 4.4,
  driftChargeTime: 0.55, // seconds of drift to earn a mini-turbo
  miniTurboTime: 1.1,
  mushroomTime: 1.4,
  starTime: 5.0,
  spinTime: 1.15,
  offTrackSlow: 0.55,
};

// The eight racers. The player is always index 0 ("YOU" / ember red) and
// starts 8th on the grid; the seven AI drivers fill the rows ahead.
export const RACERS = [
  { name: 'YOU', color: '#e8392e', dark: '#8f1d15', helmet: '#ffffff' },
  { name: 'PIP', color: '#2e9be8', dark: '#155a8f', helmet: '#ffe14d' },
  { name: 'NOVA', color: '#f2c230', dark: '#8f6d10', helmet: '#2e9be8' },
  { name: 'MOSS', color: '#3fbf5a', dark: '#1d6b30', helmet: '#ffffff' },
  { name: 'VEX', color: '#9b59e8', dark: '#54248f', helmet: '#f2c230' },
  { name: 'ASH', color: '#8d99ae', dark: '#4a5568', helmet: '#e8392e' },
  { name: 'JUNO', color: '#ff7ab8', dark: '#8f2f5e', helmet: '#3fbf5a' },
  { name: 'ORIN', color: '#ff8c2e', dark: '#8f4d10', helmet: '#2e9be8' },
];

export const ITEMS = {
  kinds: ['mushroom', 'shell', 'banana', 'star'],
  // Item odds depend on race position: leaders get weak items, backmarkers
  // get the comeback ones. Each row sums to 1.
  oddsByPosition: [
    [0.55, 0.30, 0.15, 0.00], // 1st
    [0.50, 0.30, 0.15, 0.05], // 2nd
    [0.45, 0.30, 0.15, 0.10], // 3rd
    [0.40, 0.30, 0.15, 0.15], // 4th
    [0.35, 0.30, 0.15, 0.20], // 5th
    [0.30, 0.30, 0.15, 0.25], // 6th
    [0.25, 0.30, 0.15, 0.30], // 7th
    [0.20, 0.30, 0.15, 0.35], // 8th
  ],
  boxRespawnSeconds: 4,
  shellSpeed: 720,
  shellLifeSeconds: 3.0,
};

export const TRACK_STYLE = {
  halfWidth: 96,
  shortcutHalfWidth: 58,
  wallMargin: 30, // how far past the edge a kart may slide before the wall stops it
  grassA: '#4d9b4d',
  grassB: '#458f45',
  asphalt: '#3c4048',
  asphaltEdge: '#f4f1e6',
  kerbRed: '#d9382b',
  kerbWhite: '#f4f1e6',
  dirt: '#a9804f',
};
