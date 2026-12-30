// Match state and turn flow: ends, hammer, alternating deliveries, sweeping, the
// brush trail, hog-line and free-guard rules, end scoring and the final result.
// Rendering and input live elsewhere; this module only advances the game.

import { AIM, HOUSE, MATCH, SHEET, TEAMS, powerToSpeed } from './config.js';
import { anyMoving, isGuard, makeStone, outOfPlay, scoreEnd, stepStones, stoneSpeed } from './physics.js';
import { aiWantsSweep, planAiShot } from './ai.js';

export function createWorld(rng) {
  const state = {
    phase: 'title', // title | aim | aiAim | moving | endSummary | final
    paused: false,
    end: 1,
    scores: [0, 0],
    endScores: [], // per end: { team, points }
    hammer: 0, // team with last stone; the player starts with it
    stones: [],
    deliveryIndex: 0, // stones delivered this end, both teams
    turnTeam: 1,
    aim: { angle: 0, power: AIM.defaultPower, curl: AIM.defaultCurl, charging: false, chargePower: AIM.defaultPower },
    aiPlan: null,
    aiTimer: 0,
    movingStoneId: -1,
    sweeping: false,
    brushTrail: [], // { x, y, angle, alpha, team } swept-ice marks
    banner: '',
    bannerSub: '',
    bannerTimer: 0,
    summaryTimer: 0,
    lastEndResult: null,
    countingIds: [],
    stats: { takeouts: [0, 0], inHouse: [0, 0], removed: [0, 0] },
    events: [], // sound cues drained by main each frame
    time: 0,
    message: 'Click Play, or press Enter.',
  };

  let nextStoneId = 1;
  let guardSnapshot = [];
  let shooterId = -1;
  let sweepTrailTimer = 0;
  let settleTimer = 0;

  function deliveriesLeft() {
    return MATCH.stonesPerEnd * 2 - state.deliveryIndex;
  }

  function stonesLeftFor(team) {
    const delivered = state.stones.filter((s) => s.team === team && s.delivered).length;
    return MATCH.stonesPerEnd - delivered;
  }

  function setBanner(text, sub, seconds = 2.2) {
    state.banner = text;
    state.bannerSub = sub || '';
    state.bannerTimer = seconds;
  }

  function placeDeliveryStone(team) {
    const stone = makeStone(nextStoneId, team, SHEET.hackX, SHEET.centerY);
    nextStoneId += 1;
    state.stones.push(stone);
    return stone;
  }

  function beginEnd() {
    state.stones = [];
    state.deliveryIndex = 0;
    state.countingIds = [];
    state.brushTrail = [];
    state.turnTeam = 1 - state.hammer; // hammer team throws last
    startTurn();
    setBanner(`End ${state.end} of ${MATCH.ends}`,
      `${TEAMS[state.hammer].short} ${state.hammer === 0 ? 'have' : 'has'} the hammer (last stone).`, 2.4);
  }

  function startMatch() {
    state.scores = [0, 0];
    state.endScores = [];
    state.end = 1;
    state.hammer = 0;
    state.stats = { takeouts: [0, 0], inHouse: [0, 0], removed: [0, 0] };
    state.paused = false;
    beginEnd();
  }

  function startTurn() {
    if (deliveriesLeft() <= 0) {
      finishEnd();
      return;
    }
    const stone = placeDeliveryStone(state.turnTeam);
    state.movingStoneId = stone.id;
    state.sweeping = false;
    if (state.turnTeam === 0) {
      state.phase = 'aim';
      state.aim.angle = 0;
      state.aim.power = AIM.defaultPower;
      state.aim.charging = false;
      state.message = 'Aim with the mouse, Q/E for curl, hold mouse or Space for power.';
    } else {
      state.phase = 'aiAim';
      state.aiTimer = 1.15;
      state.aiPlan = planAiShot({ stones: state.stones, deliveriesLeft: deliveriesLeft() }, rng);
      state.message = `AI is lining up a ${state.aiPlan.label}…`;
    }
  }

  function throwCurrent(angle, power, curl) {
    const stone = state.stones.find((s) => s.id === state.movingStoneId);
    if (!stone || stone.delivered) return false;
    // Free-guard rule snapshot: opponent guards are protected early in the end.
    guardSnapshot = [];
    if (state.deliveryIndex < MATCH.freeGuardDeliveries) {
      for (const other of state.stones) {
        if (other.team !== stone.team && isGuard(other)) {
          guardSnapshot.push({ id: other.id, x: other.x, y: other.y, angle: other.angle });
        }
      }
    }
    shooterId = stone.id;
    const speed = powerToSpeed(power);
    stone.vx = Math.cos(angle) * speed;
    stone.vy = Math.sin(angle) * speed;
    stone.spin = curl;
    stone.angle = angle + (curl >= 0 ? 0.6 : -0.6);
    stone.delivered = true;
    state.deliveryIndex += 1;
    state.phase = 'moving';
    settleTimer = 0;
    state.events.push({ type: 'whoosh' });
    state.message = stone.team === 0
      ? 'Sweep! Hold mouse, Space or B while it slides.'
      : 'AI stone away — watch the line.';
    return true;
  }

  function addBrushMark(stone) {
    const speed = stoneSpeed(stone);
    if (speed < 20) return;
    const dirX = stone.vx / speed;
    const dirY = stone.vy / speed;
    // Two broom heads working just in front of the stone, alternating sides.
    const side = Math.sin(state.time * 26) > 0 ? 1 : -1;
    state.brushTrail.push({
      x: stone.x + dirX * 34 - dirY * side * 13,
      y: stone.y + dirY * 34 + dirX * side * 13,
      angle: Math.atan2(dirY, dirX),
      alpha: 0.85,
      team: stone.team,
    });
    if (state.brushTrail.length > 1100) state.brushTrail.splice(0, state.brushTrail.length - 1100);
  }

  function removeStone(stone, why) {
    if (!stone.active) return;
    stone.active = false;
    stone.vx = 0;
    stone.vy = 0;
    state.stats.removed[stone.team] += 1;
    if (why) state.events.push({ type: 'thud' });
  }

  function settleDelivery() {
    const shooter = state.stones.find((s) => s.id === shooterId);
    // Stones that left the sheet are out of play.
    for (const stone of state.stones) {
      if (stone.active && stone.delivered && outOfPlay(stone)) {
        if (shooter && stone.team !== shooter.team) state.stats.takeouts[shooter.team] += 1;
        removeStone(stone, true);
      }
    }
    // Free-guard rule: a protected guard knocked out is restored, shooter removed.
    let restored = false;
    for (const snap of guardSnapshot) {
      const guard = state.stones.find((s) => s.id === snap.id);
      if (guard && !guard.active) {
        guard.active = true;
        guard.x = snap.x;
        guard.y = snap.y;
        guard.angle = snap.angle;
        guard.vx = 0;
        guard.vy = 0;
        restored = true;
      }
    }
    if (restored && shooter) {
      removeStone(shooter, true);
      setBanner('Free-guard rule', 'Protected guard restored; the shooter is removed.', 2.6);
    } else if (shooter && shooter.active && shooter.x < SHEET.hogX) {
      // Hog-line rule: a delivery that stops short of the far hog line comes off.
      removeStone(shooter, true);
      setBanner('Hog line', 'The stone stopped short and is removed.', 2.2);
    }
    guardSnapshot = [];
    state.sweeping = false;
    state.turnTeam = 1 - state.turnTeam;
    startTurn();
  }

  function finishEnd() {
    const result = scoreEnd(state.stones);
    state.lastEndResult = result;
    state.countingIds = result.countingIds;
    state.endScores.push({ team: result.team, points: result.points });
    for (const stone of state.stones) {
      if (stone.active && Math.hypot(stone.x - HOUSE.cx, stone.y - HOUSE.cy) <= HOUSE.radius) {
        state.stats.inHouse[stone.team] += 1;
      }
    }
    if (result.team >= 0) {
      state.scores[result.team] += result.points;
      // Scoring team gives up the hammer; a blank end keeps it where it was.
      state.hammer = 1 - result.team;
      setBanner(
        `${TEAMS[result.team].short} score${result.team === 0 ? '' : 's'} ${result.points}`,
        `End ${state.end} done. Hammer passes to ${TEAMS[state.hammer].short}.`, 3.4);
      state.events.push({ type: 'chime', good: result.team === 0 });
    } else {
      setBanner('Blank end', `No stone in the house. ${TEAMS[state.hammer].short} keep${state.hammer === 0 ? '' : 's'} the hammer.`, 3.4);
      state.events.push({ type: 'chime', good: false });
    }
    state.phase = 'endSummary';
    state.summaryTimer = 3.6;
    state.message = 'Click or press Enter for the next end.';
  }

  function advanceFromSummary() {
    if (state.end >= MATCH.ends) {
      state.phase = 'final';
      const [you, ai] = state.scores;
      state.message = you === ai ? 'A tied match. Press R to play again.' : 'Press R or click Play again.';
      setBanner(you > ai ? 'You win the match' : ai > you ? 'AI wins the match' : 'Match tied',
        `Final score ${you} – ${ai} over ${MATCH.ends} ends.`, 5);
    } else {
      state.end += 1;
      beginEnd();
    }
  }

  function update(dt) {
    if (state.paused) return;
    state.time += dt;
    if (state.bannerTimer > 0) state.bannerTimer -= dt;
    // Brush marks fade slowly, like swept ice frosting over.
    for (const mark of state.brushTrail) mark.alpha = Math.max(0, mark.alpha - dt * 0.045);
    state.brushTrail = state.brushTrail.filter((m) => m.alpha > 0.02);

    if (state.phase === 'aiAim') {
      state.aiTimer -= dt;
      if (state.aiTimer <= 0 && state.aiPlan) {
        throwCurrent(state.aiPlan.angle, state.aiPlan.power, state.aiPlan.curl);
      }
      return;
    }
    if (state.phase === 'endSummary') {
      state.summaryTimer -= dt;
      if (state.summaryTimer <= 0) advanceFromSummary();
      return;
    }
    if (state.phase !== 'moving') return;

    const moving = state.stones.find((s) => s.id === state.movingStoneId);
    // The AI sweeps its own stone when it is dying short; the player sweeps by input.
    if (moving && moving.team === 1) state.sweeping = aiWantsSweep(moving);
    const sweptId = state.sweeping && moving ? moving.id : -1;

    // Fixed substeps keep collisions stable at high takeout weight.
    const substeps = 4;
    for (let i = 0; i < substeps; i += 1) {
      const events = stepStones(state.stones, dt / substeps, sweptId);
      for (const event of events) state.events.push(event);
    }
    if (state.sweeping && moving && moving.active) {
      sweepTrailTimer -= dt;
      if (sweepTrailTimer <= 0) {
        addBrushMark(moving);
        sweepTrailTimer = 0.035;
        state.events.push({ type: 'sweep' });
      }
    }
    if (!anyMoving(state.stones)) {
      settleTimer += dt;
      if (settleTimer > 0.45) settleDelivery();
    } else {
      settleTimer = 0;
    }
  }

  return {
    state,
    startMatch,
    throwCurrent,
    update,
    advanceFromSummary,
    deliveriesLeft,
    stonesLeftFor,
    setBanner,
    // Test and screenshot hooks: stage a position without playing to it.
    _placeStone(team, x, y, angle = 0) {
      const stone = makeStone(nextStoneId, team, x, y);
      nextStoneId += 1;
      stone.delivered = true;
      stone.angle = angle;
      state.stones.push(stone);
      return stone;
    },
    _nextId() { return nextStoneId; },
  };
}
