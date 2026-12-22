// EMBER KART GP — physics.js
// One fixed step of kart motion: steering, throttle, drift + mini-turbo,
// boost, grass slowdown, wall stops, spins, and lap/progress tracking.
// Pure functions over kart state — no drawing, no input, no sound.

import { KART, TRACK_STYLE } from './config.js';
import { nearestTrackPoint } from './track.js';

function wrapAngle(a) {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}

export function stepKart(kart, track, dt) {
  // A spinning kart coasts and ignores the wheel.
  if (kart.spinTime > 0) {
    kart.spinTime -= dt;
    kart.spinAngle += dt * 14;
    kart.speed *= Math.max(0, 1 - 2.2 * dt);
    kart.x += Math.cos(kart.angle) * kart.speed * dt;
    kart.y += Math.sin(kart.angle) * kart.speed * dt;
    if (kart.spinTime <= 0) kart.spinAngle = 0;
    return;
  }

  const onTrack = nearestTrackPoint(track, kart.x, kart.y);
  kart.onShortcut = onTrack.onShortcut;
  kart.offTrack = onTrack.dist > onTrack.halfWidth;

  // Top speed: boost beats star beats grass.
  let top = KART.maxSpeed;
  if (kart.boostTime > 0) top = KART.boostMaxSpeed;
  else if (kart.starTime > 0) top = KART.starMaxSpeed;
  else if (kart.offTrack) top = KART.grassMaxSpeed;

  // Throttle / brake / reverse.
  if (kart.throttle > 0) {
    const accel = kart.offTrack ? KART.accel * KART.offTrackSlow : KART.accel;
    kart.speed += accel * kart.throttle * dt;
  } else if (kart.throttle < 0) {
    if (kart.speed > 5) kart.speed -= KART.brake * dt;
    else kart.speed = Math.max(-KART.reverseMax, kart.speed + KART.accel * 0.6 * dt);
  } else {
    // Natural drag.
    kart.speed -= kart.speed * 0.55 * dt;
    if (Math.abs(kart.speed) < 4) kart.speed = 0;
  }
  if (kart.speed > top) kart.speed = Math.max(top, kart.speed - 900 * dt);
  if (kart.speed < -KART.reverseMax) kart.speed = -KART.reverseMax;

  // Steering: sharper at low speed, and sharper while drifting. Drifting
  // builds charge; release with a full charge and the kart mini-turbos.
  const speedFactor = Math.min(1, Math.abs(kart.speed) / 180);
  const steerRate = kart.drifting ? KART.driftSteerRate : KART.steerRate;
  const turn = steerRate * (0.35 + 0.65 * speedFactor) * kart.steer * dt;
  kart.angle += turn * (kart.speed >= 0 ? 1 : -1);
  if (kart.drifting && Math.abs(kart.speed) > 60) {
    kart.driftCharge += dt;
    // Drift slides the tail out a touch: a small sideways push.
    const slide = kart.driftDir * 46 * dt;
    kart.x += -Math.sin(kart.angle) * slide;
    kart.y += Math.cos(kart.angle) * slide;
  }

  kart.x += Math.cos(kart.angle) * kart.speed * dt;
  kart.y += Math.sin(kart.angle) * kart.speed * dt;

  // Walls: past the edge + margin, push the kart back onto the road and
  // scrub its speed. The wall is the track edge, not a bounce pad.
  const after = nearestTrackPoint(track, kart.x, kart.y);
  const limit = after.halfWidth + TRACK_STYLE.wallMargin;
  if (after.dist > limit) {
    const nx = (kart.x - after.x) / after.dist;
    const ny = (kart.y - after.y) / after.dist;
    kart.x = after.x + nx * limit;
    kart.y = after.y + ny * limit;
    // Kill the outward component of velocity.
    const outward = Math.cos(kart.angle) * nx + Math.sin(kart.angle) * ny;
    if (outward > 0) kart.speed *= 0.55;
  }

  if (kart.boostTime > 0) kart.boostTime -= dt;
  if (kart.starTime > 0) kart.starTime -= dt;
}

// Advance a kart's race progress from its position on the track. Call once
// per step after stepKart. Returns true the moment the kart crosses the
// start/finish line forward.
export function trackProgress(kart, track, raceTime) {
  const n = nearestTrackPoint(track, kart.x, kart.y);
  const L = track.length;
  let ds = n.s - kart.prevS;
  if (ds > L / 2) ds -= L;
  if (ds < -L / 2) ds += L;
  // A teleport (staging a screenshot scene) is not progress.
  if (Math.abs(ds) > L * 0.25) ds = 0;
  const beforeLap = Math.floor(kart.totalS / L);
  kart.totalS += ds;
  kart.prevS = n.s;
  const afterLap = Math.floor(kart.totalS / L);
  // Lap numbers start at 1 on the grid (totalS is negative there); a lap
  // only completes once totalS passes a whole multiple of the loop length.
  kart.lap = Math.max(1, Math.min(afterLap + 1, 3));
  if (afterLap > beforeLap && afterLap >= 1 && kart.finishTime === null) {
    const lapTime = raceTime - kart.lapStartTime;
    kart.lapTimes.push(lapTime);
    if (kart.bestLap === null || lapTime < kart.bestLap) kart.bestLap = lapTime;
    kart.lapStartTime = raceTime;
    return true;
  }
  return false;
}

export function spinKart(kart) {
  if (kart.starTime > 0 || kart.spinTime > 0) return false;
  kart.spinTime = KART.spinTime;
  kart.spinAngle = 0;
  kart.drifting = false;
  kart.driftCharge = 0;
  return true;
}

export { wrapAngle };
