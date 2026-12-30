// Entry point: canvas setup, the fixed-step loop, input interpretation (aim, charge,
// sweep, buttons, keys), sound cues from world events, and the screenshot staging hook.

import { AIM, BUTTONS, PHYSICS, SHEET, VIEW } from './config.js';
import { makeRng, seedFromUrl } from './random.js';
import { SoundBank } from './audio.js';
import { createWorld } from './world.js';
import { drawGame } from './render.js';
import { attachInput, inside } from './input.js';
import { applyShot } from './shots.js';
import { stoneSpeed } from './physics.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const rng = makeRng(seedFromUrl(window.location.search));
const world = createWorld(rng);
const state = world.state;
const sound = new SoundBank();
const ui = { muted: false, pointerDown: false, spaceDown: false };

function resize() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(VIEW.width * scale * dpr);
  canvas.height = Math.round(VIEW.height * scale * dpr);
  canvas.style.width = `${VIEW.width * scale}px`;
  canvas.style.height = `${VIEW.height * scale}px`;
}
window.addEventListener('resize', resize);
resize();

const shotName = params.get('shot');
const staged = shotName ? applyShot(world, shotName) : false;
if (staged) {
  // A staged screenshot position holds still so the render is exact.
  state.paused = false;
  document.title = 'Button & Broom';
}

function announce(text) {
  if (status) status.textContent = text;
}

function startOrRestart() {
  sound.ensure();
  world.startMatch();
  announce(`End 1. You have the hammer. ${state.message}`);
}

function togglePause() {
  if (state.phase === 'title' || state.phase === 'final') return;
  state.paused = !state.paused;
  announce(state.paused ? 'Paused.' : 'Resumed.');
}

function toggleMute() {
  sound.ensure();
  ui.muted = sound.toggleMute();
  announce(ui.muted ? 'Sound off.' : 'Sound on.');
}

function beginCharge() {
  if (state.phase !== 'aim' || state.paused) return;
  state.aim.charging = true;
  state.aim.chargePower = PHYSICS.minPower;
  chargeDirection = 1;
}

function releaseCharge() {
  if (!state.aim.charging) return;
  state.aim.charging = false;
  if (state.phase === 'aim' && !state.paused) {
    world.throwCurrent(state.aim.angle, state.aim.chargePower, state.aim.curl);
    announce('Stone delivered. Sweep with mouse, Space or B.');
  }
}

let chargeDirection = 1;
let lastAimPoint = null;

const input = attachInput(canvas, {
  onMove(point) {
    lastAimPoint = point;
    if (state.phase === 'aim' && !state.paused) {
      const stone = state.stones.find((s) => s.id === state.movingStoneId);
      if (stone) {
        const angle = Math.atan2(point.y - stone.y, Math.max(60, point.x - stone.x));
        state.aim.angle = Math.max(-AIM.maxAngle, Math.min(AIM.maxAngle, angle));
      }
    }
  },
  onPress(point) {
    sound.ensure();
    if (inside(point, BUTTONS.pause)) { togglePause(); return; }
    if (inside(point, BUTTONS.mute)) { toggleMute(); return; }
    if (inside(point, BUTTONS.restart)) { startOrRestart(); return; }
    if ((state.phase === 'title' || state.phase === 'final') && inside(point, BUTTONS.centre)) {
      startOrRestart();
      return;
    }
    if (state.phase === 'endSummary') { world.advanceFromSummary(); return; }
    ui.pointerDown = true;
    beginCharge();
  },
  onRelease() {
    ui.pointerDown = false;
    releaseCharge();
  },
  onWheel(direction) {
    if (state.phase === 'aim') {
      state.aim.curl = Math.max(-1, Math.min(1, state.aim.curl - direction * AIM.curlStep));
    }
  },
  onKeyDown(key) {
    sound.ensure();
    if (key === 'p' || key === 'escape') togglePause();
    else if (key === 'm') toggleMute();
    else if (key === 'r') startOrRestart();
    else if (key === 'enter') {
      if (state.phase === 'title' || state.phase === 'final') startOrRestart();
      else if (state.phase === 'endSummary') world.advanceFromSummary();
      else if (state.phase === 'aim' && !state.paused) {
        world.throwCurrent(state.aim.angle, state.aim.power, state.aim.curl);
      }
    } else if (key === ' ') {
      ui.spaceDown = true;
      beginCharge();
    } else if (state.phase === 'aim' && !state.paused) {
      if (key === 'q') state.aim.curl = Math.max(-1, state.aim.curl - AIM.curlStep);
      if (key === 'e') state.aim.curl = Math.min(1, state.aim.curl + AIM.curlStep);
      if (key === 'a' || key === 'arrowleft') state.aim.angle = Math.max(-AIM.maxAngle, state.aim.angle - AIM.angleStep);
      if (key === 'd' || key === 'arrowright') state.aim.angle = Math.min(AIM.maxAngle, state.aim.angle + AIM.angleStep);
      if (key === 'w' || key === 'arrowup') state.aim.power = Math.min(PHYSICS.maxPower, state.aim.power + 2);
      if (key === 's' || key === 'arrowdown') state.aim.power = Math.max(PHYSICS.minPower, state.aim.power - 2);
    }
  },
  onKeyUp(key) {
    if (key === ' ') {
      ui.spaceDown = false;
      releaseCharge();
    }
  },
  onBlur() {
    ui.pointerDown = false;
    ui.spaceDown = false;
    state.aim.charging = false;
  },
});

function drainEvents() {
  for (const event of state.events.splice(0)) {
    if (event.type === 'collision') sound.click(event.strength);
    else if (event.type === 'whoosh') sound.whoosh();
    else if (event.type === 'sweep') sound.sweep();
    else if (event.type === 'chime') sound.chime(event.good);
    else if (event.type === 'thud') sound.thud();
  }
}

let lastTime = performance.now();
let accumulator = 0;
const STEP = 1 / 120;

function frame(now) {
  requestAnimationFrame(frame);
  let elapsed = (now - lastTime) / 1000;
  lastTime = now;
  if (elapsed > 0.25) elapsed = 0.25;
  if (staged) elapsed = 0; // staged screenshot: render one exact position

  // Charging: power climbs while held, ping-ponging at the top so a held button
  // never locks in a wild takeout by accident.
  if (state.aim.charging && !state.paused) {
    const rate = (PHYSICS.maxPower - PHYSICS.minPower) / AIM.chargeSeconds;
    state.aim.chargePower += chargeDirection * rate * elapsed;
    if (state.aim.chargePower >= PHYSICS.maxPower) {
      state.aim.chargePower = PHYSICS.maxPower;
      chargeDirection = -1;
    } else if (state.aim.chargePower <= PHYSICS.minPower && chargeDirection < 0) {
      state.aim.chargePower = PHYSICS.minPower;
      chargeDirection = 1;
    }
  }

  // Player sweeping: any of mouse held, Space held, or B held, while the stone slides.
  if (state.phase === 'moving') {
    const moving = state.stones.find((s) => s.id === state.movingStoneId);
    if (!staged && moving && moving.team === 0) {
      state.sweeping = ui.pointerDown || ui.spaceDown || input.isHeld('b');
    }
  }

  accumulator += elapsed;
  while (accumulator >= STEP) {
    world.update(STEP);
    accumulator -= STEP;
  }
  drainEvents();

  const moving = state.stones.find((s) => s.id === state.movingStoneId);
  const slideSpeed = state.phase === 'moving' && moving && moving.active ? stoneSpeed(moving) : 0;
  sound.setSliding(slideSpeed);

  const scaleX = canvas.width / VIEW.width;
  const scaleY = canvas.height / VIEW.height;
  ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
  drawGame(ctx, state, world, ui);
  void lastAimPoint;
  void SHEET;
}
requestAnimationFrame(frame);

// Small handle for automated checks and curious players in the console.
window.__buttonBroom = { world, state, sound, startOrRestart };
announce('Button & Broom. Click Play, or press Enter.');
