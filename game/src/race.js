// EMBER KART GP — race.js
// The race state machine: title → countdown → racing → results, plus
// restart. One fixed step advances the whole race: player controls, AI,
// physics, items, shells, bananas, bumps, lap tracking and positions.
// The camera follows the player; the banner is the big centre message.

import { RACE, KART, VIEW, WORLD, CAMERA_ZOOM } from './config.js';
import { mulberry32 } from './random.js';
import { buildTrack } from './track.js';
import { makeKarts, resetKartOnGrid } from './kart.js';
import { stepKart, trackProgress } from './physics.js';
import { makeItemBoxes, pickupBoxes, respawnBoxes, useItem, stepShells, checkBananas, bumpKarts } from './items.js';
import { stepAI } from './ai.js';
import { applyPlayerControls } from './input.js';
import { sfx, updateEngine } from './audio.js';

export function createRace(seed) {
  const track = buildTrack();
  const race = {
    track,
    karts: makeKarts(track),
    boxes: makeItemBoxes(track),
    world: { shells: [], bananas: [] },
    rng: mulberry32(seed >>> 0),
    phase: 'title',
    countdown: RACE.countdownSeconds,
    lastCount: RACE.countdownSeconds,
    raceTime: 0,
    banner: null,
    bannerColor: '#ffffff',
    bannerAge: 0,
    camera: { x: 0, y: 0 },
    scenery: null, // built lazily by render.js from the track (fixed seed)
    blink: true,
    blinkTime: 0,
    finishedCount: 0,
    audio: null,
    input: null,
    onItemUsed: () => {},
    onHit: () => {},
  };
  updateCamera(race);
  return race;
}

export function startRace(race) {
  for (let i = 0; i < race.karts.length; i += 1) resetKartOnGrid(race.karts[i], race.track, race.karts.length - 1 - i);
  race.boxes = makeItemBoxes(race.track);
  race.world = { shells: [], bananas: [] };
  race.phase = 'countdown';
  race.countdown = RACE.countdownSeconds;
  race.lastCount = RACE.countdownSeconds;
  race.raceTime = 0;
  race.banner = null;
  race.bannerAge = 0;
  race.finishedCount = 0;
  updateCamera(race);
}

function updateCamera(race) {
  // v2: the visible window is VIEW / CAMERA_ZOOM world px, centred on the
  // player and clamped to the world.
  const vw = VIEW.width / CAMERA_ZOOM;
  const vh = VIEW.height / CAMERA_ZOOM;
  const p = race.karts[0];
  const cx = Math.max(0, Math.min(WORLD.width - vw, p.x - vw / 2));
  const cy = Math.max(0, Math.min(WORLD.height - vh, p.y - vh / 2));
  race.camera.x = cx;
  race.camera.y = cy;
}

function showBanner(race, text, color) {
  race.banner = text;
  race.bannerColor = color || '#ffffff';
  race.bannerAge = 0;
}

function updatePositions(race) {
  const L = race.track.length;
  const ordered = [...race.karts].sort((a, b) => {
    if (a.finishTime !== null && b.finishTime !== null) return a.finishTime - b.finishTime;
    if (a.finishTime !== null) return -1;
    if (b.finishTime !== null) return 1;
    return b.totalS - a.totalS;
  });
  ordered.forEach((kart, i) => {
    kart.position = i + 1;
  });
}

function finishKart(race, kart) {
  kart.finishTime = race.raceTime;
  race.finishedCount += 1;
  updatePositions(race);
  if (kart.isPlayer) {
    race.phase = 'results';
    race.banner = null;
    if (race.audio) sfx.fanfare(race.audio);
  }
}

export function stepRace(race, dt) {
  race.blinkTime += dt;
  race.blink = Math.floor(race.blinkTime * 1.6) % 2 === 0;
  if (race.banner) race.bannerAge += dt;

  if (race.phase === 'countdown') {
    race.countdown -= dt;
    const whole = Math.ceil(race.countdown);
    if (whole < race.lastCount && whole >= 1) {
      race.lastCount = whole;
      if (race.audio) sfx.beep(race.audio, false);
    }
    if (race.countdown <= 0) {
      race.phase = 'racing';
      race.raceTime = 0;
      for (const kart of race.karts) {
        kart.lapStartTime = 0;
      }
      showBanner(race, 'GO!', '#3fbf5a');
      if (race.audio) sfx.beep(race.audio, true);
    }
    updateCamera(race);
    return;
  }

  if (race.phase !== 'racing') return;

  race.raceTime += dt;
  const input = race.input;

  // Player.
  const player = race.karts[0];
  if (input) {
    applyPlayerControls(player, input);
    if (input.useItem && player.item) {
      const used = useItem(player, race.world);
      if (used) race.onItemUsed(player, used);
    }
  }

  // AI drivers.
  for (let i = 1; i < race.karts.length; i += 1) {
    stepAI(race.karts[i], race, dt);
  }

  // Move everyone, then track laps and pickups.
  for (const kart of race.karts) {
    if (kart.finishTime !== null) continue;
    stepKart(kart, race.track, dt);
    const crossed = trackProgress(kart, race.track, race.raceTime);
    if (crossed) {
      if (kart.totalS >= RACE.laps * race.track.length) {
        finishKart(race, kart);
      } else if (kart.isPlayer) {
        if (kart.lap === RACE.laps) showBanner(race, 'FINAL LAP!', '#ffd83d');
        else showBanner(race, `LAP ${kart.lap}`, '#ffffff');
      }
    }
    if (kart.finishTime === null) {
      const got = pickupBoxes(kart, race.boxes, race.rng, race.raceTime);
      if (got && race.audio) {
        if (kart.isPlayer) sfx.pickup(race.audio);
      }
    }
  }

  respawnBoxes(race.boxes, race.raceTime);
  stepShells(race.world, race.karts, dt, (kart, kind) => race.onHit(kart, kind));
  checkBananas(race.world, race.karts, (kart, kind) => race.onHit(kart, kind));
  bumpKarts(race.karts, (kart, kind) => race.onHit(kart, kind));
  updatePositions(race);
  updateCamera(race);

  if (race.audio) {
    updateEngine(race.audio, player.speed, player.boostTime > 0, true);
  }
}

export { KART };
