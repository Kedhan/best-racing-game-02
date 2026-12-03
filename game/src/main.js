// Coral Coast GP — boot and the one loop. Input is read every frame, the
// world advances in fixed 1/60 s steps, and the renderer paints what is
// there. Screens: title, countdown, play, paused, results.
//
// ?seed=N fixes the race. ?shot=cover|start|nitro|finish (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { VIEW, RACE } from './config.js';
import { createWorld, stepWorld, resetWorld, STEP } from './world.js';
import { makeCamera, fitCamera, followCamera, draw } from './render.js';
import { stageShot } from './shots.js';
import { driveCar } from './ai.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 1;
void seed;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
const world = createWorld();
const camera = makeCamera();
fitCamera(camera, world.track);

let screen = 'title';
let countdownLeft = 0;
let countdownStep = 3;
let time = 0;
let last = performance.now();

const keys = new Set();
window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
  keys.add(e.key);
  if (e.key === ' ') onConfirm();
  if (e.key === 'p' || e.key === 'P') onPause();
  if (e.key === 'r' || e.key === 'R') onRestart();
});
window.addEventListener('keyup', (e) => keys.delete(e.key));
canvas.addEventListener('pointerdown', () => onConfirm());

function playerDrive() {
  // Test hook: ?auto=1 (or window.__coralAuto) steers the player with the
  // same autopilot as the AI — used by the playtest, never by a human game.
  if (params.get('auto') === '1' || window.__coralAuto) return driveCar(world.player, 1);
  const up = keys.has('ArrowUp') || keys.has('w') || keys.has('W');
  const down = keys.has('ArrowDown') || keys.has('s') || keys.has('S');
  const left = keys.has('ArrowLeft') || keys.has('a') || keys.has('A');
  const right = keys.has('ArrowRight') || keys.has('d') || keys.has('D');
  return {
    throttle: up ? 1 : down ? -1 : 0,
    steer: (left ? -1 : 0) + (right ? 1 : 0),
  };
}

function onConfirm() {
  if (screen === 'title') {
    screen = 'countdown';
    countdownLeft = RACE.countdownStep * 3;
    countdownStep = 3;
  } else if (screen === 'results') {
    onRestart();
  }
}

function onPause() {
  if (screen === 'play') screen = 'paused';
  else if (screen === 'paused') screen = 'play';
}

function onRestart() {
  resetWorld(world);
  fitCamera(camera, world.track);
  screen = 'title';
  countdownLeft = 0;
  countdownStep = 3;
}

function setStatus(text) {
  status.textContent = text;
}

function frame(now) {
  const dt = Math.min(MAX_FRAME, (now - last) / 1000);
  last = now;
  time += dt;
  if (screen === 'countdown') {
    countdownLeft -= dt;
    countdownStep = Math.max(0, Math.ceil(countdownLeft / RACE.countdownStep));
    if (countdownLeft <= 0) {
      screen = 'play';
      countdownStep = 0;
    }
  } else if (screen === 'play') {
    let acc = dt;
    while (acc > 0) {
      const step = Math.min(STEP, acc);
      stepWorld(world, playerDrive(), step);
      acc -= step;
    }
    followCamera(camera, world.player);
    if (world.over) screen = 'results';
    setStatus(`Lap ${Math.min(RACE.laps, world.player.lap)} of ${RACE.laps}, position ${world.player.place}.`);
  }
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  draw(ctx, world, camera, screen, countdownStep, time);
  requestAnimationFrame(frame);
}

function runShot(name) {
  const staged = stageShot(name, world);
  if (staged.camera === 'cover') fitCamera(camera, world.track);
  else if (staged.camera === 'start') {
    const s = world.track.points[0];
    camera.x = s[0] + 120;
    camera.y = s[1] - 60;
    camera.scale = 0.62;
    camera.mode = 'start';
  } else {
    // Nitro: snap the camera straight onto the player, no lerp — a staged
    // frame must be centred on the action at once.
    camera.x = world.player.x + 140;
    camera.y = world.player.y;
    camera.scale = 0.8;
    camera.mode = 'nitro';
  }
  let painted = 0;
  function paint() {
    draw(ctx, world, camera, staged.screen, staged.countdownStep, 1.2);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

// The playtest's handle: the world, the track and the live player state.
window.__coral = { world, camera, version: 'coral-coast-gp-1' };

if (shot) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  runShot(shot);
} else {
  requestAnimationFrame(frame);
}
