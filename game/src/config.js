// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on screen size.
// Twilight Derby: Ember Foxes (home, attack right) vs Harbour Gulls (away, attack left).

export const FIELD = { width: 1280, height: 720 };

/** The pitch rectangle, inside the stands. Goals sit on its left and right edges. */
export const PITCH = { x: 70, y: 88, w: 1140, h: 544 };
export const GOAL_MOUTH = 150;
export const GOAL_DEPTH = 30;

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A full match lasts this many real seconds; the clock shows 00:00 to 90:00. */
export const MATCH_SECONDS = 120;

export const PLAYER = {
  radius: 15,
  speed: 235,
  sprintSpeed: 345,
  accel: 2600,
  staminaMax: 100,
  staminaDrain: 30,
  staminaRegen: 14,
  /** Below this stamina a player can no longer sprint and runs tired. */
  tiredAt: 22,
  tiredSpeed: 0.82,
  /** Seconds of shielding after gaining the ball before a tackle can take it. */
  shield: 0.45,
  /** How close an opponent must get to strip a dribbling carrier. */
  tackleRange: 20,
};

export const BALL = {
  radius: 9,
  friction: 0.92,
  /** Ball speed below this is treated as stopped (per second, squared-ish drag). */
  stopSpeed: 12,
  passSpeed: 560,
  shootSpeed: 790,
  /** A pass leads its target by this many seconds of the target's motion. */
  passLead: 0.35,
  /** How far ahead of a dribbling carrier the ball sits. */
  dribbleGap: 20,
  /** A shot rises this high (pixels of visual height) at its peak. */
  shotRise: 46,
  /** Distance from the goal at which a shot becomes a real threat. */
  shootRange: 430,
};

export const TEAMS = {
  home: {
    name: 'Ember Foxes',
    short: 'FOX',
    shirt: '#f97316',
    trim: '#fff7ed',
    number: '#7c2d12',
    attacks: 1,
  },
  away: {
    name: 'Harbour Gulls',
    short: 'GUL',
    shirt: '#0d9488',
    trim: '#f0fdfa',
    number: '#134e4a',
    attacks: -1,
  },
};

/** Kickoff formation spots, relative to a team attacking right; mirrored for the away team. */
export const FORMATION = [
  { role: 'GK', x: 0.055, y: 0.5 },
  { role: 'DF', x: 0.26, y: 0.24 },
  { role: 'DF', x: 0.26, y: 0.76 },
  { role: 'MF', x: 0.44, y: 0.5 },
  { role: 'FW', x: 0.62, y: 0.38 },
];

export const PALETTE = {
  backdrop: '#0b1220',
  stand: '#1c2436',
  standSeatA: '#2b3a55',
  standSeatB: '#243350',
  grassA: '#2f9e44',
  grassB: '#2b9340',
  line: '#f8fafc',
  panel: '#101827',
  panelEdge: '#334155',
  text: '#f1f5f9',
  muted: '#94a3b8',
  gold: '#fbbf24',
  banner: '#dc2626',
  shadow: 'rgba(0, 0, 0, 0.35)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result (most goals for) is kept between visits (this browser only). */
export const BEST_KEY = 'twilight-derby.best';
