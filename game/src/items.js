// EMBER KART GP — items.js
// Item boxes on the track and the four items themselves: mushroom boost,
// shell projectile, banana hazard, star invincibility. One item held at a
// time; using one is a single function the player, the AI and the staged
// screenshot scenes all call.

import { ITEMS, KART } from './config.js';
import { pickWeighted } from './random.js';
import { pointAtS } from './track.js';
import { spinKart } from './physics.js';

// Arc-length fractions where item boxes sit around the loop.
const BOX_FRACTIONS = [0.1, 0.25, 0.42, 0.55, 0.7, 0.86];

export function makeItemBoxes(track) {
  return BOX_FRACTIONS.map((f) => {
    const p = pointAtS(track, track.length * f);
    return { x: p.x, y: p.y, s: track.length * f, active: true, respawn: 0 };
  });
}

export function rollItem(rng, position) {
  const row = ITEMS.oddsByPosition[Math.max(0, Math.min(7, position - 1))];
  return ITEMS.kinds[pickWeighted(rng, row)];
}

// Pick up any box the kart drives over. Returns the item gained, or null.
export function pickupBoxes(kart, boxes, rng, now) {
  if (kart.item) return null;
  for (const box of boxes) {
    if (!box.active) continue;
    const d = Math.hypot(kart.x - box.x, kart.y - box.y);
    if (d < 46) {
      box.active = false;
      box.respawn = now + ITEMS.boxRespawnSeconds;
      kart.item = rollItem(rng, kart.position);
      return kart.item;
    }
  }
  return null;
}

export function respawnBoxes(boxes, now) {
  for (const box of boxes) {
    if (!box.active && now >= box.respawn) box.active = true;
  }
}

// Fire the held item. `world` carries shells, bananas and a sound hook so
// the caller (race.js) can play the matching sound.
export function useItem(kart, world) {
  const kind = kart.item;
  if (!kind) return null;
  kart.item = null;
  if (kind === 'mushroom') {
    kart.boostTime = KART.mushroomTime;
    return { kind, sound: 'boost' };
  }
  if (kind === 'star') {
    kart.starTime = KART.starTime;
    kart.boostTime = Math.max(kart.boostTime, 1.0);
    return { kind, sound: 'star' };
  }
  if (kind === 'shell') {
    world.shells.push({
      x: kart.x + Math.cos(kart.angle) * 30,
      y: kart.y + Math.sin(kart.angle) * 30,
      angle: kart.angle,
      owner: kart.index,
      life: ITEMS.shellLifeSeconds,
    });
    return { kind, sound: 'shell' };
  }
  if (kind === 'banana') {
    world.bananas.push({
      x: kart.x - Math.cos(kart.angle) * 34,
      y: kart.y - Math.sin(kart.angle) * 34,
      owner: kart.index,
    });
    return { kind, sound: 'banana' };
  }
  return null;
}

export function stepShells(world, karts, dt, onHit) {
  for (let i = world.shells.length - 1; i >= 0; i -= 1) {
    const shell = world.shells[i];
    shell.life -= dt;
    shell.x += Math.cos(shell.angle) * ITEMS.shellSpeed * dt;
    shell.y += Math.sin(shell.angle) * ITEMS.shellSpeed * dt;
    let dead = shell.life <= 0;
    if (!dead) {
      for (const kart of karts) {
        if (kart.index === shell.owner || kart.finishTime !== null) continue;
        if (Math.hypot(kart.x - shell.x, kart.y - shell.y) < 30) {
          if (kart.starTime > 0) {
            dead = true; // a star shatters shells harmlessly
          } else if (spinKart(kart)) {
            onHit(kart, 'shell');
          }
          dead = true;
          break;
        }
      }
    }
    if (dead) world.shells.splice(i, 1);
  }
}

export function checkBananas(world, karts, onHit) {
  for (let i = world.bananas.length - 1; i >= 0; i -= 1) {
    const banana = world.bananas[i];
    for (const kart of karts) {
      if (kart.index === banana.owner || kart.finishTime !== null) continue;
      if (Math.hypot(kart.x - banana.x, kart.y - banana.y) < 30) {
        if (kart.starTime <= 0 && spinKart(kart)) onHit(kart, 'banana');
        world.bananas.splice(i, 1);
        break;
      }
    }
  }
}

// Kart-to-kart bumps: a faster kart nudges a slower one, and a star kart
// spins anyone it touches. Keeps the pack from stacking into one blob.
export function bumpKarts(karts, onHit) {
  for (let i = 0; i < karts.length; i += 1) {
    for (let j = i + 1; j < karts.length; j += 1) {
      const a = karts[i];
      const b = karts[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < 34) {
        const nx = dx / d;
        const ny = dy / d;
        const push = (34 - d) / 2;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        if (a.starTime > 0 && b.starTime <= 0 && spinKart(b)) onHit(b, 'star');
        else if (b.starTime > 0 && a.starTime <= 0 && spinKart(a)) onHit(a, 'star');
      }
    }
  }
}
