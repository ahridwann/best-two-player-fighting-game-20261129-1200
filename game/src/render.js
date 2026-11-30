// Everything the eye sees: the gearworks arena at dusk, the two clockwork
// duelists drawn as vector shapes (no images, no borrowed art), the sparks,
// and every screen from the title to the winner's banner.

import { FIELD, MAX_HEALTH, MAX_METER, PALETTE, ROUNDS_TO_WIN } from './config.js';
import { PHASE_FIGHT, PHASE_INTRO, PHASE_MATCH_END, PHASE_ROUND_END } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function drawGear(ctx, x, y, radius, teeth, rotation, colour) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.fillStyle = colour;
  ctx.beginPath();
  for (let i = 0; i < teeth; i += 1) {
    const a0 = (i / teeth) * Math.PI * 2;
    const a1 = ((i + 0.45) / teeth) * Math.PI * 2;
    const a2 = ((i + 0.55) / teeth) * Math.PI * 2;
    const a3 = ((i + 1) / teeth) * Math.PI * 2;
    ctx.lineTo(Math.cos(a0) * radius * 1.18, Math.sin(a0) * radius * 1.18);
    ctx.lineTo(Math.cos(a1) * radius * 1.18, Math.sin(a1) * radius * 1.18);
    ctx.lineTo(Math.cos(a2) * radius * 0.92, Math.sin(a2) * radius * 0.92);
    ctx.lineTo(Math.cos(a3) * radius * 0.92, Math.sin(a3) * radius * 0.92);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawStage(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.55, PALETTE.skyMid);
  sky.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, FIELD.width, FIELD.groundY + 4);

  // Low sun, half-hidden behind the rooftops.
  const glow = ctx.createRadialGradient(1010, 470, 10, 1010, 470, 260);
  glow.addColorStop(0, 'rgba(255, 178, 80, 0.85)');
  glow.addColorStop(0.35, 'rgba(255, 122, 60, 0.35)');
  glow.addColorStop(1, 'rgba(255, 122, 60, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(700, 180, 620, 440);
  ctx.fillStyle = PALETTE.sunCore;
  ctx.beginPath();
  ctx.arc(1010, 470, 58, 0, Math.PI * 2);
  ctx.fill();

  // Rooftop silhouettes and chimneys.
  ctx.fillStyle = '#241c33';
  ctx.fillRect(0, 470, 240, 150);
  ctx.fillRect(180, 420, 60, 200);
  ctx.fillRect(1080, 500, 200, 120);
  ctx.fillRect(1150, 440, 46, 180);
  ctx.fillStyle = '#2e2440';
  ctx.fillRect(60, 440, 90, 30);
  ctx.fillRect(1180, 410, 70, 30);

  // Slow-turning gears on the back wall, never brighter than the fighters.
  drawGear(ctx, 180, 330, 86, 10, time * 0.12, PALETTE.gearBack);
  drawGear(ctx, 330, 260, 58, 8, -time * 0.18, PALETTE.gearMid);
  drawGear(ctx, 1120, 300, 72, 9, time * 0.15, PALETTE.gearBack);
  drawGear(ctx, 640, 180, 46, 8, -time * 0.22, PALETTE.gearMid);

  // Hanging lanterns with warm light pools.
  for (const lx of [300, 640, 980]) {
    ctx.strokeStyle = '#171223';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(lx, 0);
    ctx.lineTo(lx, 96);
    ctx.stroke();
    const lamp = ctx.createRadialGradient(lx, 116, 4, lx, 116, 90);
    lamp.addColorStop(0, 'rgba(255, 200, 110, 0.5)');
    lamp.addColorStop(1, 'rgba(255, 200, 110, 0)');
    ctx.fillStyle = lamp;
    ctx.fillRect(lx - 90, 26, 180, 180);
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.moveTo(lx - 12, 100);
    ctx.lineTo(lx + 12, 100);
    ctx.lineTo(lx + 8, 128);
    ctx.lineTo(lx - 8, 128);
    ctx.closePath();
    ctx.fill();
  }

  // Riveted floor.
  ctx.fillStyle = PALETTE.floorTop;
  ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
  ctx.fillStyle = PALETTE.floorFace;
  ctx.fillRect(0, FIELD.groundY + 52, FIELD.width, FIELD.height - FIELD.groundY - 52);
  ctx.strokeStyle = PALETTE.floorLine;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, FIELD.groundY + 52);
  ctx.lineTo(FIELD.width, FIELD.groundY + 52);
  ctx.moveTo(0, FIELD.groundY);
  ctx.lineTo(FIELD.width, FIELD.groundY);
  ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  for (let x = 80; x < FIELD.width; x += 160) {
    ctx.beginPath();
    ctx.arc(x, FIELD.groundY + 26, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Centre cog inlaid in the floor.
  drawGear(ctx, 640, FIELD.groundY + 78, 26, 8, time * 0.05, '#4d3d5e');
}

/** How far a fighter's striking arm is extended, 0 at rest, 1 at full reach. */
function armExtension(fighter) {
  if (fighter.state !== 'attack' || !fighter.attack) return 0;
  const move = fighter.attack;
  const t = fighter.stateT;
  if (t < move.startup) return 0.25 * (t / Math.max(1, move.startup));
  if (t < move.startup + move.active) return 1;
  const done = (t - move.startup - move.active) / Math.max(1, move.recovery);
  return Math.max(0, 1 - done);
}

function drawFighter(ctx, fighter, time) {
  const f = fighter;
  const def = f.def;
  const ground = FIELD.groundY;
  const h = def.bodyHeight;
  const w = def.bodyWidth;
  const dir = f.facing;
  const bob = f.state === 'idle' ? Math.sin(time * 2.4 + (f.kind === 'bloom' ? 1.4 : 0)) * 3 : 0;
  const walkSwing = f.state === 'walk' ? Math.sin(f.walkPhase) * 9 : 0;
  const lean = f.state === 'hit' ? -0.22 * dir : f.state === 'block' || f.state === 'blockstun' ? 0.12 * dir : 0;
  const crouchDrop = f.crouching || f.state === 'crouch' || f.state === 'block' ? h * 0.24 : 0;
  const flash = f.flash > 0;

  ctx.save();
  ctx.translate(f.x, ground + crouchDrop * 0 + 0);
  if (f.state === 'ko') {
    // Fallen flat, face up, gears still.
    ctx.rotate(dir * Math.PI * 0.5 * 0.94);
    ctx.translate(0, -h * 0.28);
  } else {
    ctx.rotate(lean);
    ctx.translate(0, bob * 0.4);
  }
  const air = ground - f.y;
  ctx.translate(0, -air);

  const brass = f.kind === 'brass';
  const body = brass ? PALETTE.brassBody : PALETTE.bloomBody;
  const light = brass ? PALETTE.brassLight : PALETTE.bloomLight;
  const dark = brass ? PALETTE.brassDark : PALETTE.bloomDark;
  const glow = brass ? PALETTE.brassGlow : PALETTE.bloomGlow;
  const top = -h;
  const ext = armExtension(f);

  // Shadow on the floor.
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(f.x, ground + 8, w * 0.75, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Back leg and front leg.
  ctx.fillStyle = dark;
  const legSwing = f.state === 'walk' ? walkSwing : 0;
  ctx.fillRect(-w * 0.28 - 7 + legSwing * 0.4, -52, 14, 52);
  ctx.fillStyle = body;
  ctx.fillRect(w * 0.1 - 7 - legSwing * 0.4, -52, 14, 52);
  // Feet.
  ctx.fillStyle = dark;
  ctx.fillRect(-w * 0.28 - 11 + legSwing * 0.4, -8, 24, 8);
  ctx.fillRect(w * 0.1 - 11 - legSwing * 0.4, -8, 24, 8);

  if (brass) {
    // Broad riveted torso, wider at the shoulders.
    ctx.fillStyle = flash ? '#ffffff' : body;
    ctx.beginPath();
    ctx.moveTo(-w * 0.62, top + h * 0.28);
    ctx.lineTo(-w * 0.58, top + h * 0.62);
    ctx.lineTo(w * 0.58, top + h * 0.62);
    ctx.lineTo(w * 0.62, top + h * 0.28);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = light;
    ctx.fillRect(-w * 0.5, top + h * 0.34, w, 8);
    // Chest boiler gauge.
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.arc(0, top + h * 0.52, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, top + h * 0.52, 6, 0, Math.PI * 2);
    ctx.fill();
    // Gear shoulder pads.
    drawGear(ctx, -w * 0.58, top + h * 0.3, 15, 8, time * 0.4, dark);
    drawGear(ctx, w * 0.58, top + h * 0.3, 15, 8, -time * 0.4, dark);
    // Round brass head with a glowing eye slit and a chimney stack.
    ctx.fillStyle = flash ? '#ffffff' : light;
    ctx.beginPath();
    ctx.arc(0, top + h * 0.12, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = dark;
    ctx.fillRect(dir * 2 - 4, top + h * 0.12 - 16, 8, 20);
    ctx.fillStyle = glow;
    ctx.fillRect(dir * 4 - 12, top + h * 0.12 - 4, 22, 5);
    ctx.fillStyle = dark;
    ctx.fillRect(-6, top - 6, 12, 12);
    ctx.fillStyle = 'rgba(255,210,122,0.7)';
    ctx.fillRect(-4, top - 10, 8, 5);
    // Back arm (piston).
    ctx.strokeStyle = dark;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(-dir * w * 0.4, top + h * 0.36);
    ctx.lineTo(-dir * w * 0.4 - dir * 18, top + h * 0.58);
    ctx.stroke();
    // Striking arm: extends toward the foe as the move lands.
    const reach = (f.attack ? f.attack.reach : 60) * ext;
    const armY = top + h * 0.36 + (f.attack && f.attack.kind === 'heavy' ? -14 * ext : 0);
    ctx.strokeStyle = flash ? '#ffffff' : body;
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(dir * w * 0.4, top + h * 0.36);
    ctx.lineTo(dir * (w * 0.4 + 26 + reach * 0.7), armY);
    ctx.stroke();
    // Brass fist, or the gear for a special.
    if (f.attack && f.attack.kind === 'special' && ext > 0.3) {
      drawGear(ctx, dir * (w * 0.4 + 30 + reach * 0.7), armY, 16, 8, time * 2, light);
    } else {
      ctx.fillStyle = flash ? '#ffffff' : light;
      ctx.beginPath();
      ctx.arc(dir * (w * 0.4 + 30 + reach * 0.7), armY, 12, 0, Math.PI * 2);
      ctx.fill();
    }
    // Block: a gear shield in front, ringed with a blue guard glow.
    if (f.state === 'block' || f.state === 'blockstun') {
      ctx.fillStyle = 'rgba(159, 216, 255, 0.28)';
      ctx.beginPath();
      ctx.arc(dir * (w * 0.55 + 20), top + h * 0.45, 40, 0, Math.PI * 2);
      ctx.fill();
      drawGear(ctx, dir * (w * 0.55 + 20), top + h * 0.45, 28, 9, time * 0.8, light);
    }
  } else {
    // Slim verdant torso with a petal skirt.
    ctx.fillStyle = flash ? '#ffffff' : body;
    ctx.beginPath();
    ctx.moveTo(-w * 0.42, top + h * 0.3);
    ctx.lineTo(-w * 0.5, top + h * 0.6);
    ctx.lineTo(w * 0.5, top + h * 0.6);
    ctx.lineTo(w * 0.42, top + h * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = light;
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.ellipse(i * w * 0.18, top + h * 0.66, 9, 16, i * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
    // Leaf crest and glowing eyes.
    ctx.fillStyle = flash ? '#ffffff' : light;
    ctx.beginPath();
    ctx.arc(0, top + h * 0.14, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.ellipse(-6, top + h * 0.02, 12, 22, -0.5, 0, Math.PI * 2);
    ctx.ellipse(8, top + h * 0.02, 12, 22, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(dir * 6 - 4, top + h * 0.14, 3, 0, Math.PI * 2);
    ctx.arc(dir * 6 + 6, top + h * 0.14, 3, 0, Math.PI * 2);
    ctx.fill();
    // Vine arms: the back one trails, the front one strikes.
    const reach = (f.attack ? f.attack.reach : 50) * ext;
    const armY = top + h * 0.38;
    ctx.strokeStyle = dark;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-dir * w * 0.35, armY);
    ctx.quadraticCurveTo(-dir * (w * 0.6 + 10), armY + 26, -dir * (w * 0.5 + 22), armY + 44);
    ctx.stroke();
    if (f.attack && f.attack.kind === 'special' && ext > 0.2) {
      // The vine lash: a long green lash with thorns, reaching far.
      ctx.strokeStyle = flash ? '#ffffff' : light;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(dir * w * 0.35, armY);
      ctx.quadraticCurveTo(dir * (w * 0.5 + reach * 0.5), armY - 18, dir * (w * 0.5 + reach), armY + 6);
      ctx.stroke();
      ctx.fillStyle = glow;
      for (let i = 1; i <= 3; i += 1) {
        const px = dir * (w * 0.5 + (reach * i) / 3.4);
        ctx.beginPath();
        ctx.arc(px, armY - 8 + i * 4, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.strokeStyle = flash ? '#ffffff' : light;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(dir * w * 0.35, armY);
      ctx.lineTo(dir * (w * 0.35 + 22 + reach * 0.7), armY + (f.attack && f.attack.kind === 'heavy' ? -12 * ext : 4));
      ctx.stroke();
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(dir * (w * 0.35 + 24 + reach * 0.7), armY + 4, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    // Block: a woven leaf shield, ringed with a blue guard glow.
    if (f.state === 'block' || f.state === 'blockstun') {
      ctx.fillStyle = 'rgba(159, 216, 255, 0.28)';
      ctx.beginPath();
      ctx.arc(dir * (w * 0.55 + 16), top + h * 0.45, 38, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(111, 211, 165, 0.9)';
      ctx.beginPath();
      ctx.ellipse(dir * (w * 0.55 + 16), top + h * 0.45, 14, 32, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = dark;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(dir * (w * 0.55 + 16), top + h * 0.45, 14, 32, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Win pose: the victor raises the striking arm.
  if (f.state === 'win') {
    ctx.strokeStyle = body;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(dir * w * 0.3, top + h * 0.36);
    ctx.lineTo(dir * w * 0.3 + 6, top - 6);
    ctx.stroke();
  }
  ctx.restore();
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    if (p.kind === 'spark') {
      ctx.strokeStyle = p.colour;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = p.size * 0.7;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 0.45, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = p.colour;
      ctx.globalAlpha = alpha * 0.6;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawGearProjectile(ctx, proj) {
  drawGear(ctx, proj.x, proj.y, 17, 8, proj.spin, PALETTE.brassLight);
  ctx.fillStyle = 'rgba(255, 210, 122, 0.5)';
  ctx.beginPath();
  ctx.arc(proj.x, proj.y, 24, 0, Math.PI * 2);
  ctx.fill();
}

function healthBar(ctx, x, y, width, health, alignRight, colour) {
  ctx.fillStyle = PALETTE.healthBack;
  ctx.fillRect(x, y, width, 22);
  const fill = Math.max(0, health / MAX_HEALTH) * width;
  const grad = ctx.createLinearGradient(x, y, x + width, y);
  grad.addColorStop(0, colour);
  grad.addColorStop(1, health < 30 ? PALETTE.healthLow : PALETTE.healthFull);
  ctx.fillStyle = grad;
  if (alignRight) ctx.fillRect(x + width - fill, y + 2, fill, 18);
  else ctx.fillRect(x, y + 2, fill, 18);
  ctx.strokeStyle = '#0e0a14';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, width, 22);
  // Damage ticks every 10 health.
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 10; i += 1) {
    const tx = x + (width * i) / 10;
    ctx.beginPath();
    ctx.moveTo(tx, y);
    ctx.lineTo(tx, y + 22);
    ctx.stroke();
  }
}

function drawHud(ctx, world) {
  const [a, b] = world.fighters;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 26px ' + '"Trebuchet MS", sans-serif';
  ctx.fillStyle = PALETTE.brassLight;
  ctx.fillText('BRASS', 48, 44);
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.bloomLight;
  ctx.fillText('BLOOM', 1232, 44);
  healthBar(ctx, 48, 54, 480, a.health, false, PALETTE.brassLight);
  healthBar(ctx, 752, 54, 480, b.health, true, PALETTE.bloomLight);

  // Round pips under each health bar.
  for (let i = 0; i < ROUNDS_TO_WIN; i += 1) {
    ctx.fillStyle = i < a.wins ? PALETTE.brassGlow : 'rgba(244,234,216,0.25)';
    ctx.beginPath();
    ctx.arc(66 + i * 28, 94, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i < b.wins ? PALETTE.bloomGlow : 'rgba(244,234,216,0.25)';
    ctx.beginPath();
    ctx.arc(1214 - i * 28, 94, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Timer in the middle.
  ctx.fillStyle = PALETTE.panel;
  ctx.beginPath();
  ctx.arc(640, 66, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.banner;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = world.timer <= 10 ? '#ff6b5e' : PALETTE.text;
  ctx.font = 'bold 34px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(world.timer), 640, 78);

  // Meter bars.
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.fillRect(48, 104, 240, 10);
  ctx.fillRect(992, 104, 240, 10);
  ctx.fillStyle = PALETTE.meterFill;
  ctx.fillRect(48, 104, 240 * (a.meter / MAX_METER), 10);
  ctx.fillRect(992 + 240 * (1 - b.meter / MAX_METER), 104, 240 * (b.meter / MAX_METER), 10);
  ctx.font = '12px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  if (a.meter >= 50) {
    ctx.fillStyle = PALETTE.meterFill;
    ctx.fillText('SPECIAL READY — press H', 48, 130);
  } else {
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('SPECIAL METER', 48, 130);
  }
  ctx.textAlign = 'right';
  if (b.meter >= 50) {
    ctx.fillStyle = PALETTE.meterFill;
    ctx.fillText('SPECIAL READY — press /', 1232, 130);
  } else {
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('SPECIAL METER', 1232, 130);
  }

  // Round label.
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('ROUND ' + world.round, 640, 128);
}

function banner(ctx, big, small) {
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(10, 6, 18, 0.55)';
  ctx.fillRect(0, 250, FIELD.width, 190);
  ctx.fillStyle = PALETTE.banner;
  ctx.font = 'bold 84px "Trebuchet MS", sans-serif';
  ctx.shadowColor = 'rgba(255, 178, 80, 0.8)';
  ctx.shadowBlur = 30;
  ctx.fillText(big, 640, 340);
  ctx.shadowBlur = 0;
  if (small) {
    ctx.fillStyle = PALETTE.text;
    ctx.font = '28px "Trebuchet MS", sans-serif';
    ctx.fillText(small, 640, 392);
  }
}

function drawTitle(ctx, time, record) {
  ctx.fillStyle = 'rgba(10, 6, 18, 0.45)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.banner;
  ctx.font = 'bold 92px "Trebuchet MS", sans-serif';
  ctx.shadowColor = 'rgba(255, 178, 80, 0.7)';
  ctx.shadowBlur = 34;
  ctx.fillText('BRASS & BLOOM', 640, 210);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.text;
  ctx.font = '30px "Trebuchet MS", sans-serif';
  ctx.fillText('— a clockwork duel —', 640, 258);
  ctx.font = '22px "Trebuchet MS", sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Two rival clockwork duelists. Best of three rounds. First to two round wins takes the match.', 640, 310);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 24px "Trebuchet MS", sans-serif';
  ctx.fillText('Press ENTER or click to start', 640, 380);
  const pulse = 0.55 + Math.sin(time * 3) * 0.45;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = PALETTE.banner;
  ctx.beginPath();
  ctx.arc(640, 380, 150, 0, Math.PI * 2);
  ctx.strokeStyle = PALETTE.banner;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.globalAlpha = 1;

  ctx.font = '19px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.brassLight;
  ctx.fillText('PLAYER 1 — BRASS', 330, 450);
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('A / D move      W jump      S block', 330, 480);
  ctx.fillText('F jab      G heavy      H special (50 meter)', 330, 510);
  ctx.fillStyle = PALETTE.bloomLight;
  ctx.fillText('PLAYER 2 — BLOOM', 700, 450);
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('← / → move      ↑ jump      ↓ block', 700, 480);
  ctx.fillText(', jab      . heavy      / special (50 meter)', 700, 510);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '17px "Trebuchet MS", sans-serif';
  ctx.fillText('P / Esc pause      R restart      Mouse: click a fighter to jab with it', 640, 566);
  ctx.fillText('Jab is quick and short. Heavy reaches further and stuns. Special costs meter — block it or jump it.', 640, 596);
  if (record && (record.wins || record.losses)) {
    ctx.fillText(`Match record on this machine: ${record.wins} Brass wins · ${record.losses} Bloom wins`, 640, 640);
  }
}

function drawMatchEnd(ctx, world) {
  const winner = world.fighters[world.winner];
  const loser = world.fighters[1 - world.winner];
  ctx.fillStyle = 'rgba(10, 6, 18, 0.6)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = winner.kind === 'brass' ? PALETTE.brassGlow : PALETTE.bloomGlow;
  ctx.font = 'bold 88px "Trebuchet MS", sans-serif';
  ctx.shadowColor = 'rgba(255, 178, 80, 0.7)';
  ctx.shadowBlur = 30;
  ctx.fillText(winner.def.name + ' WINS!', 640, 300);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.text;
  ctx.font = '30px "Trebuchet MS", sans-serif';
  ctx.fillText(`${winner.def.name} takes the match ${winner.wins} – ${loser.wins} over ${loser.def.name}`, 640, 356);
  ctx.font = '22px "Trebuchet MS", sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Press R to run it back, or ENTER for the title screen', 640, 404);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const scale = { x: 1, y: 1, ox: 0, oy: 0 };

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(2, Math.round(rect.width * dpr));
    canvas.height = Math.max(2, Math.round(rect.height * dpr));
    const s = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    scale.x = s;
    scale.y = s;
    scale.ox = (canvas.width - FIELD.width * s) / 2;
    scale.oy = (canvas.height - FIELD.height * s) / 2;
  }
  resize();

  return {
    resize,
    draw(world, screen, time, record) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#0e0a14';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(scale.x, 0, 0, scale.y, scale.ox, scale.oy);
      if (world.shake > 0.4) {
        const mag = world.shake;
        ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
      }
      drawStage(ctx, time);
      for (const proj of world.projectiles) drawGearProjectile(ctx, proj);
      for (const f of world.fighters) drawFighter(ctx, f, time);
      drawParticles(ctx, world.particles);

      if (screen === SCREEN_TITLE) {
        drawTitle(ctx, time, record);
        return;
      }
      drawHud(ctx, world);
      if (world.phase === PHASE_INTRO) {
        banner(ctx, 'ROUND ' + world.round, world.round === 1 ? 'Brass vs Bloom — first to two rounds' : 'First to two rounds wins the match');
      } else if (world.phase === PHASE_ROUND_END && world.winner === null) {
        const name = world.roundWinner === null ? 'DRAW' : world.fighters[world.roundWinner].def.name + ' TAKES THE ROUND';
        banner(ctx, world.roundWinner === null ? 'DRAW' : 'K.O.!', name);
      } else if (world.phase === PHASE_MATCH_END) {
        drawMatchEnd(ctx, world);
      } else if (world.phase === PHASE_FIGHT && world.timer <= 10 && world.timer > 0) {
        // The last seconds tick louder on screen.
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(255, 107, 94, 0.9)';
        ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
        ctx.fillText('FINAL SECONDS', 640, 170);
      }
      if (screen === SCREEN_PAUSED) {
        ctx.fillStyle = 'rgba(10, 6, 18, 0.6)';
        ctx.fillRect(0, 0, FIELD.width, FIELD.height);
        banner(ctx, 'PAUSED', 'P / Esc to resume — R to restart the match');
      }
    },
  };
}
