// EMBER KART GP — scenery.js (v2)
// Trackside dressing for the Ember Circuit: trees, bushes, flower
// patches, grass tufts, pennant flags, tyre stacks at the hard corners
// and a grandstand with a crowd beside the start/finish straight.
//
// Everything is placed once from a fixed seed (mulberry32), so the world
// looks identical on every load and in every staged screenshot. A piece
// is only kept when it sits well clear of the road (main loop AND the
// shortcut chord) — checked with nearestTrackPoint — so scenery can never
// cover the racing line or sit where a kart can drive. Pure drawing data;
// no gameplay logic lives here.

import { mulberry32 } from './random.js';
import { nearestTrackPoint, pointAtS } from './track.js';

const CLEARANCE = 55; // px beyond the road edge a scenery piece must keep

function offTrack(track, x, y, extra) {
  const n = nearestTrackPoint(track, x, y);
  return n.dist > n.halfWidth + CLEARANCE + (extra || 0);
}

export function buildScenery(track) {
  const rng = mulberry32(20261223);
  const trees = [];
  const bushes = [];
  const flowers = [];
  const tufts = [];
  const FLOWER_COLORS = ['#ff7ab8', '#ffd83d', '#ffffff', '#ff8c2e', '#c9a7ff'];

  // Scatter candidates across the world; keep the off-track ones.
  for (let i = 0; i < 560 && (trees.length < 110 || bushes.length < 60 || flowers.length < 90 || tufts.length < 130); i += 1) {
    const x = 60 + rng() * 1880;
    const y = 60 + rng() * 1480;
    if (!offTrack(track, x, y, 0)) continue;
    const r = rng();
    if (r < 0.30 && trees.length < 110) trees.push({ x, y, s: 0.8 + rng() * 0.7 });
    else if (r < 0.50 && bushes.length < 60) bushes.push({ x, y, s: 0.7 + rng() * 0.5 });
    else if (r < 0.75 && flowers.length < 90) flowers.push({ x, y, c: FLOWER_COLORS[Math.floor(rng() * FLOWER_COLORS.length)] });
    else if (tufts.length < 130) tufts.push({ x, y });
  }

  // Pennant flags along both edges of the road, alternating sides.
  const flags = [];
  const FLAG_COLORS = ['#ff8c2e', '#ffffff', '#2e9be8', '#ffd83d'];
  for (let s = 170, i = 0; s < track.length; s += 340, i += 1) {
    const p = pointAtS(track, s);
    const side = i % 2 === 0 ? 1 : -1;
    const lat = side * (track.halfWidth + 24);
    flags.push({
      x: p.x + -Math.sin(p.angle) * lat,
      y: p.y + Math.cos(p.angle) * lat,
      c: FLAG_COLORS[i % FLAG_COLORS.length],
    });
  }

  // Tyre stacks guard the outside of the hard corners.
  const tires = [];
  track.points.forEach((pt, i) => {
    if (track.corners[i] < 0.45) return;
    const prev = track.points[(i - 1 + track.points.length) % track.points.length];
    const next = track.points[(i + 1) % track.points.length];
    const a1 = Math.atan2(pt[1] - prev[1], pt[0] - prev[0]);
    const a2 = Math.atan2(next[1] - pt[1], next[0] - pt[0]);
    const a = (a1 + a2) / 2;
    // Outside of the corner = away from the turn's inside.
    const turn = a2 - a1;
    const out = turn > 0 ? -1 : 1;
    const ox = -Math.sin(a) * out;
    const oy = Math.cos(a) * out;
    for (let k = -1; k <= 1; k += 1) {
      const x = pt[0] + ox * (track.halfWidth + 34) + Math.cos(a) * k * 30;
      const y = pt[1] + oy * (track.halfWidth + 34) + Math.sin(a) * k * 30;
      if (offTrack(track, x, y, -20)) tires.push({ x, y });
    }
  });

  // Grandstand with a crowd on the infield side of the start straight.
  // Lateral + is left of the driving direction, which is the infield here.
  const sp = pointAtS(track, -30);
  const grandstand = {
    x: sp.x + -Math.sin(sp.angle) * 195,
    y: sp.y + Math.cos(sp.angle) * 195,
    angle: sp.angle,
  };

  return { trees, bushes, flowers, tufts, flags, tires, grandstand };
}

function drawTree(ctx, t) {
  const r = 17 * t.s;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(t.x + 6, t.y + 8, r, r * 0.7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6b4a2a';
  ctx.fillRect(t.x - 2.5, t.y + r * 0.4, 5, r * 0.6);
  ctx.fillStyle = '#2c7a3f';
  ctx.beginPath();
  ctx.arc(t.x - r * 0.3, t.y, r * 0.72, 0, Math.PI * 2);
  ctx.arc(t.x + r * 0.35, t.y + r * 0.1, r * 0.66, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3f9e57';
  ctx.beginPath();
  ctx.arc(t.x, t.y - r * 0.25, r * 0.62, 0, Math.PI * 2);
  ctx.fill();
}

function drawGrandstand(ctx, g, time) {
  ctx.save();
  ctx.translate(g.x, g.y);
  ctx.rotate(g.angle);
  // The stand's long axis runs along the track; its front (-y, local)
  // faces the road.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 10, 150, 58, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2b3242';
  ctx.fillRect(-145, -48, 290, 96);
  ctx.fillStyle = '#ff8c2e';
  ctx.fillRect(-145, 38, 290, 10);
  // Roof stripe.
  ctx.fillStyle = '#e8392e';
  ctx.fillRect(-145, -48, 290, 8);
  // Crowd: three rows of coloured dots, gently waving.
  const CROWD = ['#ffd83d', '#ffffff', '#2e9be8', '#ff7ab8', '#3fbf5a', '#f2c230'];
  for (let row = 0; row < 3; row += 1) {
    const y = -28 + row * 22;
    for (let i = 0; i < 22; i += 1) {
      const x = -132 + i * 12.5;
      const wave = Math.sin(time * 2.2 + i * 0.9 + row * 1.7) * 2;
      ctx.fillStyle = CROWD[(i + row * 3) % CROWD.length];
      ctx.beginPath();
      ctx.arc(x, y + wave, 4.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Flag poles at both ends.
  ctx.strokeStyle = '#e8eef7';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-145, -48);
  ctx.lineTo(-145, -78);
  ctx.moveTo(145, -48);
  ctx.lineTo(145, -78);
  ctx.stroke();
  ctx.fillStyle = '#ffd83d';
  ctx.beginPath();
  ctx.moveTo(-145, -78);
  ctx.lineTo(-127, -72);
  ctx.lineTo(-145, -66);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e8392e';
  ctx.beginPath();
  ctx.moveTo(145, -78);
  ctx.lineTo(127, -72);
  ctx.lineTo(145, -66);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawScenery(ctx, scenery, time) {
  // Grass tufts and flowers first (flat on the grass).
  ctx.strokeStyle = 'rgba(0,60,0,0.35)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (const t of scenery.tufts) {
    ctx.beginPath();
    ctx.moveTo(t.x - 4, t.y);
    ctx.lineTo(t.x - 6, t.y - 7);
    ctx.moveTo(t.x, t.y);
    ctx.lineTo(t.x, t.y - 8);
    ctx.moveTo(t.x + 4, t.y);
    ctx.lineTo(t.x + 6, t.y - 7);
    ctx.stroke();
  }
  for (const f of scenery.flowers) {
    ctx.fillStyle = f.c;
    ctx.beginPath();
    ctx.arc(f.x, f.y, 3, 0, Math.PI * 2);
    ctx.arc(f.x + 7, f.y + 3, 2.4, 0, Math.PI * 2);
    ctx.arc(f.x - 6, f.y + 4, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Bushes.
  for (const b of scenery.bushes) {
    const r = 13 * b.s;
    ctx.fillStyle = '#2f7a40';
    ctx.beginPath();
    ctx.arc(b.x - r * 0.3, b.y, r * 0.7, 0, Math.PI * 2);
    ctx.arc(b.x + r * 0.35, b.y + r * 0.1, r * 0.62, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#43a35c';
    ctx.beginPath();
    ctx.arc(b.x, b.y - r * 0.2, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  // Pennant flags.
  for (const f of scenery.flags) {
    ctx.strokeStyle = '#dfe6ef';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(f.x, f.y);
    ctx.lineTo(f.x, f.y - 30);
    ctx.stroke();
    ctx.fillStyle = f.c;
    ctx.beginPath();
    ctx.moveTo(f.x, f.y - 30);
    ctx.lineTo(f.x + 17, f.y - 24);
    ctx.lineTo(f.x, f.y - 18);
    ctx.closePath();
    ctx.fill();
  }
  // Tyre stacks.
  for (const t of scenery.tires) {
    ctx.fillStyle = '#1c1e22';
    ctx.beginPath();
    ctx.arc(t.x, t.y, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f4f1e6';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#3c4048';
    ctx.beginPath();
    ctx.arc(t.x, t.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Trees and the grandstand last so they sit over the grass.
  for (const t of scenery.trees) drawTree(ctx, t);
  drawGrandstand(ctx, scenery.grandstand, time);
}
