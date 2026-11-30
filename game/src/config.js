// Brass & Bloom — Clockwork Duel. Every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 620, wallLeft: 36, wallRight: 1244 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Frames are the fighting game's native clock: one frame is one fixed step. */
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;
export const MAX_HEALTH = 100;
export const MAX_METER = 100;
export const SPECIAL_COST = 50;

export const GRAVITY = 2600;
export const JUMP_SPEED = 980;
export const WALK_PUSH = 26;

/**
 * One move: startup frames before the hitbox appears, active frames it can hit,
 * recovery frames before the fighter can act again, reach in pixels from the
 * fighter's front, damage on a clean hit, chip on block, knockback in px/s,
 * hit-stop frames the whole fight freezes on landing, and stun frames the
 * victim cannot act. Brass reaches further and hits harder; Bloom is quicker.
 */
export const MOVES = {
  jab: {
    brass: { startup: 5, active: 3, recovery: 9, reach: 92, damage: 5, chip: 1, knockback: 150, hitstop: 4, stun: 12 },
    bloom: { startup: 4, active: 3, recovery: 7, reach: 74, damage: 4, chip: 1, knockback: 130, hitstop: 4, stun: 10 },
  },
  heavy: {
    brass: { startup: 13, active: 4, recovery: 22, reach: 118, damage: 13, chip: 2, knockback: 420, hitstop: 8, stun: 26 },
    bloom: { startup: 11, active: 4, recovery: 19, reach: 96, damage: 10, chip: 2, knockback: 360, hitstop: 7, stun: 22 },
  },
  special: {
    // Brass hurls a spinning gear that travels the arena; Bloom's vine lash
    // strikes far and drags the victim a step closer instead of pushing away.
    brass: { startup: 15, active: 3, recovery: 26, reach: 90, damage: 15, chip: 3, knockback: 300, hitstop: 9, stun: 28, projectile: true },
    bloom: { startup: 14, active: 5, recovery: 24, reach: 178, damage: 14, chip: 3, knockback: -160, hitstop: 9, stun: 26, projectile: false },
  },
};

export const FIGHTERS = {
  brass: {
    id: 'brass',
    name: 'BRASS',
    title: 'the Brass Automaton',
    walkSpeed: 205,
    bodyWidth: 66,
    bodyHeight: 158,
    meterGainHit: 7,
    meterGainHurt: 5,
    meterGainBlock: 4,
  },
  bloom: {
    id: 'bloom',
    name: 'BLOOM',
    title: 'the Verdant Sprite',
    walkSpeed: 268,
    bodyWidth: 56,
    bodyHeight: 142,
    meterGainHit: 7,
    meterGainHurt: 5,
    meterGainBlock: 4,
  },
};

export const PALETTE = {
  skyTop: '#1c2340',
  skyMid: '#3a2b4d',
  skyLow: '#7a4a3a',
  sunCore: '#ffb347',
  sunGlow: '#ff7a3c',
  gearBack: '#241d33',
  gearMid: '#3b2f4d',
  gearFront: '#4d3d5e',
  floorTop: '#5c4632',
  floorFace: '#3a2c20',
  floorLine: '#2a1f16',
  brassBody: '#c97b2d',
  brassLight: '#e8a94e',
  brassDark: '#7a4a17',
  brassGlow: '#ffd27a',
  bloomBody: '#2f9e7a',
  bloomLight: '#6fd3a5',
  bloomDark: '#17573f',
  bloomGlow: '#a5f2c9',
  healthFull: '#7ed491',
  healthLow: '#e5534b',
  healthBack: '#241a20',
  meterFill: '#f2c94c',
  sparkHit: '#ffe066',
  sparkBlock: '#9fd8ff',
  sparkSpecial: '#ff9de2',
  panel: '#171223',
  text: '#f4ead8',
  muted: '#a89ec0',
  banner: '#ffd27a',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the match record is kept between visits (this browser only). */
export const RECORD_KEY = 'brass-and-bloom.record';
