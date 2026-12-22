// EMBER KART GP — track.js
// The track is a closed centreline polyline plus one shortcut chord that
// joins two points of the loop. Everything about position on the track —
// distance to the centreline, arc-length position, the racing line — is
// computed from these points, so the physics, the AI and the minimap all
// agree about where the road is.
//
// Arc-length `s` runs 0..length around the main loop, 0 at the start/finish
// line. The shortcut's own arc-length runs from sA to sB, so a kart cutting
// across it still moves forward in `s` and the lap counter stays honest.

import { TRACK_STYLE } from './config.js';

// Centreline points, in driving order. Start/finish is at points[0],
// heading toward points[1] (up the left side of the map).
const POINTS = [
  [420, 1290], [360, 900], [380, 560], [520, 330], [820, 240],
  [1180, 260], [1500, 300], [1700, 480], [1720, 820], [1600, 1080],
  [1700, 1300], [1420, 1420], [1080, 1320], [900, 1460], [620, 1420],
];

// The shortcut joins the loop at these arc-length fractions.
const SHORTCUT_A = 0.58;
const SHORTCUT_B = 0.78;

function dist2(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return dx * dx + dy * dy;
}

// Nearest point on segment AB to P, as {x, y, t} with t in [0, 1].
function nearestOnSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return { x: ax + dx * t, y: ay + dy * t, t };
}

function buildCentreline(points) {
  const segments = [];
  let length = 0;
  for (let i = 0; i < points.length; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    segments.push({ ax: a[0], ay: a[1], bx: b[0], by: b[1], len, start: length });
    length += len;
  }
  return { segments, length };
}

// Point on the centreline at arc-length s (wraps around the loop).
function pointAt(centreline, s) {
  const len = centreline.length;
  let wrapped = ((s % len) + len) % len;
  for (const seg of centreline.segments) {
    if (wrapped <= seg.start + seg.len || seg === centreline.segments[centreline.segments.length - 1]) {
      const t = seg.len === 0 ? 0 : Math.max(0, Math.min(1, (wrapped - seg.start) / seg.len));
      return {
        x: seg.ax + (seg.bx - seg.ax) * t,
        y: seg.ay + (seg.by - seg.ay) * t,
        angle: Math.atan2(seg.by - seg.ay, seg.bx - seg.ax),
      };
    }
  }
  const first = centreline.segments[0];
  return { x: first.ax, y: first.ay, angle: 0 };
}

// Turn angle (radians) at each centreline vertex, for kerb placement.
function cornerAngles(points) {
  const out = [];
  for (let i = 0; i < points.length; i += 1) {
    const prev = points[(i - 1 + points.length) % points.length];
    const cur = points[i];
    const next = points[(i + 1) % points.length];
    const a1 = Math.atan2(cur[1] - prev[1], cur[0] - prev[0]);
    const a2 = Math.atan2(next[1] - cur[1], next[0] - cur[0]);
    let d = a2 - a1;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    out.push(Math.abs(d));
  }
  return out;
}

export function buildTrack() {
  const centreline = buildCentreline(POINTS);
  const sA = centreline.length * SHORTCUT_A;
  const sB = centreline.length * SHORTCUT_B;
  const pa = pointAt(centreline, sA);
  const pb = pointAt(centreline, sB);
  // A gentle bend in the middle of the chord, bowed INTO the infield so
  // the dirt path cuts the corner instead of hugging the main road.
  const mid = {
    x: (pa.x + pb.x) / 2 - 140,
    y: (pa.y + pb.y) / 2 - 40,
  };
  const shortcut = {
    points: [pa, mid, pb],
    sA,
    sB,
    segments: [],
  };
  for (let i = 0; i < shortcut.points.length - 1; i += 1) {
    const a = shortcut.points[i];
    const b = shortcut.points[i + 1];
    shortcut.segments.push({ ax: a.x, ay: a.y, bx: b.x, by: b.y, len: Math.hypot(b.x - a.x, b.y - a.y) });
  }
  return {
    points: POINTS,
    centreline,
    length: centreline.length,
    halfWidth: TRACK_STYLE.halfWidth,
    shortcut,
    corners: cornerAngles(POINTS),
    start: { x: POINTS[0][0], y: POINTS[0][1], angle: Math.atan2(POINTS[1][1] - POINTS[0][1], POINTS[1][0] - POINTS[0][0]) },
  };
}

// Nearest point on the whole track (main loop + shortcut) to (x, y).
// Returns {x, y, dist, s, onShortcut, halfWidth, angle}.
export function nearestTrackPoint(track, x, y) {
  let best = null;
  for (const seg of track.centreline.segments) {
    const n = nearestOnSegment(x, y, seg.ax, seg.ay, seg.bx, seg.by);
    const d = Math.hypot(x - n.x, y - n.y);
    if (!best || d < best.dist) {
      best = {
        x: n.x, y: n.y, dist: d,
        s: seg.start + seg.len * n.t,
        onShortcut: false,
        halfWidth: track.halfWidth,
        angle: Math.atan2(seg.by - seg.ay, seg.bx - seg.ax),
      };
    }
  }
  // Shortcut segments: arc-length interpolates from sA to sB.
  let acc = 0;
  const total = track.shortcut.segments.reduce((sum, s) => sum + s.len, 0);
  for (const seg of track.shortcut.segments) {
    const n = nearestOnSegment(x, y, seg.ax, seg.ay, seg.bx, seg.by);
    const d = Math.hypot(x - n.x, y - n.y);
    if (d < best.dist) {
      const frac = total === 0 ? 0 : (acc + seg.len * n.t) / total;
      best = {
        x: n.x, y: n.y, dist: d,
        s: track.shortcut.sA + frac * (track.shortcut.sB - track.shortcut.sA),
        onShortcut: true,
        halfWidth: TRACK_STYLE.shortcutHalfWidth,
        angle: Math.atan2(seg.by - seg.ay, seg.bx - seg.ax),
      };
    }
    acc += seg.len;
  }
  return best;
}

export function pointAtS(track, s) {
  return pointAt(track.centreline, s);
}

// Signed distance from the centreline: positive = left of driving direction.
export function lateralOffset(track, x, y) {
  const n = nearestTrackPoint(track, x, y);
  const dx = x - n.x;
  const dy = y - n.y;
  const leftX = -Math.sin(n.angle);
  const leftY = Math.cos(n.angle);
  return dx * leftX + dy * leftY;
}

export { dist2 };
