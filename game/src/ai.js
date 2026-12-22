// EMBER KART GP — ai.js
// The seven AI drivers: follow the racing line, slow for sharp corners,
// rubber-band to the player so the pack never strings out, and use items
// when they hold one. The same steering is reused as the autopilot that
// drives the player in the staged screenshot scenes.

import { KART } from './config.js';
import { pointAtS } from './track.js';
import { wrapAngle } from './physics.js';
import { useItem } from './items.js';

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

// Steer `kart` toward the centreline point `lookahead` px ahead of it.
// Returns nothing; sets kart.steer / kart.throttle / kart.drifting.
export function steerToward(kart, track, lookahead, targetSpeed, dt) {
  const n = { s: kart.prevS };
  // Find the kart's arc position from its stored progress (kept current by
  // trackProgress each step), then aim ahead of it.
  const ahead = pointAtS(track, n.s + lookahead);
  const desired = Math.atan2(ahead.y - kart.y, ahead.x - kart.x);
  const diff = wrapAngle(desired - kart.angle);
  kart.steer = clamp(diff * 2.2, -1, 1);
  // Brake for a hard turn: if the road ahead bends sharply, ease off.
  const further = pointAtS(track, n.s + lookahead * 2.2);
  const bend = Math.abs(wrapAngle(Math.atan2(further.y - ahead.y, further.x - ahead.x) - desired));
  const cornerSpeed = bend > 0.55 ? targetSpeed * 0.55 : targetSpeed;
  kart.throttle = kart.speed < cornerSpeed ? 1 : 0.25;
  kart.drifting = false;
}

export function stepAI(kart, race, dt) {
  const player = race.karts[0];
  // Rubber-banding: an AI far behind the player gets faster, one far ahead
  // gets slower, so the race stays a race instead of a parade.
  const gap = player.totalS - kart.totalS;
  const band = clamp(gap * 0.00012, -0.09, 0.12);
  const target = KART.maxSpeed * (0.88 + kart.ai.wobble * 0.06 + band);
  const lookahead = 120 + Math.abs(kart.speed) * 0.42;
  steerToward(kart, race.track, lookahead, target, dt);

  // Use a held item now and then: shells and bananas at once, mushrooms
  // on straights, stars whenever.
  kart.ai.itemTimer -= dt;
  if (kart.item && kart.ai.itemTimer <= 0) {
    const useNow =
      kart.item === 'star' ||
      kart.item === 'shell' ||
      kart.item === 'banana' ||
      (kart.item === 'mushroom' && Math.abs(kart.steer) < 0.3);
    if (useNow) {
      const used = useItem(kart, race.world);
      if (used) race.onItemUsed(kart, used);
    }
    kart.ai.itemTimer = 1.6 + race.rng() * 2.4;
  }
}
