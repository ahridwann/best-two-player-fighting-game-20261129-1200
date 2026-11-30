// The match itself: rounds, the timer, projectiles, sparks and dust, and the
// moment one fighter's attack meets the other's body. No drawing, no browser.

import { FIELD, MAX_HEALTH, ROUND_TIME, ROUNDS_TO_WIN, STEP } from './config.js';
import { applyHit, attackRect, bodyRect, makeFighter, STATE_KO, STATE_WIN, stepFighter } from './fighters.js';

export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_ROUND_END = 'roundEnd';
export const PHASE_MATCH_END = 'matchEnd';

export const EVENT_HIT = 1;
export const EVENT_BLOCKED = 2;
export const EVENT_KO = 4;
export const EVENT_ROUND = 8;
export const EVENT_MATCH = 16;

const INTRO_FRAMES = 95;
const ROUND_END_FRAMES = 110;
const MATCH_END_FRAMES = 999999;

function rectsOverlap(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

/** A fresh match: Brass on the left, Bloom on the right, round one about to start. */
export function createWorld(random) {
  return {
    random,
    fighters: [makeFighter('brass', 420, 1), makeFighter('bloom', 860, -1)],
    round: 1,
    phase: PHASE_INTRO,
    phaseT: 0,
    timer: ROUND_TIME,
    timerAcc: 0,
    hitstop: 0,
    shake: 0,
    slowmo: 0,
    particles: [],
    projectiles: [],
    winner: null,
    roundWinner: null,
    lastEvents: [],
    lastHitKind: null,
  };
}

function resetPositions(world) {
  const [a, b] = world.fighters;
  a.x = 420; a.y = FIELD.groundY; a.vx = 0; a.vy = 0; a.health = MAX_HEALTH;
  a.state = 'idle'; a.stateT = 0; a.attack = null; a.onGround = true; a.flash = 0;
  b.x = 860; b.y = FIELD.groundY; b.vx = 0; b.vy = 0; b.health = MAX_HEALTH;
  b.state = 'idle'; b.stateT = 0; b.attack = null; b.onGround = true; b.flash = 0;
  world.projectiles = [];
  world.timer = ROUND_TIME;
  world.timerAcc = 0;
  world.hitstop = 0;
  world.slowmo = 0;
}

function burst(world, x, y, colour, count, speed, kind) {
  for (let i = 0; i < count; i += 1) {
    const angle = world.random.range(0, Math.PI * 2);
    const power = world.random.range(speed * 0.3, speed);
    world.particles.push({
      x: x + world.random.range(-10, 10),
      y: y + world.random.range(-10, 10),
      vx: Math.cos(angle) * power,
      vy: Math.sin(angle) * power - 60,
      life: world.random.range(14, 30),
      maxLife: 30,
      size: world.random.range(2, 6),
      colour,
      kind: kind || 'spark',
    });
  }
}

function dust(world, x, y, count) {
  for (let i = 0; i < count; i += 1) {
    world.particles.push({
      x: x + world.random.range(-14, 14), y: y - world.random.range(0, 6),
      vx: world.random.range(-70, 70), vy: world.random.range(-90, -10),
      life: world.random.range(12, 26), maxLife: 26,
      size: world.random.range(3, 7), colour: '#b09a7a', kind: 'dust',
    });
  }
}

function stepParticles(world) {
  for (const p of world.particles) {
    p.x += p.vx / 60;
    p.y += p.vy / 60;
    p.vy += p.kind === 'dust' ? -40 / 60 : 500 / 60;
    p.life -= 1;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
}

function resolveAttack(world, attacker, victim, move) {
  const box = attackRect(attacker);
  if (!box || attacker.attackHasHit) return 0;
  if (!rectsOverlap(box, bodyRect(victim))) return 0;
  attacker.attackHasHit = true;
  const result = applyHit(attacker, victim, move);
  const cx = victim.x + victim.facing * victim.def.bodyWidth * 0.4;
  const cy = victim.y - victim.def.bodyHeight * 0.62;
  if (result === 'blocked') {
    burst(world, cx, cy, '#9fd8ff', 16, 320, 'spark');
    world.hitstop = 3;
    world.shake = Math.max(world.shake, 3);
    return EVENT_BLOCKED;
  }
  if (result === 'hit') {
    const colour = move.kind === 'special' ? '#ff9de2' : '#ffe066';
    burst(world, cx, cy, colour, move.kind === 'special' ? 26 : 18, 460, 'spark');
    world.hitstop = move.hitstop;
    world.lastHitKind = move.kind;
    world.shake = Math.max(world.shake, move.kind === 'heavy' ? 9 : 5);
    if (victim.health <= 0) {
      burst(world, cx, cy, colour, 26, 520, 'spark');
      world.slowmo = 26;
      world.shake = 14;
      return EVENT_HIT | EVENT_KO;
    }
    return EVENT_HIT;
  }
  return 0;
}

function stepProjectiles(world) {
  for (const proj of world.projectiles) {
    proj.x += proj.vx / 60;
    proj.spin += 0.35;
    if (world.random.next() < 0.5) {
      world.particles.push({
        x: proj.x, y: proj.y, vx: world.random.range(-30, 30), vy: world.random.range(-30, 30),
        life: 10, maxLife: 10, size: 2, colour: '#ffd27a', kind: 'spark',
      });
    }
    const victim = proj.owner === 0 ? world.fighters[1] : world.fighters[0];
    const box = { x: proj.x - 16, y: proj.y - 16, width: 32, height: 32 };
    if (!proj.spent && rectsOverlap(box, bodyRect(victim))) {
      proj.spent = true;
      const attacker = world.fighters[proj.owner];
      const result = applyHit(attacker, victim, proj.move);
      const cy = victim.y - victim.def.bodyHeight * 0.6;
      burst(world, victim.x, cy, result === 'blocked' ? '#9fd8ff' : '#ff9de2', 20, 420, 'spark');
      world.lastHitKind = result === 'hit' ? 'special' : null;
      world.hitstop = result === 'blocked' ? 3 : proj.move.hitstop;
      world.shake = Math.max(world.shake, 6);
      if (victim.health <= 0) {
        world.slowmo = 26;
        world.shake = 14;
      }
    }
    if (proj.x < FIELD.wallLeft || proj.x > FIELD.wallRight) proj.spent = true;
  }
  world.projectiles = world.projectiles.filter((p) => !p.spent);
}

function endRound(world, winnerIndex) {
  const [a, b] = world.fighters;
  world.roundWinner = winnerIndex;
  if (winnerIndex !== null) {
    world.fighters[winnerIndex].wins += 1;
    world.fighters[winnerIndex].state = STATE_WIN;
    world.fighters[winnerIndex].stateT = 0;
  }
  world.phase = PHASE_ROUND_END;
  world.phaseT = 0;
  if (winnerIndex !== null && world.fighters[winnerIndex].wins >= ROUNDS_TO_WIN) {
    world.winner = winnerIndex;
    world.phase = PHASE_MATCH_END;
    world.phaseT = 0;
    return EVENT_ROUND | EVENT_MATCH;
  }
  return EVENT_ROUND;
}

function startNextRound(world) {
  world.round += 1;
  resetPositions(world);
  world.phase = PHASE_INTRO;
  world.phaseT = 0;
  world.roundWinner = null;
}

/**
 * Advance the match one fixed step. `inputs` is [p1, p2] action objects.
 * Returns an event bitmask for sounds and announcements.
 */
export function stepWorld(world, inputs) {
  let events = 0;
  world.lastEvents = [];

  if (world.phase === PHASE_MATCH_END) {
    world.phaseT += 1;
    stepParticles(world);
    return 0;
  }

  if (world.phase === PHASE_INTRO) {
    world.phaseT += 1;
    stepParticles(world);
    if (world.phaseT >= INTRO_FRAMES) {
      world.phase = PHASE_FIGHT;
      world.phaseT = 0;
      events |= EVENT_ROUND;
    }
    return events;
  }

  if (world.phase === PHASE_ROUND_END) {
    world.phaseT += 1;
    // The loser lies still; the winner idles in triumph.
    for (const f of world.fighters) {
      if (f.state === STATE_KO) f.stateT += 1;
    }
    stepParticles(world);
    if (world.phaseT >= ROUND_END_FRAMES) startNextRound(world);
    return events;
  }

  // PHASE_FIGHT
  if (world.slowmo > 0) {
    // K.O. slow motion: the world crawls for a beat before the banner.
    world.slowmo -= 1;
    if (world.slowmo % 3 !== 0) {
      stepParticles(world);
      return 0;
    }
  }
  if (world.hitstop > 0) {
    world.hitstop -= 1;
    return 0;
  }

  const [a, b] = world.fighters;
  const frozen = false;
  const ea = stepFighter(a, b, inputs[0], frozen);
  const eb = stepFighter(b, a, inputs[1], frozen);
  world.lastEvents = [...ea, ...eb];

  // Keep the fighters from walking through each other: a small gap stays
  // between their bodies so both silhouettes read at a glance.
  const overlap = (a.def.bodyWidth + b.def.bodyWidth) / 2 + 6;
  const gap = Math.abs(a.x - b.x);
  if (gap < overlap && a.onGround && b.onGround) {
    const push = (overlap - gap) / 2;
    const dir = a.x < b.x ? -1 : 1;
    a.x += dir * push;
    b.x -= dir * push;
  }

  // Brass's special leaves a spinning gear in the air.
  for (let i = 0; i < 2; i += 1) {
    const f = world.fighters[i];
    if (f.state === 'attack' && f.attack && f.attack.projectile && f.stateT === f.attack.startup && !f.attackHasHit) {
      f.attackHasHit = true;
      world.projectiles.push({
        owner: i, x: f.x + f.facing * 60, y: f.y - f.def.bodyHeight * 0.6,
        vx: f.facing * 560, spin: 0, spent: false, move: f.attack,
      });
      world.lastEvents.push('gear');
    }
  }

  // Resolve melee attacks.
  if (a.state === 'attack' && a.attack && !a.attack.projectile) events |= resolveAttack(world, a, b, a.attack);
  if (b.state === 'attack' && b.attack && !b.attack.projectile) events |= resolveAttack(world, b, a, b.attack);

  stepProjectiles(world);
  stepParticles(world);
  if (world.shake > 0) world.shake *= 0.88;

  // Landing dust.
  for (const f of world.fighters) {
    if (world.lastEvents.includes('land')) dust(world, f.x, FIELD.groundY, 4);
  }

  // The round timer ticks once a second of fighting.
  world.timerAcc += STEP;
  if (world.timerAcc >= 1) {
    world.timerAcc -= 1;
    world.timer = Math.max(0, world.timer - 1);
  }

  const aDown = a.health <= 0;
  const bDown = b.health <= 0;
  if (aDown && bDown) {
    events |= endRound(world, null);
  } else if (aDown) {
    events |= endRound(world, 1);
  } else if (bDown) {
    events |= endRound(world, 0);
  } else if (world.timer <= 0) {
    if (a.health > b.health) events |= endRound(world, 0);
    else if (b.health > a.health) events |= endRound(world, 1);
    else events |= endRound(world, null);
  }
  return events;
}
