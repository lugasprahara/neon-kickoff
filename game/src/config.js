// Neon Kickoff — every constant that shapes the match lives here, so the feel of the game can be
// tuned in one place: the pitch geometry, the clock, the players' pace and the ball's manners.

/** The fixed simulation step, in seconds: the world advances in these and only these. */
export const STEP = 1 / 60;

/** The canvas is a fixed 1280x720 stage; the renderer scales it to the window. */
export const STAGE = { width: 1280, height: 720 };

/** The pitch itself, inside the stadium apron: lines, boxes and goals are derived from this. */
export const PITCH = {
  left: 96,
  top: 64,
  width: 1088,
  height: 592,
  goalDepth: 30,
  goalMouth: 168, // the opening in each end line, centred
  boxWidth: 176, // penalty box depth from each end line
  boxHeight: 340,
  spotDist: 118, // penalty spot distance from each end line
};

/** A full match, in seconds of the match clock (three minutes, one period, no halves). */
export const MATCH_SECONDS = 180;

/** Player and ball sizes, in stage pixels. */
export const PLAYER_RADIUS = 13;
export const BALL_RADIUS = 8;

/** Pace: top speeds in pixels per second, by job. Sprinting multiplies the human's by SPRINT. */
export const SPEED = {
  gk: 335,
  def: 252,
  mid: 268,
  fwd: 282,
  dribble: 236, // with the ball at your feet you are a touch slower
  sprint: 1.32,
  aiSprint: 1.14,
};

/** The ball: how hard it can be struck, and how the pitch slows it. */
export const BALL = {
  friction: 0.42, // per-second velocity decay while loose (applied exponentially)
  dribbleDist: 19, // how far ahead of its owner the ball rides
  passSpeed: 560,
  shootSpeed: 880,
  clearSpeed: 700,
  maxCharge: 0.9, // seconds of holding shoot for a full-power strike
};

/** The two clubs: names, kit colours and the glow each one carries. */
export const TEAMS = [
  {
    name: 'NEON CITY',
    short: 'NEO',
    kit: '#1fd6f2',
    kitDark: '#0b7d99',
    trim: '#ff3df0',
    gkKit: '#ff3df0',
    glow: 'rgba(31,214,242,0.55)',
  },
  {
    name: 'SOLAR FC',
    short: 'SOL',
    kit: '#ffb02e',
    kitDark: '#9a5b06',
    trim: '#fff3d6',
    gkKit: '#8dff57',
    glow: 'rgba(255,176,46,0.55)',
  },
];

/**
 * Formations, as fractions of the pitch from each team's own goal: goalkeeper, two defenders,
 * a midfielder and a forward. Team 0 defends the left goal and attacks right; team 1 mirrors.
 */
export const FORMATION = [
  { role: 'gk', num: 1, x: 0.035, y: 0.5 },
  { role: 'def', num: 4, x: 0.24, y: 0.26 },
  { role: 'def', num: 5, x: 0.24, y: 0.74 },
  { role: 'mid', num: 8, x: 0.46, y: 0.5 },
  { role: 'fwd', num: 9, x: 0.66, y: 0.5 },
];

/** localStorage key for the last result line the title screen shows. */
export const LAST_KEY = 'neon-kickoff-last';
