// Coral Coast GP — car physics and the race. One job: move the cars, count
// the laps honestly and decide the places.
//
// Progress is an unwrapped accumulator: the grid sits behind the start line
// (negative progress), so the first crossing of the line starts lap 1 and
// every later crossing is a real lap — no wrap tricks, no display lag.
import { PHYSICS, RACE } from './config.js';
import { trackAt, trackLocate, onNitroPad } from './track.js';

export function makeCar(track, spec, gridBack, lateral) {
  const p = trackAt(track, gridBack);
  const nx = -Math.sin(p.angle);
  const ny = Math.cos(p.angle);
  return {
    track,
    spec,
    x: p.x + nx * lateral,
    y: p.y + ny * lateral,
    angle: p.angle,
    speed: 0,
    progress: gridBack, // unwrapped distance along the loop
    dist: ((gridBack % track.length) + track.length) % track.length,
    hint: p.index,
    lateral,
    offTrack: false,
    lap: 1,
    lapsDone: 0,
    finished: false,
    finishTime: 0,
    lapStart: 0,
    lastLap: 0,
    bestLap: 0,
    nitro: 0,
    nitroUsed: 0,
    place: 1,
    trail: [],
  };
}

export function kmh(car) {
  // Display speed: top speed reads ~227 km/h, nitro boost ~329 km/h.
  return Math.round(car.speed * 0.42);
}

/** One fixed step for a car. `drive` is { throttle: -1..1, steer: -1..1 }. */
export function stepCar(car, drive, dt, raceTime) {
  const track = car.track;
  const pad = onNitroPad(track, car.dist);
  if (pad && car.nitro <= 0 && car.speed > 60) {
    car.nitro = RACE.nitroSeconds;
    car.nitroUsed += 1;
  }
  if (car.nitro > 0) car.nitro -= dt;
  const boosting = car.nitro > 0;
  const maxSpeed = (car.offTrack ? PHYSICS.offTrackMax : PHYSICS.maxSpeed * car.spec.skill) * (boosting ? RACE.nitroBoost : 1);
  const accel = PHYSICS.accel * (boosting ? 1.7 : 1) * (car.offTrack ? 0.45 : 1);
  if (drive.throttle > 0) car.speed += accel * drive.throttle * dt;
  else if (drive.throttle < 0) car.speed += PHYSICS.brake * drive.throttle * dt;
  // Drag: gentle at low speed, strong near the top so every car has a top end.
  car.speed -= car.speed * PHYSICS.drag * dt * (0.35 + 0.65 * (car.speed / PHYSICS.maxSpeed));
  if (car.speed > maxSpeed) car.speed = maxSpeed;
  if (car.speed < 0) car.speed = 0;
  // Steering eases off as speed rises, so fast corners stay controllable.
  const steerAuthority = PHYSICS.steerRate * (1 - 0.55 * Math.min(1, car.speed / PHYSICS.maxSpeed));
  car.angle += drive.steer * steerAuthority * dt * (car.speed > 5 ? 1 : 0);
  car.x += Math.cos(car.angle) * car.speed * dt;
  car.y += Math.sin(car.angle) * car.speed * dt;
  // Windowed locate keeps the car on its honest progress — no teleporting
  // across the track, no course-cut exploit.
  const loc = trackLocate(track, car.x, car.y, car.hint);
  const prevWrapped = car.dist;
  let delta = loc.dist - prevWrapped;
  if (delta < -track.length * 0.5) delta += track.length;
  else if (delta > track.length * 0.5) delta -= track.length;
  // A single step can never move the car far along the track; clamp it.
  if (Math.abs(delta) > 320) delta = 0;
  car.progress += delta;
  car.dist = ((car.progress % track.length) + track.length) % track.length;
  car.hint = loc.index;
  car.lateral = loc.lateral;
  car.offTrack = loc.off;
  // Skid trail while steering hard at speed (fades by length cap).
  if (Math.abs(drive.steer) > 0.55 && car.speed > 300) {
    car.trail.push([car.x, car.y]);
    if (car.trail.length > 42) car.trail.shift();
  } else if (car.trail.length > 0 && Math.random() < 0.1) {
    car.trail.shift();
  }
  // Lap timing from the unwrapped progress: the authoritative lap count
  // lives here, and the HUD reads it straight from here every frame.
  const done = Math.floor(car.progress / track.length);
  if (done > car.lapsDone) {
    const lapTime = raceTime - car.lapStart;
    car.lastLap = lapTime;
    if (car.bestLap === 0 || lapTime < car.bestLap) car.bestLap = lapTime;
    car.lapStart = raceTime;
    car.lapsDone = done;
    car.lap = Math.min(RACE.laps, done + 1);
    if (done >= RACE.laps && !car.finished) {
      car.finished = true;
      car.finishTime = raceTime;
    }
  }
  return boosting;
}

/** Places by (laps done, progress) — most progress first. */
export function rankCars(cars) {
  const order = [...cars].sort((a, b) => {
    if (a.finished !== b.finished) return a.finished ? -1 : 1;
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.lapsDone !== b.lapsDone) return b.lapsDone - a.lapsDone;
    return b.progress - a.progress;
  });
  for (let i = 0; i < order.length; i += 1) order[i].place = i + 1;
  return order;
}
