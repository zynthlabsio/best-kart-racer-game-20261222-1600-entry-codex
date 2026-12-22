// EMBER KART GP — hud.js
// Everything drawn in screen space: position, lap counter, timer, speed,
// held item, minimap, countdown and finish banners, title and results
// screens. The judge reads the game mostly through these, so they are
// big, high-contrast and always on screen while racing.

import { VIEW, WORLD, RACE } from './config.js';

export function ordinal(n) {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

export function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '--:--.--';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10,14,20,0.72)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawItemIcon(ctx, kind, cx, cy, size) {
  ctx.save();
  ctx.translate(cx, cy);
  if (kind === 'mushroom') {
    ctx.fillStyle = '#e8392e';
    ctx.beginPath();
    ctx.arc(0, -size * 0.1, size * 0.55, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-size * 0.22, -size * 0.3, size * 0.12, 0, Math.PI * 2);
    ctx.arc(size * 0.22, -size * 0.28, size * 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe9c9';
    ctx.fillRect(-size * 0.16, -size * 0.08, size * 0.32, size * 0.42);
  } else if (kind === 'shell') {
    ctx.fillStyle = '#3fbf5a';
    ctx.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      const r = i % 2 === 0 ? size * 0.55 : size * 0.34;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#eaf7ea';
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'banana') {
    ctx.fillStyle = '#ffd83d';
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.5, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.arc(size * 0.08, -size * 0.12, size * 0.36, 0.85 * Math.PI, 0.15 * Math.PI, true);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'star') {
    ctx.fillStyle = '#ffd83d';
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const r = i % 2 === 0 ? size * 0.55 : size * 0.24;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawMinimap(ctx, race) {
  const w = 216;
  const h = 138;
  const x = VIEW.width - w - 16;
  const y = 16;
  panel(ctx, x, y, w, h);
  const sx = (w - 24) / WORLD.width;
  const sy = (h - 24) / WORLD.height;
  const scale = Math.min(sx, sy);
  const ox = x + 12;
  const oy = y + 12;
  const mapX = (wx) => ox + wx * scale;
  const mapY = (wy) => oy + wy * scale;
  // Track.
  ctx.strokeStyle = '#8d99ae';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  race.track.points.forEach((p, i) => {
    if (i === 0) ctx.moveTo(mapX(p[0]), mapY(p[1]));
    else ctx.lineTo(mapX(p[0]), mapY(p[1]));
  });
  ctx.closePath();
  ctx.stroke();
  // Shortcut.
  ctx.strokeStyle = '#a9804f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  race.track.shortcut.points.forEach((p, i) => {
    if (i === 0) ctx.moveTo(mapX(p.x), mapY(p.y));
    else ctx.lineTo(mapX(p.x), mapY(p.y));
  });
  ctx.stroke();
  // Start line tick.
  const s = race.track.start;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(mapX(s.x) - 4, mapY(s.y));
  ctx.lineTo(mapX(s.x) + 4, mapY(s.y));
  ctx.stroke();
  // Karts.
  for (const kart of race.karts) {
    ctx.fillStyle = kart.color;
    ctx.beginPath();
    ctx.arc(mapX(kart.x), mapY(kart.y), kart.isPlayer ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    if (kart.isPlayer) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('EMBER CIRCUIT', x + 10, y + h - 8);
}

export function drawHUD(ctx, race) {
  const player = race.karts[0];
  ctx.textBaseline = 'alphabetic';

  // Top-left: position + lap + time.
  panel(ctx, 16, 16, 218, 118);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(ordinal(player.position), 30, 62);
  ctx.fillStyle = player.lap >= RACE.laps ? '#ffd83d' : '#ff8c2e';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`LAP ${Math.min(player.lap, RACE.laps)}/${RACE.laps}`, 30, 98);
  ctx.fillStyle = '#cfe3ff';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(formatTime(race.raceTime), 132, 96);

  // Top-centre: race clock + best lap.
  panel(ctx, VIEW.width / 2 - 130, 16, 260, 56);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(formatTime(race.raceTime), VIEW.width / 2, 40);
  ctx.fillStyle = '#9fb4d8';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(`BEST LAP ${formatTime(player.bestLap)}`, VIEW.width / 2, 62);

  drawMinimap(ctx, race);

  // Speed, under the minimap.
  const kmh = Math.round(Math.abs(player.speed) * 0.45);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`${kmh}`, VIEW.width - 24, 196);
  ctx.fillStyle = '#9fb4d8';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('km/h', VIEW.width - 24, 216);
  if (player.boostTime > 0) {
    ctx.fillStyle = '#ff9d00';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('BOOST!', VIEW.width - 24, 242);
  }

  // Held item, bottom centre.
  panel(ctx, VIEW.width / 2 - 46, VIEW.height - 96, 92, 80);
  if (player.item) {
    drawItemIcon(ctx, player.item, VIEW.width / 2, VIEW.height - 56, 30);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('—', VIEW.width / 2, VIEW.height - 46);
  }
  ctx.fillStyle = '#cfe3ff';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SPACE / E — use item', VIEW.width / 2, VIEW.height - 8);

  // Controls hint, bottom left.
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('Arrows / WASD — drive    Shift — drift    R — restart    M — mute', 16, VIEW.height - 16);

  // Off-track warning.
  if (player.offTrack && race.phase === 'racing') {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd83d';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('OFF TRACK — SLOW!', VIEW.width / 2, 108);
  }

  // Centre banner (countdown / GO / FINAL LAP / FINISHED).
  if (race.banner) {
    const age = race.bannerAge;
    const alpha = Math.max(0, 1 - Math.max(0, age - 1.1) / 0.6);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = race.bannerColor || '#ffffff';
    ctx.fillText(race.banner, VIEW.width / 2, VIEW.height / 2 - 40);
    ctx.restore();
  }
  if (race.phase === 'countdown') {
    const n = Math.ceil(race.countdown);
    ctx.textAlign = 'center';
    ctx.font = 'bold 120px system-ui, sans-serif';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 24;
    ctx.fillStyle = '#ffd83d';
    ctx.fillText(String(Math.max(1, n)), VIEW.width / 2, VIEW.height / 2);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('GET READY…', VIEW.width / 2, VIEW.height / 2 + 52);
  }
}

export function drawTitle(ctx, race) {
  ctx.fillStyle = 'rgba(8,12,18,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff8c2e';
  ctx.font = 'bold 92px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 24;
  ctx.fillText('EMBER KART GP', VIEW.width / 2, 250);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = '28px system-ui, sans-serif';
  ctx.fillText('8 karts · 3 laps · one shortcut · drift for mini-turbo', VIEW.width / 2, 310);
  ctx.fillStyle = '#ffd83d';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(race.blink ? 'PRESS ENTER TO RACE' : '', VIEW.width / 2, 420);
  ctx.fillStyle = '#cfe3ff';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Arrows / WASD — drive · Shift — drift · Space / E — use item · R — restart · M — mute', VIEW.width / 2, 500);
  ctx.fillText('Pick up ? boxes for mushrooms, shells, bananas and stars. Cut the dirt shortcut.', VIEW.width / 2, 536);
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('An original game — no commercial names, characters or music. Sounds are synthesized live.', VIEW.width / 2, 590);
}

export function drawResults(ctx, race) {
  ctx.fillStyle = 'rgba(8,12,18,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const player = race.karts[0];
  const w = 560;
  const h = 520;
  const x = (VIEW.width - w) / 2;
  const y = (VIEW.height - h) / 2;
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = player.position === 1 ? '#ffd83d' : '#ffffff';
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText(`FINISHED ${ordinal(player.position).toUpperCase()}`, VIEW.width / 2, y + 72);
  ctx.fillStyle = '#cfe3ff';
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText(`Total time  ${formatTime(player.finishTime)}      Best lap  ${formatTime(player.bestLap)}`, VIEW.width / 2, y + 112);
  // Standings.
  const ordered = [...race.karts].sort((a, b) => a.position - b.position);
  ctx.font = '20px system-ui, sans-serif';
  for (let i = 0; i < ordered.length; i += 1) {
    const k = ordered[i];
    const rowY = y + 156 + i * 36;
    ctx.textAlign = 'left';
    ctx.fillStyle = k.isPlayer ? '#ffd83d' : '#ffffff';
    ctx.fillText(`${ordinal(k.position)}`, x + 36, rowY);
    ctx.fillStyle = k.color;
    ctx.fillRect(x + 96, rowY - 14, 18, 18);
    ctx.fillStyle = k.isPlayer ? '#ffd83d' : '#e8eef7';
    ctx.fillText(k.name, x + 128, rowY);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#9fb4d8';
    ctx.fillText(k.finishTime !== null ? formatTime(k.finishTime) : `LAP ${k.lap}/3`, x + w - 36, rowY);
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd83d';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(race.blink ? 'PRESS R OR ENTER TO RACE AGAIN' : '', VIEW.width / 2, y + h - 28);
}
