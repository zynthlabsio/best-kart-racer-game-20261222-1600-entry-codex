// EMBER KART GP — render.js
// Everything drawn in world space: grass, the track with kerbs and tyre
// marks, the dirt shortcut, the start gantry, item boxes, shells, bananas
// and the eight karts. Canvas 2D only, no images — every pixel is drawn.

import { VIEW, WORLD, TRACK_STYLE } from './config.js';

// Precompute the two wheel-line polylines that read as tyre marks.
function offsetPolyline(points, offset, closed) {
  const out = [];
  const n = points.length;
  for (let i = 0; i < n; i += 1) {
    const prev = points[(i - 1 + n) % n];
    const cur = points[i];
    const next = points[(i + 1) % n];
    const a1 = Math.atan2(cur[1] - prev[1], cur[0] - prev[0]);
    const a2 = Math.atan2(next[1] - cur[1], next[0] - cur[0]);
    const a = (a1 + a2) / 2;
    out.push([cur[0] + -Math.sin(a) * offset, cur[1] + Math.cos(a) * offset]);
  }
  return out;
}

function strokePolyline(ctx, points, closed) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i][0], points[i][1]);
  if (closed) ctx.closePath();
  ctx.stroke();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawWorld(ctx, race, time) {
  const track = race.track;
  const cam = race.camera;
  ctx.save();
  ctx.translate(-cam.x, -cam.y);

  // Grass: two-tone checker mown into the infield and outfield.
  ctx.fillStyle = TRACK_STYLE.grassA;
  ctx.fillRect(cam.x - 40, cam.y - 40, VIEW.width + 80, VIEW.height + 80);
  ctx.fillStyle = TRACK_STYLE.grassB;
  const cell = 160;
  const x0 = Math.max(0, Math.floor(cam.x / cell) * cell);
  const y0 = Math.max(0, Math.floor(cam.y / cell) * cell);
  for (let y = y0; y < cam.y + VIEW.height + cell; y += cell) {
    for (let x = x0; x < cam.x + VIEW.width + cell; x += cell) {
      if (((x / cell) | 0) + ((y / cell) | 0) % 2 === 0) continue;
      if ((((x / cell) | 0) + ((y / cell) | 0)) % 2 === 0) ctx.fillRect(x, y, cell, cell);
    }
  }
  // Speckle so the grass is not flat.
  ctx.fillStyle = 'rgba(0,0,0,0.05)';
  for (let i = 0; i < 90; i += 1) {
    const sx = cam.x + ((i * 197) % VIEW.width);
    const sy = cam.y + ((i * 311) % VIEW.height);
    ctx.fillRect(sx, sy, 3, 3);
  }

  // Asphalt: one fat stroke along the centreline, then a lighter edge.
  ctx.strokeStyle = TRACK_STYLE.asphalt;
  ctx.lineWidth = track.halfWidth * 2;
  strokePolyline(ctx, track.points, true);
  ctx.strokeStyle = TRACK_STYLE.asphaltEdge;
  ctx.lineWidth = 3;
  // Edge lines: offset polylines on both sides.
  strokePolyline(ctx, offsetPolyline(track.points, track.halfWidth - 4, true), true);
  strokePolyline(ctx, offsetPolyline(track.points, -track.halfWidth + 4, true), true);

  // Dirt shortcut, drawn over the asphalt so the kart reads as on the
  // dirt where the chord meets the road: a brown strip with a dashed
  // centre line and a sign.
  const sc = track.shortcut.points;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = TRACK_STYLE.dirt;
  ctx.lineWidth = TRACK_STYLE.shortcutHalfWidth * 2;
  ctx.beginPath();
  ctx.moveTo(sc[0].x, sc[0].y);
  ctx.lineTo(sc[1].x, sc[1].y);
  ctx.lineTo(sc[2].x, sc[2].y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 4;
  ctx.setLineDash([18, 22]);
  ctx.beginPath();
  ctx.moveTo(sc[0].x, sc[0].y);
  ctx.lineTo(sc[1].x, sc[1].y);
  ctx.lineTo(sc[2].x, sc[2].y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#fff8dc';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.save();
  ctx.translate(sc[1].x, sc[1].y - 8);
  ctx.rotate(Math.atan2(sc[2].y - sc[0].y, sc[2].x - sc[0].x));
  ctx.fillText('SHORTCUT', 0, 0);
  ctx.restore();

  // Kerbs: red/white dashes on both edges where the road bends hard.
  const pts = track.points;
  for (let i = 0; i < pts.length; i += 1) {
    const corner = track.corners[(i + 1) % pts.length];
    if (corner < 0.3) continue;
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const nx = -Math.sin(angle);
    const ny = Math.cos(angle);
    const dashes = Math.floor(segLen / 34);
    for (let d = 0; d < dashes; d += 1) {
      const t0 = (d / dashes) * segLen;
      const t1 = ((d + 0.5) / dashes) * segLen;
      ctx.strokeStyle = d % 2 === 0 ? TRACK_STYLE.kerbRed : TRACK_STYLE.kerbWhite;
      ctx.lineWidth = 10;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(a[0] + Math.cos(angle) * t0 + nx * side * (track.halfWidth - 2), a[1] + Math.sin(angle) * t0 + ny * side * (track.halfWidth - 2));
        ctx.lineTo(a[0] + Math.cos(angle) * t1 + nx * side * (track.halfWidth - 2), a[1] + Math.sin(angle) * t1 + ny * side * (track.halfWidth - 2));
        ctx.stroke();
      }
    }
  }

  // Tyre marks: faint dark wheel lines along the racing line.
  ctx.strokeStyle = 'rgba(0,0,0,0.20)';
  ctx.lineWidth = 7;
  ctx.setLineDash([26, 30]);
  strokePolyline(ctx, offsetPolyline(track.points, 20, true), true);
  strokePolyline(ctx, offsetPolyline(track.points, -20, true), true);
  ctx.setLineDash([]);
  // Centre dashes.
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 4;
  ctx.setLineDash([30, 34]);
  strokePolyline(ctx, track.points, true);
  ctx.setLineDash([]);

  drawStartGantry(ctx, track);

  // Item boxes: floating, pulsing, unmistakable.
  for (const box of race.boxes) {
    if (!box.active) continue;
    const bob = Math.sin(time * 3 + box.s * 0.01) * 4;
    const pulse = 1 + Math.sin(time * 5 + box.s) * 0.06;
    ctx.save();
    ctx.translate(box.x, box.y + bob);
    ctx.scale(pulse, pulse);
    ctx.shadowColor = '#39d5ff';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#1fb6d6';
    roundRect(ctx, -19, -19, 38, 38, 9);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#eafcff';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 1);
    ctx.restore();
  }

  // Bananas on the road.
  for (const banana of race.world.bananas) {
    ctx.save();
    ctx.translate(banana.x, banana.y);
    ctx.fillStyle = '#ffd83d';
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.arc(2, -3, 8, 0.85 * Math.PI, 0.15 * Math.PI, true);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#8f6d10';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  // Shells in flight.
  for (const shell of race.world.shells) {
    ctx.save();
    ctx.translate(shell.x, shell.y);
    ctx.rotate(time * 10);
    ctx.fillStyle = '#3fbf5a';
    ctx.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      const r = i % 2 === 0 ? 13 : 8;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#eaf7ea';
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Karts, back to front by y so nearer karts overlap correctly.
  const sorted = [...race.karts].sort((a, b) => a.y - b.y);
  for (const kart of sorted) drawKart(ctx, kart, time);

  ctx.restore();
}

function drawStartGantry(ctx, track) {
  const s = track.start;
  const hw = track.halfWidth;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  // Checkered band across the road (local x = along the track).
  const cols = 12;
  const cellW = (hw * 2) / cols;
  for (let i = 0; i < cols; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#111111' : '#ffffff';
    ctx.fillRect(-4, -hw + i * cellW, 8, cellW + 1);
  }
  // Gantry posts.
  ctx.fillStyle = '#222831';
  ctx.fillRect(-5, -hw - 12, 10, 10);
  ctx.fillRect(-5, hw + 2, 10, 10);
  // Banner above the line.
  ctx.fillStyle = 'rgba(17,20,27,0.85)';
  roundRect(ctx, -150, -52, 300, 30, 8);
  ctx.fill();
  ctx.fillStyle = '#ff8c2e';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EMBER KART GP', 0, -36);
  ctx.restore();
}

export function drawKart(ctx, kart, time) {
  ctx.save();
  ctx.translate(kart.x, kart.y);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(2, 4, 24, 16, kart.angle, 0, Math.PI * 2);
  ctx.fill();

  const displayAngle = kart.spinTime > 0 ? kart.angle + kart.spinAngle : kart.angle;
  ctx.rotate(displayAngle);

  // Boost flames + speed lines.
  if (kart.boostTime > 0) {
    const flick = 14 + Math.sin(time * 40) * 6;
    ctx.fillStyle = '#ff9d00';
    ctx.beginPath();
    ctx.moveTo(-18, -10);
    ctx.lineTo(-18 - flick - 14, 0);
    ctx.lineTo(-18, 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe14d';
    ctx.beginPath();
    ctx.moveTo(-18, -6);
    ctx.lineTo(-18 - flick, 0);
    ctx.lineTo(-18, 6);
    ctx.closePath();
    ctx.fill();
  }
  // Drift skid trails: dark streaks behind the rear wheels.
  if (kart.drifting && Math.abs(kart.speed) > 60) {
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-18, -11);
    ctx.lineTo(-44, -11 - kart.driftDir * 6);
    ctx.moveTo(-18, 11);
    ctx.lineTo(-44, 11 - kart.driftDir * 6);
    ctx.stroke();
  }
  // Drift smoke puffs, big enough to read at a glance.
  if (kart.drifting && Math.abs(kart.speed) > 60) {
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.arc(-16, 13, 8 + Math.sin(time * 20) * 2, 0, Math.PI * 2);
    ctx.arc(-16, -13, 8 + Math.cos(time * 18) * 2, 0, Math.PI * 2);
    ctx.arc(-22, 0, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Star glow.
  if (kart.starTime > 0) {
    ctx.shadowColor = '#ffd83d';
    ctx.shadowBlur = 22;
  }

  // Wheels.
  ctx.fillStyle = '#141414';
  ctx.fillRect(-14, -15, 10, 7);
  ctx.fillRect(6, -15, 10, 7);
  ctx.fillRect(-14, 8, 10, 7);
  ctx.fillRect(6, 8, 10, 7);
  // Body.
  ctx.fillStyle = kart.color;
  roundRect(ctx, -18, -11, 36, 22, 7);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = kart.dark;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Nose + rear wing.
  ctx.fillStyle = kart.dark;
  ctx.fillRect(14, -11, 5, 22);
  ctx.fillRect(-21, -13, 4, 26);
  // Driver helmet.
  ctx.fillStyle = kart.helmet;
  ctx.beginPath();
  ctx.arc(-2, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = kart.color;
  ctx.fillRect(-2, -7, 8, 3);
  // Player marker: white ring so the eye finds its own kart instantly.
  if (kart.isPlayer) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}
