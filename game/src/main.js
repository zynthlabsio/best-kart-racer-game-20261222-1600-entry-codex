// EMBER KART GP — main.js
// Boot + game loop. Fixed 1/60 s simulation steps, canvas rendering, and
// the ?shot=N staged scenes (see shots.js). Touch buttons in index.html
// drive the same input object as the keyboard.

import { VIEW, RACE } from './config.js';
import { createRace, startRace, stepRace } from './race.js';
import { makeInput, attachInput, consumeQueues } from './input.js';
import { makeAudio, ensureAudio, setMuted, sfx } from './audio.js';
import { drawWorld } from './render.js';
import { drawHUD, drawTitle, drawResults } from './hud.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const shot = Number.parseInt(params.get('shot') ?? '', 10);
const shotMode = shot >= 1 && shot <= 4;

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');

const seed = shotMode ? 20261222 + shot : (Date.now() % 2147483647);
const race = createRace(seed);
const input = makeInput();
const audio = makeAudio();
race.input = input;
race.audio = audio;
window.__gameInput = input;

race.onItemUsed = (kart, used) => {
  if (!kart.isPlayer) return;
  if (used.sound === 'boost') sfx.boost(audio);
  else if (used.sound === 'shell') sfx.shell(audio);
  else if (used.sound === 'star') sfx.star(audio);
};
race.onHit = (kart) => {
  if (kart.isPlayer) sfx.hit(audio);
};

// Read-only debug hook for playtests (phase, lap, position, speed, item).
// It only reports state; it cannot change the game.
window.__gameDebug = () => {
  const player = race.karts[0];
  return {
    phase: race.phase,
    raceTime: race.raceTime,
    lap: player.lap,
    position: player.position,
    speed: player.speed,
    x: player.x,
    y: player.y,
    angle: player.angle,
    prevS: player.prevS,
    item: player.item,
    totalS: player.totalS,
    offTrack: player.offTrack,
    onShortcut: player.onShortcut,
    boostTime: player.boostTime,
    spinTime: player.spinTime,
    drifting: player.drifting,
    driftCharge: player.driftCharge,
    boxesActive: race.boxes.filter((b) => b.active).length,
    shells: race.world.shells.length,
    bananas: race.world.bananas.length,
    finished: race.finishedCount,
    karts: race.karts.map((k) => ({ name: k.name, lap: k.lap, totalS: k.totalS, finishTime: k.finishTime })),
  };
};

attachInput(input, () => ensureAudio(audio));

if (shotMode) {
  stageShot(race, shot);
}

let last = performance.now();
let acc = 0;
let firstFrame = true;

function frame(now) {
  requestAnimationFrame(frame);
  const dtReal = Math.min(0.1, (now - last) / 1000);
  last = now;
  consumeQueues(input);
  if (input.mute) setMuted(audio, !audio.muted);

  if (!race.frozen) {
    if (race.phase === 'title' && input.start) startRace(race);
    else if (race.phase === 'results' && (input.restart || input.start)) startRace(race);
    else if (input.restart) startRace(race);

    acc += dtReal;
    let steps = 0;
    while (acc >= RACE.step && steps < 5) {
      stepRace(race, RACE.step);
      acc -= RACE.step;
      steps += 1;
    }
    if (steps === 5) acc = 0;
  }

  drawWorld(ctx, race, now / 1000);
  if (race.phase === 'title') {
    drawTitle(ctx, race);
  } else {
    drawHUD(ctx, race);
    if (race.phase === 'results') drawResults(ctx, race);
  }

  if (firstFrame) {
    firstFrame = false;
    if (shotMode) window.__shotReady = true;
  }
}

requestAnimationFrame(frame);
