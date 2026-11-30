// The two duelists: their state, their move table, and the frame-by-frame rules
// of one fighter. No drawing and no browser here — only numbers and decisions.

import { FIELD, FIGHTERS, GRAVITY, JUMP_SPEED, MAX_HEALTH, MAX_METER, MOVES, SPECIAL_COST } from './config.js';

export const STATE_IDLE = 'idle';
export const STATE_WALK = 'walk';
export const STATE_JUMP = 'jump';
export const STATE_CROUCH = 'crouch';
export const STATE_BLOCK = 'block';
export const STATE_ATTACK = 'attack';
export const STATE_HIT = 'hit';
export const STATE_BLOCKSTUN = 'blockstun';
export const STATE_KO = 'ko';
export const STATE_WIN = 'win';

/** A fresh fighter standing on the floor at x, facing the given direction. */
export function makeFighter(kind, x, facing) {
  const def = FIGHTERS[kind];
  return {
    kind,
    def,
    x,
    y: FIELD.groundY,
    vx: 0,
    vy: 0,
    facing,
    health: MAX_HEALTH,
    meter: 0,
    wins: 0,
    state: STATE_IDLE,
    stateT: 0,
    attack: null,
    attackHasHit: false,
    blocking: false,
    crouching: false,
    onGround: true,
    flash: 0,
    walkPhase: 0,
  };
}

/** The body rectangle the opponent's hitbox must overlap to land a hit. */
export function bodyRect(fighter) {
  const height = fighter.crouching || fighter.state === STATE_CROUCH ? fighter.def.bodyHeight * 0.72 : fighter.def.bodyHeight;
  return {
    x: fighter.x - fighter.def.bodyWidth / 2,
    y: fighter.y - height,
    width: fighter.def.bodyWidth,
    height,
  };
}

/** The active hitbox of an attack in progress, or null outside its active frames. */
export function attackRect(fighter) {
  if (fighter.state !== STATE_ATTACK || !fighter.attack) return null;
  const move = fighter.attack;
  const elapsed = fighter.stateT;
  if (elapsed < move.startup || elapsed >= move.startup + move.active) return null;
  const front = fighter.x + fighter.facing * fighter.def.bodyWidth / 2;
  return {
    x: fighter.facing > 0 ? front : front - move.reach,
    y: fighter.y - fighter.def.bodyHeight * 0.82,
    width: move.reach,
    height: fighter.def.bodyHeight * 0.62,
  };
}

function canAct(fighter) {
  return fighter.state === STATE_IDLE || fighter.state === STATE_WALK
    || fighter.state === STATE_CROUCH || fighter.state === STATE_BLOCK || fighter.state === STATE_JUMP;
}

function startAttack(fighter, kind) {
  const move = { ...MOVES[kind][fighter.kind], kind };
  fighter.state = STATE_ATTACK;
  fighter.stateT = 0;
  fighter.attack = move;
  fighter.attackHasHit = false;
  fighter.vx = 0;
}

/**
 * One fighter's step. `input` carries held directions and edge-triggered attack
 * presses for this fighter; `opponent` is only used to keep the fighters facing
 * each other. Returns a list of small event strings for sound and sparks.
 */
export function stepFighter(fighter, opponent, input, frozen) {
  const events = [];
  if (fighter.state === STATE_KO || fighter.state === STATE_WIN) return events;
  if (fighter.flash > 0) fighter.flash -= 1;

  if (frozen) {
    // Hit-stop: the whole fight holds its breath for a few frames.
    return events;
  }

  fighter.stateT += 1;

  // Leaving an attack or a stun returns the fighter to standing.
  if (fighter.state === STATE_ATTACK && fighter.attack) {
    const move = fighter.attack;
    if (fighter.stateT >= move.startup + move.active + move.recovery) {
      fighter.state = STATE_IDLE;
      fighter.stateT = 0;
      fighter.attack = null;
    }
  } else if ((fighter.state === STATE_HIT || fighter.state === STATE_BLOCKSTUN) && fighter.stateT >= fighter.stunFrames) {
    fighter.state = STATE_IDLE;
    fighter.stateT = 0;
  }

  // Face the opponent whenever free to turn.
  if (canAct(fighter) && opponent) {
    fighter.facing = opponent.x >= fighter.x ? 1 : -1;
  }

  fighter.blocking = false;
  fighter.crouching = false;

  if (canAct(fighter)) {
    if (input.block) {
      fighter.state = STATE_BLOCK;
      fighter.blocking = true;
      fighter.vx = 0;
    } else if (input.jump && fighter.onGround) {
      fighter.vy = -JUMP_SPEED;
      fighter.onGround = false;
      fighter.state = STATE_JUMP;
      fighter.stateT = 0;
      events.push('jump');
    } else if (input.special && fighter.meter >= SPECIAL_COST) {
      fighter.meter -= SPECIAL_COST;
      startAttack(fighter, 'special');
      events.push('special');
    } else if (input.heavy) {
      startAttack(fighter, 'heavy');
      events.push('swing');
    } else if (input.jab) {
      startAttack(fighter, 'jab');
      events.push('swing');
    } else if (input.crouch) {
      fighter.state = STATE_CROUCH;
      fighter.crouching = true;
      fighter.vx = 0;
    } else if (input.move !== 0) {
      fighter.state = fighter.onGround ? STATE_WALK : STATE_JUMP;
      fighter.vx = input.move * fighter.def.walkSpeed;
      fighter.walkPhase += Math.abs(input.move) * 0.35;
    } else {
      if (fighter.onGround) fighter.state = STATE_IDLE;
      fighter.vx = 0;
    }
  }

  // Knockback slides the victim and decays, so a heavy hit pushes the foe
  // about a body-width away instead of shoving them across the arena.
  if (fighter.state === STATE_HIT || fighter.state === STATE_BLOCKSTUN) {
    fighter.vx *= 0.86;
  }

  // Gravity and the floor.
  if (!fighter.onGround) {
    fighter.vy += GRAVITY / 60;
    fighter.y += fighter.vy / 60;
    if (fighter.y >= FIELD.groundY) {
      fighter.y = FIELD.groundY;
      fighter.vy = 0;
      fighter.onGround = true;
      if (fighter.state === STATE_JUMP) {
        fighter.state = STATE_IDLE;
        fighter.stateT = 0;
      }
      events.push('land');
    }
  }
  fighter.x += fighter.vx / 60;

  // The arena walls hold both fighters.
  const half = fighter.def.bodyWidth / 2;
  if (fighter.x < FIELD.wallLeft + half) fighter.x = FIELD.wallLeft + half;
  if (fighter.x > FIELD.wallRight - half) fighter.x = FIELD.wallRight - half;

  return events;
}

/** Apply a landed hit to `victim`. Returns 'hit' or 'blocked'. */
export function applyHit(attacker, victim, move) {
  if (victim.state === STATE_KO) return 'none';
  const blocked = victim.blocking && victim.facing === -attacker.facing;
  if (blocked) {
    victim.health = Math.max(0, victim.health - move.chip);
    victim.meter = Math.min(MAX_METER, victim.meter + victim.def.meterGainBlock);
    victim.state = STATE_BLOCKSTUN;
    victim.stateT = 0;
    victim.stunFrames = 9;
    victim.vx = attacker.facing * 60;
    return 'blocked';
  }
  victim.health = Math.max(0, victim.health - move.damage);
  victim.meter = Math.min(MAX_METER, victim.meter + victim.def.meterGainHurt);
  attacker.meter = Math.min(MAX_METER, attacker.meter + attacker.def.meterGainHit);
  victim.state = STATE_HIT;
  victim.stateT = 0;
  victim.stunFrames = move.stun;
  victim.flash = 6;
  victim.vx = attacker.facing * move.knockback;
  victim.vy = 0;
  if (victim.health <= 0) {
    victim.state = STATE_KO;
    victim.stateT = 0;
    victim.vx = attacker.facing * 120;
  }
  return 'hit';
}
