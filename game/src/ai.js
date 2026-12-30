// The AI skip: reads the house, picks a shot (draw, guard, freeze or takeout), then
// converts the target into angle, power and handle turn with a little human error.
// It plans from the same friction model the physics uses, so its weight is honest.

import { HOUSE, PHYSICS, SHEET, speedToPower } from './config.js';
import { closestStone, distanceToButton, inHouse, isGuard } from './physics.js';
import { bellNoise } from './random.js';

const HACK = { x: SHEET.hackX, y: SHEET.centerY };

// Speed needed to travel `distance` and still be moving at `residual` on arrival.
function speedFor(distance, residual) {
  return Math.sqrt(2 * PHYSICS.friction * Math.max(0, distance) + residual * residual);
}

function shotTo(target, residual, curl, rng, label, errorScale = 1) {
  const dx = target.x - HACK.x;
  const dy = target.y - HACK.y;
  const distance = Math.hypot(dx, dy);
  // Aim off against the curl: the stone bends back toward the target line.
  const bend = curl * 30;
  const aimY = target.y - bend;
  const angle = Math.atan2(aimY - HACK.y, dx) + bellNoise(rng) * 0.0075 * errorScale;
  const power = speedToPower(speedFor(distance, residual)) + bellNoise(rng) * 1.7 * errorScale;
  return { angle, power, curl, label };
}

// Is there a stone parked on the line from the hack to this target?
function lineBlocked(stones, target, ignoreId) {
  for (const stone of stones) {
    if (!stone.active || stone.id === ignoreId) continue;
    if (stone.x < SHEET.hogX - 40 || stone.x > target.x - 30) continue;
    const t = (stone.x - HACK.x) / (target.x - HACK.x);
    const lineY = HACK.y + t * (target.y - HACK.y);
    if (Math.abs(stone.y - lineY) < 34) return stone;
  }
  return null;
}

/**
 * Plan the AI's delivery. `state` carries the stones and how many deliveries remain
 * in the end; `rng` supplies the aiming error. Returns { angle, power, curl, label }.
 */
export function planAiShot(state, rng) {
  const stones = state.stones;
  const mine = closestStone(stones, 1);
  const theirs = closestStone(stones, 0);
  const deliveriesLeft = state.deliveriesLeft;
  const curlTowardCentre = (y) => (y >= SHEET.centerY ? -0.55 : 0.55);

  // Opponent holds shot stone: remove it if the line is open, else draw around.
  if (theirs && (!mine || theirs.dist < mine.dist)) {
    const target = theirs.stone;
    const blocker = lineBlocked(stones, target, target.id);
    if (!blocker && rng() < 0.78) {
      return shotTo(target, 215, curlTowardCentre(target.y) * 0.4, rng, 'takeout');
    }
    if (!blocker) {
      // Freeze onto it: arrive gently and sit touching.
      const freeze = {
        x: Math.max(SHEET.hogX + 30, target.x - 44),
        y: target.y + (target.y > SHEET.centerY ? -8 : 8),
      };
      return shotTo(freeze, 26, curlTowardCentre(freeze.y), rng, 'freeze');
    }
    const draw = { x: HOUSE.cx - 18, y: SHEET.centerY + (target.y > SHEET.centerY ? -72 : 72) };
    return shotTo(draw, 24, curlTowardCentre(draw.y), rng, 'draw around');
  }

  // We hold shot with stones to spare: put a guard in front of it.
  if (mine && deliveriesLeft > 2 && rng() < 0.62) {
    const guardY = mine.stone.y + (mine.stone.y > SHEET.centerY ? 14 : -14);
    const guard = { x: SHEET.hogX + 52, y: guardY };
    if (!stones.some((s) => s.active && Math.hypot(s.x - guard.x, s.y - guard.y) < 52)) {
      return shotTo(guard, 16, curlTowardCentre(guard.y), rng, 'guard');
    }
  }

  // Otherwise draw toward the button, offset so it does not crash into a parked stone.
  let target = { x: HOUSE.cx + (rng() - 0.5) * 36, y: SHEET.centerY + (rng() - 0.5) * 92 };
  for (const stone of stones) {
    if (!stone.active) continue;
    if (Math.hypot(stone.x - target.x, stone.y - target.y) < 56) {
      target = { x: target.x - 10, y: target.y + (target.y > SHEET.centerY ? 62 : -62) };
    }
  }
  return shotTo(target, 22, curlTowardCentre(target.y), rng, 'draw');
}

// Whether the AI sweepers jump on this stone: keen when it is dying short of the house.
export function aiWantsSweep(stone) {
  if (!stone || !stone.active) return false;
  const speed = Math.hypot(stone.vx, stone.vy);
  const shortOfHouse = stone.x > SHEET.hogX - 190 && !inHouse(stone) && distanceToButton(stone) > HOUSE.radius;
  return shortOfHouse && speed > 40 && speed < 240;
}

export { isGuard };
