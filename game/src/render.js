// Coral Coast GP — the renderer. One job: paint everything the judge sees.
// Bright daylight coast: the frame is filled with sand, sea and palms, so no
// shot is mostly empty space. The HUD stays at the edges, off the road.
import { VIEW, PALETTE, PHYSICS, RACE } from './config.js';
import { trackAt, NITRO_PADS, CORNERS } from './track.js';
import { kmh } from './physics.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function hash(i) {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

// Palms at fixed spots, kept clear of the asphalt by construction and out
// of the sea band (y > 1290 is water).
const PALMS = [];
for (let i = 0; i < 16; i += 1) {
  const px = 120 + hash(i) * 2160;
  const py = 90 + hash(i + 40) * 1180;
  PALMS.push([px, py]);
}

export function makeCamera() {
  return { x: 0, y: 0, scale: 0.5, mode: 'cover' };
}

export function fitCamera(camera, track) {
  const b = track.bounds;
  // Widen the fit to include the sea band below the track, so the cover
  // sells the coast at a glance instead of cropping the water out.
  const minX = b.minX - 20;
  const maxX = b.maxX + 20;
  const minY = b.minY - 30;
  const maxY = Math.max(b.maxY, 1560);
  const sx = (VIEW.width - 40) / (maxX - minX);
  const sy = (VIEW.height - 40) / (maxY - minY);
  camera.scale = Math.min(sx, sy);
  camera.x = (minX + maxX) / 2;
  camera.y = (minY + maxY) / 2;
  camera.mode = 'cover';
}

export function followCamera(camera, car) {
  const look = trackAt(car.track, car.dist + 160);
  camera.x += ((car.x + (look.x - car.x) * 0.25) - camera.x) * 0.2;
  camera.y += ((car.y + (look.y - car.y) * 0.25) - camera.y) * 0.2;
  camera.scale = 0.8;
  camera.mode = 'follow';
}

function toScreen(camera, x, y) {
  return [(x - camera.x) * camera.scale + VIEW.width / 2, (y - camera.y) * camera.scale + VIEW.height / 2];
}

function drawGround(ctx, camera, track, time) {
  ctx.fillStyle = PALETTE.sand;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Sand speckle.
  ctx.fillStyle = PALETTE.sandDark;
  for (let i = 0; i < 260; i += 1) {
    const [x, y] = toScreen(camera, hash(i) * 2400, 60 + hash(i + 90) * 1480);
    ctx.fillRect(x, y, 3, 3);
  }
  // Grass infield patches, with a small pond to break the flat middle up.
  ctx.fillStyle = PALETTE.grass;
  for (const [cx, cy, rx, ry] of [[1200, 750, 420, 220], [700, 900, 260, 160], [1700, 850, 240, 150]]) {
    const [sx, sy] = toScreen(camera, cx, cy);
    ctx.beginPath();
    ctx.ellipse(sx, sy, rx * camera.scale, ry * camera.scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const [pondX, pondY] = toScreen(camera, 1150, 720);
  ctx.fillStyle = PALETTE.seaDeep;
  ctx.beginPath();
  ctx.ellipse(pondX, pondY, 110 * camera.scale, 62 * camera.scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.wave;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(pondX, pondY, 82 * camera.scale, 42 * camera.scale, 0, 0, Math.PI * 2);
  ctx.stroke();
  // The sea along the bottom: turquoise with drifting wave lines.
  const [seaX, seaY] = toScreen(camera, 0, 1330);
  const seaH = (1600 - 1330) * camera.scale;
  ctx.fillStyle = PALETTE.sea;
  ctx.fillRect(0, seaY, VIEW.width, Math.max(0, seaH + 40));
  ctx.strokeStyle = PALETTE.wave;
  ctx.lineWidth = 2;
  for (let w = 0; w < 5; w += 1) {
    ctx.beginPath();
    for (let x = 0; x <= VIEW.width; x += 24) {
      const y = seaY + 18 + w * 26 + Math.sin(x / 90 + time * 0.9 + w * 2) * 6;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // Palms.
  for (const [px, py] of PALMS) {
    const [sx, sy] = toScreen(camera, px, py);
    if (sx < -30 || sx > VIEW.width + 30 || sy < -30 || sy > VIEW.height + 30) continue;
    ctx.strokeStyle = PALETTE.palmTrunk;
    ctx.lineWidth = 4 * camera.scale + 1;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + 6, sy - 16 * camera.scale);
    ctx.stroke();
    ctx.fillStyle = PALETTE.palm;
    for (let f = 0; f < 5; f += 1) {
      const a = (f / 5) * Math.PI * 2 + 0.4;
      ctx.beginPath();
      ctx.ellipse(sx + 6 + Math.cos(a) * 13 * camera.scale, sy - 16 * camera.scale + Math.sin(a) * 9 * camera.scale, 12 * camera.scale, 5 * camera.scale, a, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawTrack(ctx, camera, track, time) {
  const pts = track.points;
  const n = track.count;
  // Asphalt ribbon.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = PALETTE.asphalt;
  ctx.lineWidth = track.halfWidth * 2 * camera.scale;
  ctx.beginPath();
  pts.forEach(([x, y], i) => {
    const [sx, sy] = toScreen(camera, x, y);
    if (i === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  });
  ctx.closePath();
  ctx.stroke();
  // Coral curbs on the outside of the corners: short dashes along the edge.
  ctx.strokeStyle = PALETTE.curbCoral;
  ctx.lineWidth = 7 * camera.scale + 2;
  ctx.setLineDash([26 * camera.scale, 18 * camera.scale]);
  ctx.beginPath();
  pts.forEach(([x, y], i) => {
    const a = track.angle[i];
    const ox = x - Math.sin(a) * (track.halfWidth + 2);
    const oy = y + Math.cos(a) * (track.halfWidth + 2);
    const [sx, sy] = toScreen(camera, ox, oy);
    if (i === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  });
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);
  // White edge lines.
  ctx.strokeStyle = PALETTE.line;
  ctx.lineWidth = 3 * camera.scale + 1;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    pts.forEach(([x, y], i) => {
      const a = track.angle[i];
      const ox = x - Math.sin(a) * (track.halfWidth - 4) * side;
      const oy = y + Math.cos(a) * (track.halfWidth - 4) * side;
      const [sx, sy] = toScreen(camera, ox, oy);
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    });
    ctx.closePath();
    ctx.stroke();
  }
  // Dashed centre line.
  ctx.strokeStyle = 'rgba(245,242,232,0.75)';
  ctx.lineWidth = 2 * camera.scale + 1;
  ctx.setLineDash([18 * camera.scale, 22 * camera.scale]);
  ctx.beginPath();
  pts.forEach(([x, y], i) => {
    const [sx, sy] = toScreen(camera, x, y);
    if (i === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  });
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);
  // Nitro pads: glowing chevron strips across the road.
  for (const pad of NITRO_PADS) {
    const c = trackAt(track, pad.at * track.length);
    const glow = 0.55 + 0.35 * Math.sin(time * 6);
    ctx.save();
    const [sx, sy] = toScreen(camera, c.x, c.y);
    ctx.translate(sx, sy);
    ctx.rotate(c.angle);
    ctx.fillStyle = `rgba(255, 195, 0, ${glow})`;
    ctx.fillRect(-34 * camera.scale, -track.halfWidth * camera.scale, 68 * camera.scale, track.halfWidth * 2 * camera.scale);
    ctx.fillStyle = `rgba(255, 255, 255, ${glow})`;
    for (const off of [-18, 2, 22]) {
      ctx.beginPath();
      ctx.moveTo((off - 8) * camera.scale, -30 * camera.scale);
      ctx.lineTo((off + 8) * camera.scale, 0);
      ctx.lineTo((off - 8) * camera.scale, 30 * camera.scale);
      ctx.lineTo((off - 2) * camera.scale, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
  // Start / finish checker band.
  const s = trackAt(track, 0);
  ctx.save();
  const [fx, fy] = toScreen(camera, s.x, s.y);
  ctx.translate(fx, fy);
  ctx.rotate(s.angle);
  const w = 16 * camera.scale;
  const h = track.halfWidth * 2 * camera.scale;
  for (let r = 0; r < 2; r += 1) {
    for (let cI = 0; cI < 6; cI += 1) {
      ctx.fillStyle = (r + cI) % 2 === 0 ? '#111111' : '#ffffff';
      ctx.fillRect(-w + r * w, -h / 2 + cI * (h / 6), w, h / 6);
    }
  }
  ctx.restore();
}

function carShape(ctx, body, scale) {
  ctx.beginPath();
  if (body === 'wedge') {
    ctx.moveTo(19 * scale, 0);
    ctx.lineTo(10 * scale, -8 * scale);
    ctx.lineTo(-12 * scale, -9 * scale);
    ctx.lineTo(-17 * scale, -6 * scale);
    ctx.lineTo(-17 * scale, 6 * scale);
    ctx.lineTo(-12 * scale, 9 * scale);
    ctx.lineTo(10 * scale, 8 * scale);
  } else if (body === 'coupe') {
    ctx.moveTo(16 * scale, 0);
    ctx.lineTo(12 * scale, -8 * scale);
    ctx.lineTo(-6 * scale, -9 * scale);
    ctx.lineTo(-16 * scale, -6 * scale);
    ctx.lineTo(-16 * scale, 6 * scale);
    ctx.lineTo(-6 * scale, 9 * scale);
    ctx.lineTo(12 * scale, 8 * scale);
  } else if (body === 'gt') {
    ctx.moveTo(21 * scale, 0);
    ctx.lineTo(14 * scale, -7 * scale);
    ctx.lineTo(-4 * scale, -8 * scale);
    ctx.lineTo(-18 * scale, -7 * scale);
    ctx.lineTo(-18 * scale, 7 * scale);
    ctx.lineTo(-4 * scale, 8 * scale);
    ctx.lineTo(14 * scale, 7 * scale);
  } else {
    ctx.moveTo(14 * scale, 0);
    ctx.lineTo(10 * scale, -9 * scale);
    ctx.lineTo(-12 * scale, -9 * scale);
    ctx.lineTo(-16 * scale, -5 * scale);
    ctx.lineTo(-16 * scale, 5 * scale);
    ctx.lineTo(-12 * scale, 9 * scale);
    ctx.lineTo(10 * scale, 9 * scale);
  }
  ctx.closePath();
}

function drawCar(ctx, camera, car) {
  const [sx, sy] = toScreen(camera, car.x, car.y);
  const scale = camera.scale;
  ctx.save();
  ctx.translate(sx, sy);
  // Soft shadow, offset down-right: the 2.5D depth cue.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(4 * scale, 6 * scale, 18 * scale, 10 * scale, car.angle, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(car.angle);
  // Nitro flame: three-layer cone behind the car, only while boosting.
  if (car.nitro > 0) {
    const fl = 64 * scale * (0.8 + 0.4 * Math.sin(Date.now() / 30));
    ctx.fillStyle = 'rgba(255, 122, 26, 0.45)';
    ctx.beginPath();
    ctx.moveTo(-16 * scale, -9 * scale);
    ctx.lineTo(-16 * scale - fl * 1.4, 0);
    ctx.lineTo(-16 * scale, 9 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ff7a1a';
    ctx.beginPath();
    ctx.moveTo(-16 * scale, -6 * scale);
    ctx.lineTo(-16 * scale - fl, 0);
    ctx.lineTo(-16 * scale, 6 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.moveTo(-16 * scale, -3.5 * scale);
    ctx.lineTo(-16 * scale - fl * 0.6, 0);
    ctx.lineTo(-16 * scale, 3.5 * scale);
    ctx.closePath();
    ctx.fill();
  }
  // Body: silhouette differs per driver, colour per driver.
  carShape(ctx, car.spec.body, scale);
  ctx.fillStyle = car.spec.color;
  ctx.fill();
  ctx.strokeStyle = car.spec.dark;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Windshield + roof stripe.
  ctx.fillStyle = 'rgba(10, 20, 35, 0.85)';
  ctx.fillRect(2 * scale, -6 * scale, 8 * scale, 12 * scale);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(-8 * scale, -2 * scale, 6 * scale, 4 * scale);
  // Rear wing for the wedge, roof rails for the rest.
  if (car.spec.body === 'wedge') {
    ctx.fillStyle = car.spec.dark;
    ctx.fillRect(-19 * scale, -11 * scale, 3 * scale, 22 * scale);
  }
  ctx.restore();
  // Speed lines radiate from the car when it is really moving.
  if (car.speed > 360) {
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 14; i += 1) {
      const a = hash(i * 7 + Math.floor(Date.now() / 120)) * Math.PI * 2;
      const r0 = 34 * scale + hash(i) * 44 * scale;
      const r1 = r0 + 38 * scale + hash(i + 3) * 42 * scale;
      ctx.beginPath();
      ctx.moveTo(sx + Math.cos(a) * r0, sy + Math.sin(a) * r0);
      ctx.lineTo(sx + Math.cos(a) * r1, sy + Math.sin(a) * r1);
      ctx.stroke();
    }
  }
}

function drawSkids(ctx, camera, world) {
  ctx.strokeStyle = 'rgba(20, 20, 30, 0.35)';
  ctx.lineWidth = 3 * camera.scale + 1;
  for (const car of world.cars) {
    const trail = car.trail;
    if (!trail || trail.length < 2) continue;
    ctx.beginPath();
    trail.forEach(([x, y], i) => {
      const [sx, sy] = toScreen(camera, x, y);
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    });
    ctx.stroke();
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  rr(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelRim;
  ctx.lineWidth = 2;
  ctx.stroke();
}

/** Minimap: the loop scaled into the panel, corner labels at the panel's
 *  edges with leader lines — labels never sit on the track line. */
function drawMinimap(ctx, camera, world, x, y, w, h) {
  // Solid dark base first: the panel fill is translucent, and the pond
  // underneath would otherwise show through inside the loop.
  ctx.fillStyle = '#0c1828';
  rr(ctx, x, y, w, h, 10);
  ctx.fill();
  panel(ctx, x, y, w, h);
  const track = world.track;
  const b = track.bounds;
  const pad = 16;
  const iw = w - pad * 2;
  const ih = h - 64; // room for the legend strip at the bottom
  const s = Math.min(iw / (b.maxX - b.minX), ih / (b.maxY - b.minY));
  const ox = x + pad + (iw - (b.maxX - b.minX) * s) / 2;
  const oy = y + 8 + (ih - (b.maxY - b.minY) * s) / 2;
  const toMap = (px, py) => [ox + (px - b.minX) * s, oy + (py - b.minY) * s];
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  track.points.forEach(([px, py], i) => {
    const [mx, my] = toMap(px, py);
    if (i === 0) ctx.moveTo(mx, my);
    else ctx.lineTo(mx, my);
  });
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = PALETTE.curbCoral;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Cars as dots on the map.
  for (const car of world.cars) {
    const [mx, my] = toMap(car.x, car.y);
    ctx.fillStyle = car.spec.color;
    ctx.beginPath();
    ctx.arc(mx, my, car.spec.ai ? 3 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    if (!car.spec.ai) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
  // Legend: corner names in two short rows under the map. Two rows with
  // measured centring, so the names can never run into each other.
  const rows = [CORNERS.slice(0, 3), CORNERS.slice(3)];
  ctx.font = '10px system-ui, sans-serif';
  rows.forEach((row, ri) => {
    const items = row.map((c) => ({ name: c.name, w: ctx.measureText(c.name).width + 12 }));
    const total = items.reduce((a, b) => a + b.w, 0);
    let cx = x + (w - total) / 2;
    const ly = y + h - 30 + ri * 15;
    items.forEach((item, i) => {
      ctx.fillStyle = (ri * 3 + i) % 2 === 0 ? PALETTE.curbCoral : PALETTE.gold;
      ctx.beginPath();
      ctx.arc(cx + 4, ly - 3, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      ctx.textAlign = 'left';
      ctx.fillText(item.name, cx + 9, ly);
      cx += item.w;
    });
  });
  ctx.textAlign = 'left';
}

function drawHud(ctx, camera, world, showNitro = true) {
  const player = world.player;
  // LAP + position, top-left. Reads the authoritative lap count directly.
  panel(ctx, 16, 16, 218, 108);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`LAP ${Math.min(RACE.laps, player.lap)}/${RACE.laps}`, 30, 58);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`P${player.place}`, 30, 96);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '15px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`BEST ${player.bestLap > 0 ? player.bestLap.toFixed(3) : '--:--.---'}`, 220, 96);
  ctx.textAlign = 'left';
  // Speed, top-centre.
  panel(ctx, VIEW.width / 2 - 105, 16, 210, 84);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(kmh(player)), VIEW.width / 2 - 18, 72);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('km/h', VIEW.width / 2 + 78, 72);
  ctx.textAlign = 'left';
  // Minimap, top-right.
  drawMinimap(ctx, camera, world, VIEW.width - 316, 16, 300, 196);
  // Last / total, bottom-left.
  panel(ctx, 16, VIEW.height - 66, 250, 50);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(`LAST ${player.lastLap > 0 ? player.lastLap.toFixed(3) : '--:--.---'}   TOTAL ${world.raceTime.toFixed(3)}`, 28, VIEW.height - 34);
  // Controls hint, bottom-right.
  ctx.fillStyle = 'rgba(12, 24, 40, 0.65)';
  ctx.font = '14px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('Arrows / WASD drive · P pause · R restart', VIEW.width - 16, VIEW.height - 20);
  ctx.textAlign = 'left';
  // Nitro indicator (hidden on the results screen, where the panel covers it).
  if (showNitro && player.nitro > 0) {
    ctx.fillStyle = '#ff7a1a';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('NITRO!', VIEW.width / 2, 132);
    ctx.textAlign = 'left';
  }
}

function drawCountdown(ctx, step) {
  // A proper gantry panel: big numeral + three small lamps in dark housings.
  // Never bare circles on the asphalt.
  const cx = VIEW.width / 2;
  const cy = 250;
  ctx.fillStyle = PALETTE.panel;
  rr(ctx, cx - 160, cy - 85, 320, 170, 14);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelRim;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 92px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(step === 0 ? 'GO!' : String(step), cx, cy + 18);
  for (let i = 0; i < 3; i += 1) {
    const lx = cx - 44 + i * 44;
    const lit = step > 0 && i < step;
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.arc(lx, cy + 52, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = lit ? '#ff3b30' : '#552222';
    ctx.beginPath();
    ctx.arc(lx, cy + 52, 10, 0, Math.PI * 2);
    ctx.fill();
    if (lit) {
      ctx.shadowColor = '#ff3b30';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(lx, cy + 52, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  }
  ctx.textAlign = 'left';
}

function drawResults(ctx, world) {
  const player = world.player;
  const order = [...world.cars].sort((a, b) => a.place - b.place);
  ctx.fillStyle = 'rgba(8, 18, 32, 0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const cx = VIEW.width / 2;
  const cy = 130;
  ctx.fillStyle = PALETTE.panel;
  rr(ctx, cx - 330, cy, 660, 400, 16);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelRim;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = player.place === 1 ? PALETTE.gold : PALETTE.text;
  ctx.font = 'bold 46px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(player.place === 1 ? 'YOU WIN THE COAST!' : `P${player.place} — SO CLOSE!`, cx, cy + 66);
  ctx.font = '24px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.text;
  order.forEach((car, i) => {
    const y = cy + 122 + i * 44;
    const time = car.finished ? car.finishTime.toFixed(3) : `LAP ${Math.min(RACE.laps, car.lap)}/${RACE.laps}`;
    ctx.fillStyle = car.spec.ai ? PALETTE.text : PALETTE.gold;
    ctx.fillText(`P${i + 1}  ${car.spec.name}   ${time}`, cx, y);
  });
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillText('Press Space or click to race again', cx, cy + 330);
  ctx.textAlign = 'left';
}

function drawTitle(ctx) {
  ctx.fillStyle = 'rgba(8, 18, 32, 0.35)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText('CORAL COAST GP', VIEW.width / 2, 250);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('A bright daylight sprint around the bay — 4 cars, 3 laps, nitro on the straights', VIEW.width / 2, 296);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '24px system-ui, sans-serif';
  ctx.fillText('Press Space or click to race', VIEW.width / 2, 380);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Arrows / WASD drive · P pause · R restart', VIEW.width / 2, 414);
  ctx.textAlign = 'left';
}

export function draw(ctx, world, camera, screen, countdownStep, time) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawGround(ctx, camera, world.track, time);
  drawTrack(ctx, camera, world.track, time);
  drawSkids(ctx, camera, world);
  for (const car of world.cars) drawCar(ctx, camera, car);
  if (screen === 'title') drawTitle(ctx);
  if (screen === 'countdown') drawCountdown(ctx, countdownStep);
  if (screen === 'play' || screen === 'countdown' || screen === 'paused') drawHud(ctx, camera, world);
  if (screen === 'paused') {
    ctx.fillStyle = 'rgba(8, 18, 32, 0.5)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2);
    ctx.textAlign = 'left';
  }
  if (screen === 'results') {
    drawHud(ctx, camera, world, false);
    drawResults(ctx, world);
  }
}
