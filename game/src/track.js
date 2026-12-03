// Coral Coast GP — the track. One job: the coastal loop's shape, its samples,
// the racing line, the nitro pads and the named corners.
// A closed Catmull-Rom loop through 14 control points: a long Bay Straight along
// the sea, a 180-degree Lighthouse Hairpin, an S-shaped Palm Chicane, the fast
// Coral Sweep and the Harbour Bend back to the start. Not a figure-8.
import { PHYSICS } from './config.js';

const CONTROL = [
  [350, 1180], // start / finish, Bay Straight
  [900, 1220],
  [1450, 1160],
  [1880, 1000], // Lighthouse Hairpin approach
  [2050, 720],
  [1980, 420], // hairpin top
  [1680, 330],
  [1380, 470], // Palm Chicane entry
  [1120, 300],
  [880, 460],
  [620, 330], // Coral Sweep entry
  [380, 480],
  [260, 800], // Harbour Bend
  [300, 1050],
];

const SUBDIVISIONS = 44; // per control segment -> 616 samples

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (p2[0] - p0[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (3 * p1[0] - p0[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (p2[1] - p0[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (3 * p1[1] - p0[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Named corners, by fraction of lap distance. Used for the minimap legend.
export const CORNERS = [
  { name: 'Lighthouse Hairpin', at: 0.27 },
  { name: 'Palm Chicane', at: 0.46 },
  { name: 'Coral Sweep', at: 0.63 },
  { name: 'Harbour Bend', at: 0.8 },
  { name: 'Bay Straight', at: 0.95 },
];

// Nitro pads: two glowing chevron strips on the straights, by lap fraction.
export const NITRO_PADS = [
  { at: 0.06, width: 0.035, label: 'Bay Straight pad' },
  { at: 0.56, width: 0.035, label: 'Coral Sweep pad' },
];

export function buildTrack() {
  const n = CONTROL.length;
  const points = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = CONTROL[(i - 1 + n) % n];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n];
    const p3 = CONTROL[(i + 2) % n];
    for (let s = 0; s < SUBDIVISIONS; s += 1) {
      points.push(catmullRom(p0, p1, p2, p3, s / SUBDIVISIONS));
    }
  }
  // Cumulative distance, tangent angle and curvature per sample.
  const count = points.length;
  const dist = new Float64Array(count + 1);
  const angle = new Float64Array(count);
  const curve = new Float64Array(count);
  for (let i = 0; i < count; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % count];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    dist[i + 1] = dist[i] + Math.hypot(dx, dy);
    angle[i] = Math.atan2(dy, dx);
  }
  const length = dist[count];
  for (let i = 0; i < count; i += 1) {
    let d = angle[(i + 1) % count] - angle[i];
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    curve[i] = d / Math.max(1, dist[i + 1] - dist[i]);
  }
  const bounds = { minX: 1e9, minY: 1e9, maxX: -1e9, maxY: -1e9 };
  for (const [x, y] of points) {
    bounds.minX = Math.min(bounds.minX, x);
    bounds.minY = Math.min(bounds.minY, y);
    bounds.maxX = Math.max(bounds.maxX, x);
    bounds.maxY = Math.max(bounds.maxY, y);
  }
  return { points, count, dist, angle, curve, length, bounds, halfWidth: PHYSICS.trackHalfWidth };
}

function wrapIndex(track, i) {
  return ((i % track.count) + track.count) % track.count;
}

/** Point + tangent at lap distance `d` (wraps). */
export function trackAt(track, d) {
  const total = track.length;
  let dd = ((d % total) + total) % total;
  let lo = 0;
  let hi = track.count;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (track.dist[mid + 1] < dd) lo = mid + 1;
    else hi = mid;
  }
  const i = Math.min(track.count - 1, lo);
  const span = Math.max(1, track.dist[i + 1] - track.dist[i]);
  const t = (dd - track.dist[i]) / span;
  const a = track.points[i];
  const b = track.points[(i + 1) % track.count];
  return {
    x: a[0] + (b[0] - a[0]) * t,
    y: a[1] + (b[1] - a[1]) * t,
    angle: track.angle[i],
    curve: track.curve[i],
    index: i,
  };
}

/**
 * Windowed locate: the nearest sample to (x, y) within +/-40 samples of the
 * hint index. The window is what stops course-cutting: a car can never jump
 * to a far part of the track, so lap counting stays honest.
 */
export function trackLocate(track, x, y, hint) {
  const WINDOW = 40;
  let best = hint;
  let bestD2 = Infinity;
  let bestLateral = 0;
  for (let k = -WINDOW; k <= WINDOW; k += 1) {
    const i = wrapIndex(track, hint + k);
    const p = track.points[i];
    const dx = x - p[0];
    const dy = y - p[1];
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = i;
      // Lateral offset from the centreline (signed, left positive).
      const a = track.angle[i];
      bestLateral = -Math.sin(a) * dx + Math.cos(a) * dy;
    }
  }
  return { index: best, dist: track.dist[best], lateral: bestLateral, off: Math.abs(bestLateral) > track.halfWidth };
}

/** True when lap distance `d` sits on a nitro pad. */
export function onNitroPad(track, d) {
  const f = (((d % track.length) + track.length) % track.length) / track.length;
  for (const pad of NITRO_PADS) {
    if (Math.abs(f - pad.at) < pad.width / 2) return pad;
  }
  return null;
}
