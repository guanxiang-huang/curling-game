// Button & Broom — shared constants: sheet geometry, teams, physics tuning, UI buttons.
// The whole game is drawn on a fixed 1280x720 logical canvas and scaled to fit the window,
// so every coordinate in the code is in that space.

export const VIEW = { width: 1280, height: 720 };

// The sheet, seen from above: delivery hack on the left, house on the right.
export const SHEET = {
  left: 56,
  right: 1224,
  top: 104,
  bottom: 616,
  centerY: 360,
  hackX: 178, // where a stone is delivered from
  hogX: 812, // far hog line: a stone that stops short of it is removed
  teeX: 1012, // centre of the house
  backX: 1160, // back line, behind the house
};
export const HOUSE = { cx: SHEET.teeX, cy: SHEET.centerY, radius: 148 };
export const STONE_RADIUS = 21;

export const MATCH = {
  ends: 4, // a short club match
  stonesPerEnd: 6, // per team, alternating deliveries
  freeGuardDeliveries: 4, // guards are protected for the first four stones of an end
};

export const TEAMS = [
  { id: 0, name: 'YOU', short: 'You', color: '#d7263d', dark: '#8f1224', light: '#ff7a8a' },
  { id: 1, name: 'AI', short: 'AI', color: '#1d6fd1', dark: '#0f3f7d', light: '#7db8f2' },
];

export const PHYSICS = {
  friction: 148, // px/s^2 of sliding deceleration on unswept ice
  sweepFrictionScale: 0.52, // sweeping in front of a stone cuts friction roughly in half
  sweepCurlScale: 0.42, // ...and straightens its path
  curlAccel: 26, // lateral px/s^2 at full handle turn, scaled by speed
  restitution: 0.94, // stone-on-stone elasticity
  stopSpeed: 7, // below this a stone is treated as at rest
  minThrowSpeed: 250, // power 15
  maxThrowSpeed: 605, // power 100: enough for a firm takeout through the house
  minPower: 15,
  maxPower: 100,
};

export const AIM = {
  maxAngle: 0.34, // radians either side of straight down the sheet
  chargeSeconds: 1.35, // hold time from minimum to maximum power
  defaultPower: 70, // a draw that finishes near the button
  defaultCurl: 0.5,
  curlStep: 0.25, // one Q/E press or wheel notch of handle turn
  angleStep: 0.012, // one A/D press of fine aim
};

// Clickable canvas buttons (top-right cluster plus the big centre button on overlays).
export const BUTTONS = {
  pause: { x: 1052, y: 18, w: 62, h: 34, label: 'Pause' },
  mute: { x: 1122, y: 18, w: 62, h: 34, label: 'Sound' },
  restart: { x: 1192, y: 18, w: 72, h: 34, label: 'Restart' },
  centre: { x: 520, y: 492, w: 240, h: 54, label: 'Play' },
};

export function powerToSpeed(power) {
  const t = (power - PHYSICS.minPower) / (PHYSICS.maxPower - PHYSICS.minPower);
  return PHYSICS.minThrowSpeed + t * (PHYSICS.maxThrowSpeed - PHYSICS.minThrowSpeed);
}

export function speedToPower(speed) {
  const t = (speed - PHYSICS.minThrowSpeed) / (PHYSICS.maxThrowSpeed - PHYSICS.minThrowSpeed);
  const power = PHYSICS.minPower + t * (PHYSICS.maxPower - PHYSICS.minPower);
  return Math.min(PHYSICS.maxPower, Math.max(PHYSICS.minPower, power));
}
