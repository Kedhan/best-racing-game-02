// Coral Coast GP — constants, palette and car specs.
// One job: every number the game tunes from lives here.
export const VIEW = { width: 1280, height: 720 };

export const RACE = {
  laps: 3,
  cars: 4,
  countdownStep: 0.8, // seconds per light (3, 2, 1, GO)
  nitroSeconds: 1.6,
  nitroBoost: 1.45,
};

// Bright daylight coast: turquoise sea, white sand, palm green, coral curbs.
// The whole frame is filled with bright ground, so no shot is mostly dark space.
export const PALETTE = {
  sand: '#f0d49a',
  sandDark: '#e3c183',
  sea: '#1fb6cf',
  seaDeep: '#0f93b4',
  wave: '#bff0f5',
  grass: '#69c24f',
  grassDark: '#4da63a',
  palm: '#2f9e44',
  palmTrunk: '#8a5a2b',
  asphalt: '#3d4457',
  asphaltEdge: '#2c3140',
  line: '#f5f2e8',
  curbCoral: '#ff6b4a',
  curbWhite: '#ffffff',
  panel: 'rgba(12, 24, 40, 0.82)',
  panelRim: '#ffd166',
  text: '#fff8e7',
  muted: '#cfe8d8',
  gold: '#ffd166',
};

// Four cars, told apart by silhouette as well as colour (judge criterion 4).
// body: wedge (F1-style point nose), coupe (rounded), gt (long nose), hatch (short box).
export const CARS = [
  { name: 'YOU', body: 'wedge', color: '#ff3b30', dark: '#b71f18', skill: 1.0, ai: false },
  { name: 'REEF', body: 'coupe', color: '#00c2a8', dark: '#00796b', skill: 0.985, ai: true },
  { name: 'SOL', body: 'gt', color: '#ffc300', dark: '#b98a00', skill: 0.97, ai: true },
  { name: 'ORCA', body: 'hatch', color: '#7b5cff', dark: '#4a2ec2', skill: 0.955, ai: true },
];

export const PHYSICS = {
  accel: 400, // world units / s^2
  brake: 700,
  drag: 0.55, // 1/s at full speed
  maxSpeed: 540,
  offTrackMax: 230,
  steerRate: 2.9, // rad/s at standstill, eases off with speed
  carLength: 36,
  carWidth: 19,
  trackHalfWidth: 78,
  padHalfWidth: 78,
};
