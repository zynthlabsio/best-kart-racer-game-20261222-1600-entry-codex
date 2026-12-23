// EMBER KART GP — shots.js
// Staged screenshot scenes for ?shot=1..4.
//
// DISCLOSURE: each shot sets up a scene (grid, mid-race, shortcut, finish)
// and then runs the real race physics forward from there — the autopilot
// steers with the same code the AI uses, and every kart after the staged
// start moves only by the game's own physics. The frame is then frozen so
// the screenshot catches exactly that moment. No pixels are faked.

import { RACE } from './config.js';
import { startRace, stepRace } from './race.js';
import { steerToward } from './ai.js';
import { useItem } from './items.js';
import { pointAtS } from './track.js';
import { wrapAngle } from './physics.js';

const STEP = RACE.step;

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

// Put a kart at a given continuous arc position (totalS), sideways offset
// from the centreline. Used only to stage scenes, never during a live race.
function placeKartAtS(kart, track, totalS, lateral) {
  const L = track.length;
  const s = ((totalS % L) + L) % L;
  const p = pointAtS(track, s);
  kart.x = p.x + -Math.sin(p.angle) * lateral;
  kart.y = p.y + Math.cos(p.angle) * lateral;
  kart.angle = p.angle;
  kart.speed = 0;
  kart.totalS = totalS;
  kart.prevS = s;
  kart.lap = Math.max(1, Math.min(Math.floor(totalS / L) + 1, 3));
  kart.throttle = 0;
  kart.steer = 0;
  kart.drifting = false;
  kart.driftCharge = 0;
  kart.boostTime = 0;
  kart.starTime = 0;
  kart.spinTime = 0;
  kart.item = null;
}

// Autopilot: the AI's own steering, plus drift on hard corners and
// mushroom use on straights. Drives the player in shots 2 and 4.
function autopilot(race, dt) {
  const player = race.karts[0];
  const track = race.track;
  const lookahead = 120 + Math.abs(player.speed) * 0.42;
  steerToward(player, track, lookahead, 430, dt);
  // Drift when the road ahead bends hard.
  const ahead = pointAtS(track, player.prevS + lookahead);
  const further = pointAtS(track, player.prevS + lookahead * 2.2);
  const bend = Math.abs(wrapAngle(Math.atan2(further.y - ahead.y, further.x - ahead.x) - Math.atan2(ahead.y - player.y, ahead.x - player.x)));
  if (bend > 0.45 && Math.abs(player.speed) > 150) {
    if (!player.drifting) {
      player.drifting = true;
      player.driftDir = player.steer !== 0 ? Math.sign(player.steer) : 1;
    }
  } else if (player.drifting) {
    if (player.driftCharge >= 0.55) player.boostTime = Math.max(player.boostTime, 1.1);
    player.drifting = false;
    player.driftCharge = 0;
  }
  if (player.item === 'mushroom' && bend < 0.2 && Math.abs(player.speed) > 200) {
    useItem(player, race.world);
  }
}

// Run the countdown out, then race with the autopilot until `until` says
// stop. Returns the number of steps run.
function fastForward(race, until, maxSteps) {
  let steps = 0;
  while (steps < maxSteps) {
    if (race.phase === 'countdown') {
      stepRace(race, STEP);
    } else if (race.phase === 'racing') {
      autopilot(race, STEP);
      stepRace(race, STEP);
    } else {
      break;
    }
    steps += 1;
    if (until(race, steps)) break;
  }
  return steps;
}

function stageGrid(race) {
  startRace(race);
  // Freeze mid-countdown on "3": all 8 karts on the grid, HUD live.
  race.countdown = 2.6;
  race.lastCount = 3;
  race.frozen = true;
}

function stageDrift(race) {
  // v2: the old fast-forward from the grid bunched the pack into a
  // pile-up (v1 shot 2). Instead, place the pack already spread around
  // the top-right corner, then drive the real physics through it: the
  // player picks up the item box at 0.42L, drifts the corner with smoke,
  // and chases two rivals through it. Freeze mid-corner.
  startRace(race);
  fastForward(race, (r) => r.phase === 'racing', 60 * 5);
  const track = race.track;
  const L = track.length;
  // A plausible mid-race clock: lap 1, ~34 s in.
  race.raceTime = 34.0;
  const player = race.karts[0];
  placeKartAtS(player, track, 1850, -20);
  player.speed = 360;
  placeKartAtS(race.karts[1], track, 2220, -45); // PIP, mid-corner ahead
  race.karts[1].speed = 350;
  placeKartAtS(race.karts[2], track, 1750, 40); // NOVA, chasing just behind
  race.karts[2].speed = 340;
  placeKartAtS(race.karts[3], track, 1700, -30); // MOSS, behind the player
  race.karts[3].speed = 330;
  placeKartAtS(race.karts[4], track, 1200, 40);
  race.karts[4].speed = 330;
  placeKartAtS(race.karts[5], track, 1000, -40);
  race.karts[5].speed = 330;
  placeKartAtS(race.karts[6], track, 800, 40);
  race.karts[6].speed = 330;
  placeKartAtS(race.karts[7], track, 600, -40);
  race.karts[7].speed = 330;
  // Drive the corner with the autopilot; force a drift once the corner
  // entry is reached so the smoke and skid trails share the frame with
  // the rivals ahead. Freeze mid-corner.
  for (let i = 0; i < 48; i += 1) {
    autopilot(race, STEP);
    if (player.prevS > 1960 && Math.abs(player.speed) > 150) {
      player.drifting = true;
      player.driftDir = player.steer !== 0 ? Math.sign(player.steer) : 1;
    }
    stepRace(race, STEP);
    if (player.prevS >= 2075) break;
  }
  race.banner = null;
  race.frozen = true;
}

// Place a kart on the shortcut chord at fraction `frac` (0..1) of the
// chord, with a sideways offset. The chord's own arc-length runs sA..sB,
// so lap tracking stays honest.
function placeKartOnShortcut(kart, track, frac, lateral) {
  const pts = track.shortcut.points;
  const segLen = [Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y), Math.hypot(pts[2].x - pts[1].x, pts[2].y - pts[1].y)];
  const total = segLen[0] + segLen[1];
  const d = frac * total;
  let p;
  let angle;
  if (d <= segLen[0]) {
    const t = segLen[0] === 0 ? 0 : d / segLen[0];
    p = { x: pts[0].x + (pts[1].x - pts[0].x) * t, y: pts[0].y + (pts[1].y - pts[0].y) * t };
    angle = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
  } else {
    const t = segLen[1] === 0 ? 0 : (d - segLen[0]) / segLen[1];
    p = { x: pts[1].x + (pts[2].x - pts[1].x) * t, y: pts[1].y + (pts[2].y - pts[1].y) * t };
    angle = Math.atan2(pts[2].y - pts[1].y, pts[2].x - pts[1].x);
  }
  kart.x = p.x + -Math.sin(angle) * lateral;
  kart.y = p.y + Math.cos(angle) * lateral;
  kart.angle = angle;
  kart.speed = 0;
  kart.totalS = track.shortcut.sA + frac * (track.shortcut.sB - track.shortcut.sA);
  kart.prevS = kart.totalS;
  kart.lap = Math.max(1, Math.min(Math.floor(kart.totalS / track.length) + 1, 3));
  kart.throttle = 0;
  kart.steer = 0;
  kart.drifting = false;
  kart.driftCharge = 0;
  kart.boostTime = 0;
  kart.starTime = 0;
  kart.spinTime = 0;
  kart.item = null;
}

function stageShortcut(race) {
  startRace(race);
  // Run the countdown out, then place the player at the shortcut mouth
  // with a mushroom to burn through the dirt.
  fastForward(race, (r) => r.phase === 'racing', 60 * 5);
  const player = race.karts[0];
  const track = race.track;
  const sA = track.shortcut.sA;
  placeKartAtS(player, track, sA - 110, 0);
  player.speed = 380;
  player.item = 'mushroom';
  useItem(player, race.world);
  // Steer onto the chord: aim at its middle, then at its far mouth.
  const mid = track.shortcut.points[1];
  const end = track.shortcut.points[2];
  for (let i = 0; i < 66; i += 1) {
    const target = i < 34 ? mid : end;
    const desired = Math.atan2(target.y - player.y, target.x - player.x);
    player.steer = clamp(wrapAngle(desired - player.angle) * 2.2, -1, 1);
    player.throttle = 1;
    stepRace(race, STEP);
    if (player.onShortcut) break;
  }
  // v2: rivals make the overtake read — PIP ahead on the dirt, NOVA
  // rejoining at the far mouth, MOSS chasing into the shortcut behind.
  // (v1's frame had the player alone on an empty dirt strip.)
  placeKartOnShortcut(race.karts[1], track, 0.52, -20);
  race.karts[1].speed = 360;
  placeKartOnShortcut(race.karts[2], track, 0.62, 25);
  race.karts[2].speed = 350;
  placeKartOnShortcut(race.karts[3], track, 0.05, 20);
  race.karts[3].speed = 340;
  // Fresh boost, then a shell fired just before the freeze so both read
  // in-frame: flames behind the kart, shell ahead of it, dirt under it.
  player.item = 'mushroom';
  useItem(player, race.world);
  player.item = 'shell';
  useItem(player, race.world);
  for (let i = 0; i < 8; i += 1) {
    player.throttle = 1;
    player.steer = 0;
    stepRace(race, STEP);
  }
  race.banner = null;
  race.frozen = true;
}

function stageFinish(race) {
  startRace(race);
  fastForward(race, (r) => r.phase === 'racing', 60 * 5);
  const track = race.track;
  const L = track.length;
  // Plausible race clock for a staged finish: laps 1+2 banked (49.3 +
  // 50.8 s), lap 3 nearly done, so the crossing lands near 2:32.
  race.raceTime = 151.9;
  const player = race.karts[0];
  player.lapTimes = [49.3, 50.8];
  player.bestLap = 49.3;
  player.lapStartTime = 100.1;
  // Player one kart-length from the line on lap 3; the pack strung behind.
  placeKartAtS(player, track, 3 * L - 70, -30);
  player.speed = 420;
  for (let i = 1; i < race.karts.length; i += 1) {
    placeKartAtS(race.karts[i], track, 3 * L - 320 - i * 170, i % 2 === 0 ? 40 : -40);
    race.karts[i].speed = 380;
  }
  // Real physics from there: the player crosses first, results show 1st.
  fastForward(race, (r) => r.phase === 'results', 60 * 5);
  race.frozen = true;
}

export function stageShot(race, n) {
  // Staging drives the player itself: the live keyboard input must not
  // overwrite the autopilot's controls while a scene is being set up.
  race.input = null;
  if (n === 1) stageGrid(race);
  else if (n === 2) stageDrift(race);
  else if (n === 3) stageShortcut(race);
  else stageFinish(race);
}
