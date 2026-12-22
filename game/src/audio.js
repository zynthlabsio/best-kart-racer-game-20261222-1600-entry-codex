// EMBER KART GP — audio.js
// Every sound is synthesized with WebAudio — no audio files, no network.
// Engine hum (pitch follows speed), countdown beeps, pickup blip, boost
// whoosh, hit thud, star sparkle, finish fanfare. Everything is guarded:
// if the browser has no audio yet (or the page is headless), calls are
// silent no-ops and never throw.

export function makeAudio() {
  return {
    ctx: null,
    master: null,
    engineOsc: null,
    engineOsc2: null,
    engineGain: null,
    muted: false,
    started: false,
  };
}

export function ensureAudio(audio) {
  if (audio.started) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audio.ctx = new AC();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = 0.5;
    audio.master.connect(audio.ctx.destination);
    // Engine: two detuned saws through a low-pass, gain follows throttle.
    audio.engineOsc = audio.ctx.createOscillator();
    audio.engineOsc.type = 'sawtooth';
    audio.engineOsc.frequency.value = 55;
    audio.engineOsc2 = audio.ctx.createOscillator();
    audio.engineOsc2.type = 'square';
    audio.engineOsc2.frequency.value = 28;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    audio.engineGain = audio.ctx.createGain();
    audio.engineGain.gain.value = 0;
    audio.engineOsc.connect(filter);
    audio.engineOsc2.connect(filter);
    filter.connect(audio.engineGain);
    audio.engineGain.connect(audio.master);
    audio.engineOsc.start();
    audio.engineOsc2.start();
    audio.started = true;
  } catch {
    audio.started = false;
  }
}

export function setMuted(audio, muted) {
  audio.muted = muted;
  if (audio.master && audio.ctx) {
    audio.master.gain.value = muted ? 0 : 0.5;
  }
}

export function updateEngine(audio, speed, boosting, racing) {
  if (!audio.started || !audio.ctx) return;
  try {
    const t = audio.ctx.currentTime;
    const f = 52 + Math.abs(speed) * 0.22 + (boosting ? 40 : 0);
    audio.engineOsc.frequency.setTargetAtTime(f, t, 0.08);
    audio.engineOsc2.frequency.setTargetAtTime(f / 2, t, 0.08);
    const g = racing ? 0.05 + Math.min(0.09, Math.abs(speed) / 6000) : 0;
    audio.engineGain.gain.setTargetAtTime(audio.muted ? 0 : g, t, 0.1);
  } catch { /* audio is best-effort */ }
}

function tone(audio, freq, dur, type, vol, when = 0, slideTo = null) {
  if (!audio.started || !audio.ctx || audio.muted) return;
  try {
    const t0 = audio.ctx.currentTime + when;
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(audio.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch { /* best-effort */ }
}

function noiseBurst(audio, dur, vol, filterFreq) {
  if (!audio.started || !audio.ctx || audio.muted) return;
  try {
    const t0 = audio.ctx.currentTime;
    const len = Math.max(1, Math.floor(audio.ctx.sampleRate * dur));
    const buffer = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = audio.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const gain = audio.ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(audio.master);
    src.start(t0);
  } catch { /* best-effort */ }
}

export const sfx = {
  beep(audio, final) {
    tone(audio, final ? 880 : 440, final ? 0.5 : 0.16, 'sine', 0.25);
  },
  pickup(audio) {
    tone(audio, 660, 0.09, 'sine', 0.22);
    tone(audio, 990, 0.12, 'sine', 0.22, 0.08);
  },
  boost(audio) {
    noiseBurst(audio, 0.5, 0.35, 900);
    tone(audio, 180, 0.4, 'sawtooth', 0.12, 0, 720);
  },
  shell(audio) {
    tone(audio, 520, 0.12, 'square', 0.14, 0, 240);
  },
  hit(audio) {
    tone(audio, 160, 0.3, 'sine', 0.4, 0, 45);
    noiseBurst(audio, 0.18, 0.3, 300);
  },
  star(audio) {
    [523, 659, 784, 1047].forEach((f, i) => tone(audio, f, 0.14, 'triangle', 0.2, i * 0.07));
  },
  fanfare(audio) {
    [523, 659, 784, 1047, 1319].forEach((f, i) => tone(audio, f, 0.28, 'triangle', 0.25, i * 0.12));
  },
};
