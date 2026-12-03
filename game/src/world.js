// Coral Coast GP — the world. One job: hold the track, the cars and the
// race clock, and advance them one fixed step at a time.
import { CARS } from './config.js';
import { buildTrack } from './track.js';
import { makeCar, stepCar, rankCars } from './physics.js';
import { driveCar, rubberBand } from './ai.js';

export const STEP = 1 / 60;

export function createWorld() {
  const track = buildTrack();
  // Grid: two rows behind the start line, player on pole.
  const grid = [
    { back: -46, lateral: 0 },
    { back: -46, lateral: -52 },
    { back: -96, lateral: 0 },
    { back: -96, lateral: -52 },
  ];
  const cars = CARS.map((spec, i) => makeCar(track, spec, grid[i].back, grid[i].lateral));
  return {
    track,
    cars,
    player: cars[0],
    raceTime: 0,
    over: false,
    get leader() {
      return rankCars(this.cars)[0];
    },
  };
}

/**
 * One fixed step. `playerDrive` is the human input { throttle, steer };
 * the AI cars drive themselves. Returns true while the race is still live.
 */
export function stepWorld(world, playerDrive, dt) {
  world.raceTime += dt;
  for (const car of world.cars) {
    let drive;
    if (car.spec.ai) {
      drive = driveCar(car, 0.9);
      drive.throttle *= rubberBand(car, world.leader);
    } else {
      drive = playerDrive;
    }
    stepCar(car, drive, dt, world.raceTime);
  }
  rankCars(world.cars);
  if (world.cars.every((c) => c.finished)) world.over = true;
  return !world.over;
}

export function resetWorld(world) {
  const fresh = createWorld();
  world.track = fresh.track;
  world.cars = fresh.cars;
  world.player = fresh.cars[0];
  world.raceTime = 0;
  world.over = false;
}
