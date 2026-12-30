// All drawing: the arena, pebbled ice sheet, house rings, granite stones with coloured
// handles, brush trail and brooms, aim line with predicted curl, and the HUD carrying
// end, hammer, score and stones remaining. Canvas 2D only, no image assets.

import { BUTTONS, HOUSE, MATCH, SHEET, STONE_RADIUS, TEAMS, VIEW } from './config.js';
import { makeRng } from './random.js';

const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';

// Deterministic pebble speckle for the ice, generated once.
const pebbles = (() => {
  const rng = makeRng(987654);
  const dots = [];
  for (let i = 0; i < 2600; i += 1) {
    dots.push({
      x: SHEET.left + rng() * (SHEET.right - SHEET.left),
      y: SHEET.top + rng() * (SHEET.bottom - SHEET.top),
      r: 0.6 + rng() * 1.5,
      a: 0.04 + rng() * 0.1,
    });
  }
  return dots;
})();

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawArena(ctx) {
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  bg.addColorStop(0, '#0d1b2e');
  bg.addColorStop(0.55, '#12283f');
  bg.addColorStop(1, '#0a1626');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Crowd glow dots in the dark stands.
  const rng = makeRng(4242);
  for (let i = 0; i < 340; i += 1) {
    const x = rng() * VIEW.width;
    const y = rng() < 0.5 ? rng() * 84 : 640 + rng() * 70;
    ctx.fillStyle = `rgba(190,215,245,${0.05 + rng() * 0.13})`;
    ctx.beginPath();
    ctx.arc(x, y, 1.4 + rng() * 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSheet(ctx) {
  // Boards around the ice.
  ctx.fillStyle = '#274b6d';
  roundRect(ctx, SHEET.left - 14, SHEET.top - 14, SHEET.right - SHEET.left + 28, SHEET.bottom - SHEET.top + 28, 18);
  ctx.fill();
  ctx.fillStyle = '#1b3a57';
  roundRect(ctx, SHEET.left - 6, SHEET.top - 6, SHEET.right - SHEET.left + 12, SHEET.bottom - SHEET.top + 12, 12);
  ctx.fill();

  // Ice with a soft lengthwise sheen.
  const ice = ctx.createLinearGradient(SHEET.left, 0, SHEET.right, 0);
  ice.addColorStop(0, '#dceef8');
  ice.addColorStop(0.45, '#eef7fc');
  ice.addColorStop(1, '#d4e9f5');
  ctx.fillStyle = ice;
  ctx.fillRect(SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top);
  for (const dot of pebbles) {
    ctx.fillStyle = `rgba(120,165,200,${dot.a})`;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Faint skate scuffs along the middle.
  ctx.strokeStyle = 'rgba(150,185,215,0.18)';
  ctx.lineWidth = 7;
  for (const offset of [-120, -46, 58, 132]) {
    ctx.beginPath();
    ctx.moveTo(SHEET.left + 30, SHEET.centerY + offset);
    ctx.bezierCurveTo(420, SHEET.centerY + offset - 16, 760, SHEET.centerY + offset + 14, SHEET.right - 40, SHEET.centerY + offset - 6);
    ctx.stroke();
  }

  // House rings: blue 12-foot, white, red 4-foot, white button.
  const rings = [
    [HOUSE.radius, '#2b6cb0'],
    [HOUSE.radius * 0.68, '#f4f9fc'],
    [HOUSE.radius * 0.38, '#c53030'],
    [HOUSE.radius * 0.13, '#f7fafc'],
  ];
  for (const [radius, colour] of rings) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(HOUSE.cx, HOUSE.cy, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(30,60,90,0.35)';
  ctx.lineWidth = 1.5;
  for (const [radius] of rings) {
    ctx.beginPath();
    ctx.arc(HOUSE.cx, HOUSE.cy, radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Sheet lines: centre, hog, tee, back, and the hack.
  ctx.strokeStyle = 'rgba(43,90,140,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(SHEET.left, SHEET.centerY);
  ctx.lineTo(SHEET.right, SHEET.centerY);
  ctx.stroke();
  ctx.strokeStyle = '#c53030';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(SHEET.hogX, SHEET.top);
  ctx.lineTo(SHEET.hogX, SHEET.bottom);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(43,90,140,0.7)';
  ctx.lineWidth = 3;
  for (const x of [SHEET.teeX, SHEET.backX]) {
    ctx.beginPath();
    ctx.moveTo(x, SHEET.top);
    ctx.lineTo(x, SHEET.bottom);
    ctx.stroke();
  }
  // Hack: two footholds the delivery starts from.
  ctx.fillStyle = '#33475e';
  roundRect(ctx, SHEET.hackX - 26, SHEET.centerY - 34, 16, 26, 4);
  ctx.fill();
  roundRect(ctx, SHEET.hackX - 26, SHEET.centerY + 8, 16, 26, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(30,60,90,0.75)';
  ctx.font = `600 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('HOG LINE', SHEET.hogX, SHEET.top + 20);
  ctx.fillText('THE HOUSE', HOUSE.cx, SHEET.top + 20);
  ctx.fillText('HACK', SHEET.hackX - 4, SHEET.centerY + 64);
  // Near hog line the delivery must cross, and club lettering on the boards.
  ctx.strokeStyle = 'rgba(197,48,48,0.5)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(SHEET.hackX + 150, SHEET.top);
  ctx.lineTo(SHEET.hackX + 150, SHEET.bottom);
  ctx.stroke();
  ctx.fillStyle = 'rgba(190,220,245,0.85)';
  ctx.font = `700 11.5px ${FONT}`;
  for (const bx of [300, 640, 980]) {
    ctx.fillText('BUTTON & BROOM CURLING CLUB', bx, SHEET.top - 3);
    ctx.fillText('BUTTON & BROOM CURLING CLUB', bx, SHEET.bottom + 11);
  }
}

function drawBrushTrail(ctx, state) {
  for (const mark of state.brushTrail) {
    ctx.save();
    ctx.translate(mark.x, mark.y);
    ctx.rotate(mark.angle);
    // Swept ice reads as a brighter, polished band with bristle streaks.
    const grad = ctx.createLinearGradient(-26, 0, 26, 0);
    const team = TEAMS[mark.team];
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.5, `rgba(255,255,255,${0.5 * mark.alpha})`);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    roundRect(ctx, -28, -15, 56, 30, 14);
    ctx.fill();
    ctx.strokeStyle = team.color;
    ctx.globalAlpha = 0.28 * mark.alpha;
    ctx.lineWidth = 2;
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.moveTo(-22, i * 6);
      ctx.lineTo(22, i * 6 + (i % 2 ? 3 : -3));
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawBroom(ctx, x, y, angle, team) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  // Handle angling away, brush head flat on the ice.
  ctx.strokeStyle = '#8a5a2b';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-34, -30);
  ctx.stroke();
  ctx.fillStyle = TEAMS[team].color;
  roundRect(ctx, -9, -24, 18, 48, 6);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = -3; i <= 3; i += 1) ctx.fillRect(6, i * 6 - 1, 7, 2.4);
  ctx.restore();
}

function drawStone(ctx, stone, counting, isMoving) {
  if (!stone.active) return;
  const team = TEAMS[stone.team];
  // Soft shadow offset down-right.
  ctx.fillStyle = 'rgba(25,50,80,0.30)';
  ctx.beginPath();
  ctx.ellipse(stone.x + 4, stone.y + 6, STONE_RADIUS, STONE_RADIUS * 0.92, 0, 0, Math.PI * 2);
  ctx.fill();
  if (counting) {
    ctx.strokeStyle = '#f6c453';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, STONE_RADIUS + 6, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Granite body.
  const body = ctx.createRadialGradient(stone.x - 7, stone.y - 8, 3, stone.x, stone.y, STONE_RADIUS);
  body.addColorStop(0, '#aeb9c2');
  body.addColorStop(0.55, '#77828d');
  body.addColorStop(1, '#4c565f');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, STONE_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,40,50,0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Running band highlight.
  ctx.strokeStyle = 'rgba(230,240,248,0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, STONE_RADIUS - 4, Math.PI * 0.9, Math.PI * 1.55);
  ctx.stroke();
  // Coloured top plate and handle, rotated by the stone's turn.
  ctx.save();
  ctx.translate(stone.x, stone.y);
  ctx.rotate(stone.angle);
  const plate = ctx.createRadialGradient(-4, -5, 2, 0, 0, 14);
  plate.addColorStop(0, team.light);
  plate.addColorStop(0.6, team.color);
  plate.addColorStop(1, team.dark);
  ctx.fillStyle = plate;
  ctx.beginPath();
  ctx.arc(0, 0, 13.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // Handle: a bar across the plate with two posts.
  ctx.fillStyle = team.dark;
  roundRect(ctx, -11, -3.4, 22, 6.8, 3.4);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  roundRect(ctx, -11, -3.4, 22, 2.6, 1.3);
  ctx.fill();
  ctx.restore();
  // Specular glint.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.ellipse(stone.x - 8, stone.y - 10, 4.6, 2.8, -0.6, 0, Math.PI * 2);
  ctx.fill();
  if (isMoving) {
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, STONE_RADIUS + 3.5, 0, Math.PI * 2);
    ctx.stroke();
  }
}

// Dotted prediction of the delivery, bending with the chosen curl.
function drawAim(ctx, state, world) {
  const stone = state.stones.find((s) => s.id === state.movingStoneId);
  if (!stone) return;
  const isAi = state.phase === 'aiAim' && state.aiPlan;
  const angle = isAi ? state.aiPlan.angle : state.aim.angle;
  const curl = isAi ? state.aiPlan.curl : state.aim.curl;
  const power = isAi ? state.aiPlan.power
    : state.aim.charging ? state.aim.chargePower : state.aim.power;
  let x = stone.x;
  let y = stone.y;
  let vx = Math.cos(angle);
  let vy = Math.sin(angle);
  const step = 26;
  ctx.fillStyle = isAi ? 'rgba(29,111,209,0.75)' : 'rgba(215,38,61,0.8)';
  for (let i = 0; i < 34; i += 1) {
    const bend = curl * 0.00016 * (0.55 + i / 30);
    const px = -vy;
    const py = vx;
    vx += px * bend * step;
    vy += py * bend * step;
    const len = Math.hypot(vx, vy);
    vx /= len;
    vy /= len;
    x += vx * step;
    y += vy * step;
    if (x > SHEET.right - 10 || y < SHEET.top + 8 || y > SHEET.bottom - 8) break;
    if (i % 2 === 0) {
      ctx.beginPath();
      ctx.arc(x, y, Math.max(2, 4.6 - i * 0.09), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Broom target marker at the end of the line.
  ctx.strokeStyle = isAi ? '#1d6fd1' : '#d7263d';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, 13, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 18, y);
  ctx.lineTo(x - 6, y);
  ctx.moveTo(x + 6, y);
  ctx.lineTo(x + 18, y);
  ctx.stroke();
  void power;
  void world;
}

function drawHammerIcon(ctx, x, y, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.5);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#c98a3d';
  roundRect(ctx, -2.5, -2, 5, 20, 2);
  ctx.fill();
  ctx.fillStyle = '#5b6b7a';
  roundRect(ctx, -11, -11, 22, 10, 3);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  roundRect(ctx, -11, -11, 22, 3.4, 1.7);
  ctx.fill();
  ctx.restore();
}

function drawButton(ctx, button, label, active) {
  ctx.fillStyle = active ? '#2b6cb0' : 'rgba(23,48,74,0.92)';
  roundRect(ctx, button.x, button.y, button.w, button.h, 9);
  ctx.fill();
  ctx.strokeStyle = 'rgba(160,200,235,0.55)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#eaf4fc';
  ctx.font = `600 14px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, button.x + button.w / 2, button.y + button.h / 2 + 1);
  ctx.textBaseline = 'alphabetic';
}

function drawHud(ctx, state, world, ui) {
  // Title block.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f2f8fd';
  ctx.font = `800 30px ${FONT}`;
  ctx.fillText('Button & Broom', 34, 42);
  ctx.fillStyle = '#9fc3e2';
  ctx.font = `600 14px ${FONT}`;
  ctx.fillText('CURLING · 4 ENDS · 6 STONES EACH', 36, 64);

  // Scoreboard card: end, score, hammer.
  const cardX = 330;
  ctx.fillStyle = 'rgba(16,38,60,0.92)';
  roundRect(ctx, cardX, 14, 612, 72, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,190,230,0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9fc3e2';
  ctx.font = `700 13px ${FONT}`;
  ctx.fillText(`END ${Math.min(state.end, MATCH.ends)} / ${MATCH.ends}`, cardX + 66, 38);
  ctx.fillStyle = '#f2f8fd';
  ctx.font = `800 25px ${FONT}`;
  ctx.fillText(`${state.end}`, cardX + 66, 68);

  for (const team of TEAMS) {
    const cx = cardX + 218 + team.id * 222;
    ctx.fillStyle = team.color;
    ctx.beginPath();
    ctx.arc(cx - 58, 34, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#dbeaf6';
    ctx.font = `700 15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(team.name, cx - 42, 40);
    if (state.hammer === team.id) {
      drawHammerIcon(ctx, cx + 34, 27, 0.9);
      ctx.fillStyle = '#f6c453';
      ctx.font = `700 11px ${FONT}`;
      ctx.fillText('HAMMER', cx + 48, 37);
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 34px ${FONT}`;
    ctx.fillText(`${state.scores[team.id]}`, cx - 22, 76);
    // Stones remaining as pips, labelled so the card reads at a glance.
    ctx.fillStyle = '#7fa8c9';
    ctx.font = `600 10px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('STONES', cx + 8, 52);
    const left = world.stonesLeftFor(team.id);
    for (let i = 0; i < MATCH.stonesPerEnd; i += 1) {
      ctx.fillStyle = i < left ? team.color : 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.arc(cx + 12 + i * 15, 66, 5.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#7fa8c9';
  ctx.font = `700 15px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('SCORE', cardX + 140, 68);

  drawButton(ctx, BUTTONS.pause, state.paused ? 'Resume' : 'Pause', state.paused);
  drawButton(ctx, BUTTONS.mute, ui.muted ? 'Muted' : 'Sound', ui.muted);
  drawButton(ctx, BUTTONS.restart, 'Restart', false);

  // Bottom control bar.
  ctx.fillStyle = 'rgba(13,30,48,0.94)';
  roundRect(ctx, 34, 634, 1212, 66, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,190,230,0.4)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#eaf4fc';
  ctx.font = `600 16px ${FONT}`;
  ctx.fillText(state.message, 56, 662);
  ctx.fillStyle = '#8fb4d4';
  ctx.font = `500 13.5px ${FONT}`;
  ctx.fillText('Mouse aim · hold mouse/Space = power · Q/E or wheel = curl · sweep: hold mouse/Space/B · P pause · M mute · R restart', 56, 686);

  // Power meter and curl dial on the right of the bar.
  const meterX = 952;
  const power = state.aim.charging ? state.aim.chargePower : state.aim.power;
  ctx.fillStyle = '#8fb4d4';
  ctx.font = `700 12px ${FONT}`;
  ctx.fillText('POWER', meterX, 652);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, meterX, 660, 150, 14, 7);
  ctx.fill();
  const powerGrad = ctx.createLinearGradient(meterX, 0, meterX + 150, 0);
  powerGrad.addColorStop(0, '#57b6e8');
  powerGrad.addColorStop(0.62, '#f6c453');
  powerGrad.addColorStop(1, '#d7263d');
  ctx.fillStyle = powerGrad;
  roundRect(ctx, meterX, 660, Math.max(10, 150 * (power - 15) / 85), 14, 7);
  ctx.fill();
  ctx.fillStyle = '#eaf4fc';
  ctx.font = `800 16px ${FONT}`;
  ctx.fillText(`${Math.round(power)}`, meterX + 158, 673);

  const curlX = 1152;
  ctx.fillStyle = '#8fb4d4';
  ctx.font = `700 12px ${FONT}`;
  ctx.fillText('CURL', curlX - 8, 650);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(curlX + 18, 664, 14, Math.PI * 0.15, Math.PI * 0.85, true);
  ctx.stroke();
  const curlAngle = Math.PI * (0.5 - state.aim.curl * 0.42);
  ctx.strokeStyle = '#f6c453';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(curlX + 18, 664);
  ctx.lineTo(curlX + 18 + Math.cos(curlAngle) * 13, 664 - Math.sin(curlAngle) * 13);
  ctx.stroke();
  ctx.fillStyle = '#eaf4fc';
  ctx.font = `700 12px ${FONT}`;
  ctx.fillText(state.aim.curl > 0.12 ? 'in-turn' : state.aim.curl < -0.12 ? 'out-turn' : 'straight', curlX - 16, 692);
}

function drawBanner(ctx, state) {
  if (state.bannerTimer <= 0 || !state.banner) return;
  const alpha = Math.min(1, state.bannerTimer / 0.5);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(10,26,42,0.88)';
  roundRect(ctx, 390, 128, 500, state.bannerSub ? 86 : 60, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(246,196,83,0.75)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 30px ${FONT}`;
  ctx.fillText(state.banner, 640, 168);
  if (state.bannerSub) {
    ctx.fillStyle = '#bcd8ee';
    ctx.font = `600 15.5px ${FONT}`;
    ctx.fillText(state.bannerSub, 640, 196);
  }
  ctx.restore();
}

function drawOverlay(ctx, state, ui) {
  if (state.phase !== 'title' && state.phase !== 'final' && !state.paused) return;
  ctx.fillStyle = 'rgba(7,18,30,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = 'rgba(14,34,54,0.96)';
  roundRect(ctx, 330, 150, 620, 420, 22);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,190,230,0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  if (state.paused && state.phase !== 'final' && state.phase !== 'title') {
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 44px ${FONT}`;
    ctx.fillText('Paused', 640, 300);
    ctx.fillStyle = '#bcd8ee';
    ctx.font = `600 18px ${FONT}`;
    ctx.fillText('Press P or click Resume to keep sliding.', 640, 344);
    return;
  }
  if (state.phase === 'title') {
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 52px ${FONT}`;
    ctx.fillText('Button & Broom', 640, 228);
    ctx.fillStyle = '#f6c453';
    ctx.font = `700 17px ${FONT}`;
    ctx.fillText('A  C U R L I N G   M A T C H   A G A I N S T   T H E   A I   S K I P', 640, 262);
    ctx.fillStyle = '#d7e9f6';
    ctx.font = `500 17.5px ${FONT}`;
    const lines = [
      'Four ends, six stones each. Closest stone to the button scores —',
      'one point per stone nearer than the AI’s best. Scoring gives up the hammer.',
      '',
      'Aim with the mouse. Hold mouse or Space to build power, release to deliver.',
      'Q/E (or the wheel) turns the handle: curl bends the stone late.',
      'While your stone slides, hold mouse, Space or B to sweep: farther, straighter,',
      'and the swept ice shows as a polished brush trail.',
      'Mind the hog line and the free-guard rule early in each end.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, 640, 306 + i * 25));
    drawButton(ctx, BUTTONS.centre, 'Play the match', false);
    return;
  }
  // Final result.
  const [you, ai] = state.scores;
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 46px ${FONT}`;
  ctx.fillText(you > ai ? 'You win!' : ai > you ? 'AI wins' : 'Match tied', 640, 232);
  ctx.fillStyle = '#f6c453';
  ctx.font = `800 64px ${FONT}`;
  ctx.fillText(`${you} – ${ai}`, 640, 312);
  ctx.fillStyle = '#d7e9f6';
  ctx.font = `600 17px ${FONT}`;
  const endsLine = state.endScores
    .map((entry, i) => `End ${i + 1}: ${entry.team < 0 ? 'blank' : `${TEAMS[entry.team].short} ${entry.points}`}`)
    .join('   ·   ');
  ctx.fillText(endsLine, 640, 356);
  ctx.font = `500 16px ${FONT}`;
  ctx.fillText(`Stones in the house — You ${state.stats.inHouse[0]} · AI ${state.stats.inHouse[1]}`
    + `    Takeouts — You ${state.stats.takeouts[0]} · AI ${state.stats.takeouts[1]}`, 640, 392);
  ctx.fillText(you > ai ? 'The button was yours. Fancy another match?' : 'Sweep harder next time — the rematch is one click away.', 640, 428);
  drawButton(ctx, BUTTONS.centre, 'Play again', false);
  void ui;
}

export function drawGame(ctx, state, world, ui) {
  drawArena(ctx);
  drawSheet(ctx);
  drawBrushTrail(ctx, state);
  if (state.phase === 'aim' || state.phase === 'aiAim') drawAim(ctx, state, world);
  const counting = new Set(state.countingIds);
  for (const stone of state.stones) {
    drawStone(ctx, stone, counting.has(stone.id),
      state.phase === 'moving' && stone.id === state.movingStoneId);
  }
  // Live brooms in front of a swept stone.
  if (state.phase === 'moving' && state.sweeping) {
    const stone = state.stones.find((s) => s.id === state.movingStoneId);
    if (stone && stone.active) {
      const speed = Math.hypot(stone.vx, stone.vy) || 1;
      const dirX = stone.vx / speed;
      const dirY = stone.vy / speed;
      const wobble = Math.sin(state.time * 26) * 9;
      drawBroom(ctx, stone.x + dirX * 42 - dirY * (24 + wobble), stone.y + dirY * 42 + dirX * (24 + wobble),
        Math.atan2(dirY, dirX), stone.team);
      drawBroom(ctx, stone.x + dirX * 42 + dirY * (24 - wobble), stone.y + dirY * 42 - dirX * (24 - wobble),
        Math.atan2(dirY, dirX), stone.team);
    }
  }
  drawHud(ctx, state, world, ui);
  drawBanner(ctx, state);
  drawOverlay(ctx, state, ui);
}
