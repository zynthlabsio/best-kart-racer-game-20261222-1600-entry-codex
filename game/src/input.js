// EMBER KART GP — input.js
// Keyboard state for the player: arrows/WASD drive, Shift or Space drifts
// (Space also uses the held item when not drifting — E does the same),
// R restarts, M mutes, Enter starts. Touch: the on-screen buttons in
// index.html call the same handlers, so mouse/touch players can play too.

export function makeInput() {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    drift: false,
    useItem: false, // edge-triggered: consumed by the race step
    useItemQueued: false,
    restart: false,
    restartQueued: false,
    start: false,
    startQueued: false,
    mute: false,
    muteQueued: false,
  };
}

const KEYMAP = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ShiftLeft: 'drift',
  ShiftRight: 'drift',
  Space: 'drift',
};

export function attachInput(input, onFirstGesture) {
  let gestured = false;
  const gesture = () => {
    if (!gestured) {
      gestured = true;
      onFirstGesture();
    }
  };
  window.addEventListener('keydown', (e) => {
    gesture();
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    const field = KEYMAP[e.code];
    if (field) input[field] = true;
    if (e.code === 'KeyE' && !e.repeat) input.useItemQueued = true;
    if (e.code === 'Space' && !e.repeat) input.useItemQueued = true;
    if (e.code === 'KeyR' && !e.repeat) input.restartQueued = true;
    if (e.code === 'Enter' && !e.repeat) input.startQueued = true;
    if (e.code === 'KeyM' && !e.repeat) input.muteQueued = true;
  });
  window.addEventListener('keyup', (e) => {
    const field = KEYMAP[e.code];
    if (field) input[field] = false;
  });
  window.addEventListener('blur', () => {
    input.up = input.down = input.left = input.right = input.drift = false;
  });
  window.addEventListener('pointerdown', gesture, { once: false });
}

// Copy edge-triggered queues into one-shot flags the race step consumes.
export function consumeQueues(input) {
  input.useItem = input.useItemQueued;
  input.useItemQueued = false;
  input.restart = input.restartQueued;
  input.restartQueued = false;
  input.start = input.startQueued;
  input.startQueued = false;
  input.mute = input.muteQueued;
  input.muteQueued = false;
}

// Apply the held keys to the player kart's controls for this step.
export function applyPlayerControls(kart, input) {
  kart.throttle = input.up ? 1 : input.down ? -1 : 0;
  kart.steer = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  const wasDrifting = kart.drifting;
  kart.drifting = input.drift && Math.abs(kart.speed) > 90 && kart.spinTime <= 0;
  if (kart.drifting && !wasDrifting) kart.driftDir = kart.steer !== 0 ? kart.steer : 1;
  if (!kart.drifting && wasDrifting) {
    // Released a drift: a full charge pays out as a mini-turbo.
    if (kart.driftCharge >= 0.55) kart.boostTime = Math.max(kart.boostTime, 1.1);
    kart.driftCharge = 0;
  }
  if (!kart.drifting) kart.driftCharge = 0;
}
