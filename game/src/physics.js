// Stone physics on the sheet: sliding friction, handle-turn curl, elastic stone-on-stone
// collisions, and the house-scoring count. Pure functions over plain stone objects so the
// same step can drive the live game, the aim prediction and the AI's shot planning.

import { HOUSE, PHYSICS, SHEET, STONE_RADIUS } from './config.js';

export function makeStone(id, team, x, y) {
  return {
    id, team, x, y,
    vx: 0, vy: 0,
    spin: 0, // -1..1 handle turn; the sign bends the stone's path sideways
    angle: 0, // handle orientation, for drawing
    active: true, // false once removed from play
    delivered: false,
  };
}

export function stoneSpeed(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

export function anyMoving(stones) {
  return stones.some((s) => s.active && stoneSpeed(s) > PHYSICS.stopSpeed);
}

export function distanceToButton(stone) {
  return Math.hypot(stone.x - HOUSE.cx, stone.y - HOUSE.cy);
}

export function inHouse(stone) {
  return stone.active && distanceToButton(stone) <= HOUSE.radius;
}

// A guard sits between the hog line and the tee, outside the house.
export function isGuard(stone) {
  return stone.active && stone.x > SHEET.hogX && stone.x < SHEET.teeX && !inHouse(stone);
}

export function outOfPlay(stone) {
  return stone.x > SHEET.right - 6
    || stone.y < SHEET.top + 8
    || stone.y > SHEET.bottom - 8
    || stone.x < SHEET.left - 30;
}

/**
 * Advance every stone by dt seconds. `sweptId` is the stone being swept in front of
 * (or -1): it slides farther and straighter. Returns collision events for sound.
 */
export function stepStones(stones, dt, sweptId) {
  const events = [];
  for (const stone of stones) {
    if (!stone.active) continue;
    const speed = stoneSpeed(stone);
    if (speed <= 0) continue;
    const swept = stone.id === sweptId;
    const friction = PHYSICS.friction * (swept ? PHYSICS.sweepFrictionScale : 1);
    // Curl: a lateral acceleration across the direction of travel, stronger while the
    // stone is quick and fading as it dies, which is what makes the late bend visible.
    const curlScale = swept ? PHYSICS.sweepCurlScale : 1;
    const curl = stone.spin * PHYSICS.curlAccel * curlScale * Math.min(1, speed / 340);
    const px = -stone.vy / speed;
    const py = stone.vx / speed;
    stone.vx += px * curl * dt;
    stone.vy += py * curl * dt;
    const newSpeed = Math.max(0, stoneSpeed(stone) - friction * dt);
    if (newSpeed <= PHYSICS.stopSpeed && speed - friction * dt <= PHYSICS.stopSpeed) {
      // Let it creep to a natural stop rather than freezing mid-slide.
      if (newSpeed < 1.5) {
        stone.vx = 0;
        stone.vy = 0;
      } else {
        const k = newSpeed / stoneSpeed(stone);
        stone.vx *= k;
        stone.vy *= k;
      }
    } else {
      const k = newSpeed / stoneSpeed(stone);
      stone.vx *= k;
      stone.vy *= k;
    }
    stone.x += stone.vx * dt;
    stone.y += stone.vy * dt;
    stone.angle += stone.spin * dt * 1.9;
    // Swept ice also preserves the handle turn a little longer.
    stone.spin *= Math.max(0, 1 - (swept ? 0.09 : 0.16) * dt);
  }

  // Elastic collisions between equal granite masses, with a little energy lost.
  const diameter = STONE_RADIUS * 2;
  for (let i = 0; i < stones.length; i += 1) {
    const a = stones[i];
    if (!a.active) continue;
    for (let j = i + 1; j < stones.length; j += 1) {
      const b = stones[j];
      if (!b.active) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist === 0 || dist >= diameter) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      // Separate the overlap so stones never interpenetrate on screen.
      const overlap = (diameter - dist) / 2;
      a.x -= nx * overlap;
      a.y -= ny * overlap;
      b.x += nx * overlap;
      b.y += ny * overlap;
      const rvx = b.vx - a.vx;
      const rvy = b.vy - a.vy;
      const closing = rvx * nx + rvy * ny;
      if (closing >= 0) continue; // already parting
      const impulse = -(1 + PHYSICS.restitution) * closing / 2;
      a.vx -= impulse * nx;
      a.vy -= impulse * ny;
      b.vx += impulse * nx;
      b.vy += impulse * ny;
      // A glancing hit passes some handle turn across.
      const spinShare = (a.spin - b.spin) * 0.18;
      a.spin -= spinShare;
      b.spin += spinShare;
      events.push({ type: 'collision', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, strength: Math.min(1, -closing / 260) });
    }
  }
  return events;
}

/**
 * Score an end the curling way: only the team with the stone closest to the button
 * scores, one point for each of its stones nearer than the opponent's best.
 * Returns { team, points, countingIds } with team -1 for a blank end.
 */
export function scoreEnd(stones) {
  const inPlay = stones.filter(inHouse)
    .map((s) => ({ stone: s, dist: distanceToButton(s) }))
    .sort((p, q) => p.dist - q.dist);
  if (inPlay.length === 0) return { team: -1, points: 0, countingIds: [] };
  const scoringTeam = inPlay[0].stone.team;
  const opponentBest = inPlay.find((entry) => entry.stone.team !== scoringTeam);
  const counting = inPlay.filter((entry) => entry.stone.team === scoringTeam
    && (!opponentBest || entry.dist < opponentBest.dist));
  return { team: scoringTeam, points: counting.length, countingIds: counting.map((e) => e.stone.id) };
}

export function closestStone(stones, team) {
  let best = null;
  for (const stone of stones) {
    if (stone.team !== team || !inHouse(stone)) continue;
    const dist = distanceToButton(stone);
    if (!best || dist < best.dist) best = { stone, dist };
  }
  return best;
}
