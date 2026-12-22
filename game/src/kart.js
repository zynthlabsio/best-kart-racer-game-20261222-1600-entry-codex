// EMBER KART GP — kart.js
// One kart's state: where it is, how fast, what it holds, what is
// happening to it. Factories and resets only; the motion lives in physics.js.

import { KART, RACERS } from './config.js';
import { pointAtS } from './track.js';

// Place the eight karts on the grid: two columns, four rows, behind the
// start line (negative arc-length), player last so the race starts 8th.
export function makeKarts(track) {
  const karts = [];
  for (let i = 0; i < RACERS.length; i += 1) {
    // Grid slot 0 is the front row; the player (index 0) takes the last
    // slot, so the race starts 8th.
    const slot = RACERS.length - 1 - i;
    const row = Math.floor(slot / 2);
    const col = slot % 2; // 0 = left, 1 = right
    const s = -46 - row * 78;
    const p = pointAtS(track, s);
    const lateral = col === 0 ? -44 : 44;
    const x = p.x + -Math.sin(p.angle) * lateral;
    const y = p.y + Math.cos(p.angle) * lateral;
    const kart = makeKart(i, x, y, p.angle);
    kart.totalS = s;
    kart.prevS = s;
    kart.position = slot + 1;
    karts.push(kart);
  }
  return karts;
}

export function makeKart(index, x, y, angle) {
  return {
    index,
    name: RACERS[index].name,
    color: RACERS[index].color,
    dark: RACERS[index].dark,
    helmet: RACERS[index].helmet,
    isPlayer: index === 0,
    x,
    y,
    angle,
    speed: 0,
    // Race progress: continuous arc-length travelled, may exceed the loop
    // length as laps accumulate. Lap n starts when totalS passes (n-1)*L.
    totalS: 0,
    prevS: 0,
    lap: 1,
    lapStartTime: 0,
    lapTimes: [],
    bestLap: null,
    finishTime: null, // race-clock seconds when this kart finished, else null
    position: index + 1,
    // Controls, set by input.js (player) or ai.js (AI) each step.
    throttle: 0, // -1 brake/reverse .. 1 full throttle
    steer: 0, // -1 left .. 1 right
    drifting: false,
    driftCharge: 0,
    driftDir: 0,
    // Effects.
    boostTime: 0, // mushroom or mini-turbo remaining
    starTime: 0,
    spinTime: 0,
    spinAngle: 0,
    offTrack: false,
    onShortcut: false,
    item: null, // 'mushroom' | 'shell' | 'banana' | 'star' | null
    ai: {
      targetSpeed: KART.maxSpeed * 0.92,
      itemTimer: 2 + index * 0.7,
      wobble: (index * 0.37) % 1,
    },
  };
}

// Put a kart back on the grid after a reset (R / restart).
export function resetKartOnGrid(kart, track, slot) {
  const row = Math.floor(slot / 2);
  const col = slot % 2;
  const s = -46 - row * 78;
  const p = pointAtS(track, s);
  const lateral = col === 0 ? -44 : 44;
  kart.x = p.x + -Math.sin(p.angle) * lateral;
  kart.y = p.y + Math.cos(p.angle) * lateral;
  kart.angle = p.angle;
  kart.speed = 0;
  kart.totalS = s;
  kart.prevS = s;
  kart.lap = 1;
  kart.position = slot + 1;
  kart.lapStartTime = 0;
  kart.lapTimes = [];
  kart.bestLap = null;
  kart.finishTime = null;
  kart.throttle = 0;
  kart.steer = 0;
  kart.drifting = false;
  kart.driftCharge = 0;
  kart.boostTime = 0;
  kart.starTime = 0;
  kart.spinTime = 0;
  kart.spinAngle = 0;
  kart.offTrack = false;
  kart.onShortcut = false;
  kart.item = null;
}
