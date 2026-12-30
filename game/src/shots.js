// Deterministic staged positions for screenshots (?shot=cover|aim|sweep|final).
// Each one arranges a real mid-match position through the world's own stone placement,
// so a screenshot is the game rendering itself, never a mock-up.

import { SHEET } from './config.js';

// A curved brush trail ending at the moving stone, as a swept draw leaves behind:
// swept ice is polished where the brooms have already been, behind the stone.
function layBrushTrail(state, team, endX = 918, endY = 402) {
  const startX = endX - 430;
  const startY = endY + 92;
  for (let i = 0; i <= 46; i += 1) {
    const t = i / 46;
    const x = startX + t * (endX - startX);
    const y = startY + t * (endY - startY) - Math.sin(t * Math.PI) * 24;
    state.brushTrail.push({
      x,
      y,
      angle: Math.atan2(endY - startY, endX - startX),
      alpha: 0.3 + t * 0.65,
      team,
    });
  }
}

function stageCover(world) {
  const { state } = world;
  world.startMatch();
  state.end = 3;
  state.scores = [3, 2];
  state.endScores = [{ team: 0, points: 2 }, { team: 1, points: 2 }];
  state.hammer = 0;
  state.turnTeam = 0;
  state.stones = [];
  state.deliveryIndex = 9;
  // Guards and a busy house: both colours counting, shot stone near the button.
  world._placeStone(0, 866, 286, 0.4);
  world._placeStone(1, 884, 448, -0.7);
  world._placeStone(0, 962, 306, 1.1);
  world._placeStone(1, 1044, 292, 2.2);
  world._placeStone(1, 1086, 408, -1.4);
  world._placeStone(0, 1004, 372, 0.2);
  world._placeStone(0, 1062, 452, 2.8);
  world._placeStone(1, 1032, 480, 0.9);
  const moving = world._placeStone(0, 918, 402, 0.5);
  moving.vx = 185;
  moving.vy = -34;
  moving.delivered = true;
  state.movingStoneId = moving.id;
  state.phase = 'moving';
  state.sweeping = true;
  layBrushTrail(state, 0);
  state.banner = '';
  state.bannerTimer = 0;
  state.message = 'Sweep! Hold mouse, Space or B while it slides.';
}

function stageAim(world) {
  const { state } = world;
  world.startMatch();
  state.end = 2;
  state.scores = [2, 0];
  state.endScores = [{ team: 0, points: 2 }];
  state.hammer = 1;
  state.stones = [];
  state.deliveryIndex = 5;
  world._placeStone(1, 872, 300, -0.5);
  world._placeStone(0, 986, 330, 0.8);
  world._placeStone(1, 1058, 420, 1.9);
  world._placeStone(0, 1096, 318, -2.1);
  const delivery = world._placeStone(0, SHEET.hackX, SHEET.centerY, 0.3);
  delivery.delivered = false;
  state.movingStoneId = delivery.id;
  state.turnTeam = 0;
  state.phase = 'aim';
  state.aim.angle = -0.018;
  state.aim.power = 71;
  state.aim.curl = 0.75;
  state.banner = '';
  state.bannerTimer = 0;
  layBrushTrail(state, 1, 952, 356);
  state.message = 'Aim with the mouse, Q/E for curl, hold mouse or Space for power.';
}

function stageSweep(world) {
  const { state } = world;
  world.startMatch();
  state.end = 4;
  state.scores = [4, 4];
  state.endScores = [{ team: 0, points: 2 }, { team: 1, points: 2 }, { team: 1, points: 2 }];
  state.hammer = 1;
  state.stones = [];
  state.deliveryIndex = 10;
  world._placeStone(0, 858, 262, 0.6);
  world._placeStone(1, 1008, 338, -0.3);
  world._placeStone(0, 1078, 402, 1.4);
  world._placeStone(1, 952, 452, 2.4);
  world._placeStone(0, 1120, 300, -1.2);
  const moving = world._placeStone(1, 700, 268, -0.4);
  moving.vx = 210;
  moving.vy = 26;
  state.movingStoneId = moving.id;
  state.turnTeam = 1;
  state.phase = 'moving';
  state.sweeping = true;
  layBrushTrail(state, 1, 700, 268);
  state.banner = '';
  state.bannerTimer = 0;
  state.message = 'AI stone away — watch the line.';
}

function stageFinal(world) {
  const { state } = world;
  world.startMatch();
  state.end = 4;
  state.scores = [6, 4];
  state.endScores = [
    { team: 0, points: 2 }, { team: 1, points: 2 },
    { team: 1, points: 2 }, { team: 0, points: 4 },
  ];
  state.hammer = 1;
  state.stones = [];
  state.deliveryIndex = 12;
  world._placeStone(0, 1006, 356, 0.3);
  world._placeStone(0, 968, 402, 1.2);
  world._placeStone(1, 1064, 316, -0.8);
  world._placeStone(1, 902, 300, 2.0);
  world._placeStone(0, 1102, 428, -1.7);
  state.stats.inHouse = [14, 11];
  state.stats.takeouts = [3, 2];
  layBrushTrail(state, 0, 1006, 356);
  state.phase = 'final';
  state.banner = '';
  state.bannerTimer = 0;
  state.message = 'Press R or click Play again.';
}

const STAGES = { cover: stageCover, aim: stageAim, sweep: stageSweep, final: stageFinal };

export function applyShot(world, name) {
  const stage = STAGES[name];
  if (!stage) return false;
  stage(world);
  return true;
}
