// Coral Coast GP — the screenshot scenes behind ?shot=cover|start|nitro|finish.
// Each one plays the real rules forward from a fresh world for a fixed number
// of steps, steered by the same autopilot that drives the AI cars, so every
// frame is what a short game really looks like and the same seed always gives
// the same frame.
import { RACE } from './config.js';
import { STEP, stepWorld } from './world.js';
import { driveCar } from './ai.js';

const SAMPLE = STEP;

function autopilot(world) {
  return driveCar(world.player, 1);
}

function runSteps(world, seconds, until) {
  const steps = Math.round(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    stepWorld(world, autopilot(world), SAMPLE);
    if (until && until(world)) break;
  }
}

/**
 * Stage the named scene and return { screen, camera, countdownStep } for the
 * renderer. Screens: 'cover' | 'countdown' | 'play' | 'results'.
 */
export function stageShot(name, world) {
  if (name === 'start') {
    // Grid + countdown frozen on "1": the gantry panel, all four cars, the
    // checkered line and the first corner in frame.
    return { screen: 'countdown', camera: 'start', countdownStep: 1 };
  }
  if (name === 'nitro') {
    // Drive until the player is boosting on the Bay Straight pad, then hold
    // half a second into the boost: flame, speed lines and a rival in frame.
    runSteps(world, 600, (w) => w.player.nitro > 0.4 && w.player.dist < w.track.length * 0.12);
    return { screen: 'play', camera: 'nitro', countdownStep: 0 };
  }
  if (name === 'finish') {
    // A full three-lap race, won by the player: the results screen.
    runSteps(world, 600, (w) => w.over);
    return { screen: 'results', camera: 'cover', countdownStep: 0 };
  }
  // Cover: mid-race, lap 3, player in P1 — the whole coastal loop, the HUD
  // and the minimap in one bright frame.
  runSteps(world, 600, (w) => w.player.lapsDone >= 2 && w.player.place === 1 && w.player.dist > w.track.length * 0.4);
  return { screen: 'play', camera: 'cover', countdownStep: 0 };
}

export { RACE };
