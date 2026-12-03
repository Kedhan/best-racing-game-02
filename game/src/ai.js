// Coral Coast GP — the drivers. One job: steer a car around the racing line.
// The same logic drives the three AI rivals and, in the screenshot scenes and
// the playtest, the player car as an autopilot.
import { trackAt } from './track.js';

/**
 * Steer + throttle for `car`: aim at a point ahead on the racing line, slow
 * for the corner after it. `aggression` 0..1 scales the target speed.
 */
export function driveCar(car, aggression) {
  const track = car.track;
  const look = 90 + car.speed * 0.55;
  const ahead = trackAt(track, car.dist + look);
  const want = Math.atan2(ahead.y - car.y, ahead.x - car.x);
  let diff = want - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 2.2));
  // Corner speed: the sharper the bend ahead, the earlier the lift.
  const bend = Math.abs(trackAt(track, car.dist + 260).curve) + Math.abs(ahead.curve);
  const cornerSpeed = 560 - Math.min(320, bend * 260000);
  const target = Math.min(540, cornerSpeed) * (0.94 + 0.06 * aggression) * car.spec.skill;
  const throttle = car.speed < target ? 1 : (car.speed < target + 60 ? 0.35 : -0.4);
  return { throttle, steer };
}

/**
 * Rubber-banding that keeps the field close for a whole race (judge
 * criterion 2): a car far behind gets a small push, one far ahead a small
 * hold. Bounded, so it never decides the race by itself.
 */
export function rubberBand(car, leader) {
  if (!leader || leader === car) return 1;
  const gap = (leader.lap - car.lap) * 10000 + (leader.dist - car.dist);
  if (gap > 900) return 1.09;
  if (gap < -900) return 0.94;
  return 1;
}
