// Boot and the one loop: input is read every frame, the match advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, fight,
// paused and match over.
//
// ?seed=N fixes the sparks and smoke. ?shot=cover|special|block|win (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot.
import { RECORD_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BLOCKED, EVENT_HIT, EVENT_KO, EVENT_MATCH, EVENT_ROUND, stepWorld } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readRecord() {
  try {
    const raw = window.localStorage.getItem(RECORD_KEY);
    if (!raw) return { wins: 0, losses: 0 };
    const parsed = JSON.parse(raw);
    return { wins: parsed.wins || 0, losses: parsed.losses || 0 };
  } catch {
    return { wins: 0, losses: 0 };
  }
}

function saveRecord(record) {
  try {
    window.localStorage.setItem(RECORD_KEY, JSON.stringify(record));
  } catch {
    // Storage can be off (private windows): the record then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, 4.2, readRecord());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let record = readRecord();
  let accumulator = 0;
  let last = performance.now();
  let time = 0;

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    const fresh = createWorld(createRandom(Math.floor(Math.random() * 4294967296)));
    world.fighters = fresh.fighters;
    world.round = 1;
    world.phase = fresh.phase;
    world.phaseT = 0;
    world.timer = fresh.timer;
    world.timerAcc = 0;
    world.hitstop = 0;
    world.shake = 0;
    world.slowmo = 0;
    world.particles = [];
    world.projectiles = [];
    world.winner = null;
    world.roundWinner = null;
    screen = SCREEN_PLAY;
    audio.play('bell');
    announce('Round 1. Brass versus Bloom. Fight!');
  }

  function playEvents(events, lastEvents) {
    if (events & EVENT_KO) {
      audio.play('ko');
      announce('K.O.!');
    } else if (events & EVENT_HIT) {
      audio.play(world.lastHitKind === 'heavy' ? 'heavy' : world.lastHitKind === 'special' ? 'special' : 'hit');
    } else if (events & EVENT_BLOCKED) {
      audio.play('block');
    }
    if (events & EVENT_MATCH) {
      audio.play('win');
      if (world.winner === 0) record.wins += 1;
      else record.losses += 1;
      saveRecord(record);
      announce(`${world.fighters[world.winner].def.name} wins the match!`);
    } else if (events & EVENT_ROUND) {
      audio.play('bell');
    }
    for (const name of lastEvents) {
      if (name === 'swing') audio.play('swing');
      else if (name === 'jump') audio.play('jump');
      else if (name === 'land') audio.play('land');
      else if (name === 'special') audio.play('special');
      else if (name === 'gear') audio.play('gear');
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    const click = input.takeClick();
    if (click) audio.unlock();
    if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) {
      startMatch();
      return;
    }
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startMatch();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
      return;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    if (click && screen === SCREEN_TITLE) startMatch();
    else if (click && screen === SCREEN_OVER) startMatch();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    time += dt;
    handleActions();
    if (screen === SCREEN_PLAY) {
      accumulator += dt;
      while (accumulator >= STEP) {
        const events = stepWorld(world, input.read());
        playEvents(events, world.lastEvents);
        accumulator -= STEP;
        if (world.phase === 'matchEnd') screen = SCREEN_OVER;
      }
    } else {
      accumulator = 0;
      // On the title screen the two fighters stand idle behind the panel;
      // the match itself only runs once it starts.
    }
    renderer.draw(world, screen, time, record);
  }

  // Leaving the tab pauses a running match rather than letting the timer run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });
  window.addEventListener('resize', () => renderer.resize());

  announce('Brass and Bloom, a clockwork duel. Press Enter or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
