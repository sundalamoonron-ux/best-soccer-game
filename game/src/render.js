// Everything the eye sees: the stands and their crowd, the striped pitch and its markings,
// the two goals with their nets, the players and the ball, the scoreboard, and the screens
// (title, paused, goal banner, full time). The canvas is a fixed 1280x720 logical area
// scaled to the window; nothing here reads the screen size.

import { FIELD, FONT, GOAL_DEPTH, GOAL_MOUTH, PALETTE, PITCH, PLAYER, TEAMS } from './config.js';
import { matchClock } from './world.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

const CENTRE_Y = PITCH.y + PITCH.h / 2;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const crowd = buildCrowd();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = FIELD.width * ratio;
    canvas.height = FIELD.height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  /** A deterministic crowd: dots with a seat colour and a jump phase, drawn in the stands. */
  function buildCrowd() {
    let seed = 1234567;
    const next = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const dots = [];
    const seatColours = ['#fbbf24', '#f8fafc', '#f97316', '#0d9488', '#e11d48', '#a78bfa'];
    for (let i = 0; i < 420; i += 1) {
      const top = next() < 0.5;
      dots.push({
        x: 30 + next() * (FIELD.width - 60),
        y: top ? 14 + next() * 46 : FIELD.height - 60 + next() * 46,
        colour: seatColours[Math.floor(next() * seatColours.length)],
        phase: next() * Math.PI * 2,
        size: 2.5 + next() * 2.5,
      });
    }
    return dots;
  }

  function drawStands(now, excitement) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.stand;
    ctx.fillRect(0, 0, FIELD.width, PITCH.y - 14);
    ctx.fillRect(0, PITCH.y + PITCH.h + 14, FIELD.width, FIELD.height - (PITCH.y + PITCH.h + 14));
    for (const dot of crowd) {
      const jump = excitement > 0 ? Math.abs(Math.sin(now / 130 + dot.phase)) * 9 * excitement : 0;
      ctx.fillStyle = dot.colour;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y - jump, dot.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('NORTH STAND', FIELD.width / 2, 24);
    ctx.fillText('SOUTH STAND', FIELD.width / 2, FIELD.height - 12);
  }

  function drawPitch() {
    // Mown stripes.
    const stripes = 10;
    for (let i = 0; i < stripes; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      ctx.fillRect(PITCH.x + (PITCH.w / stripes) * i, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
    }
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
    ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.w / 2, CENTRE_Y, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.w / 2, CENTRE_Y, 5, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes, six-yard boxes and spots, both ends.
    for (const side of [0, 1]) {
      const left = side === 0;
      const boxW = 150;
      const boxH = 300;
      const sixW = 62;
      const sixH = 180;
      const bx = left ? PITCH.x : PITCH.x + PITCH.w - boxW;
      ctx.strokeRect(bx, CENTRE_Y - boxH / 2, boxW, boxH);
      const sx = left ? PITCH.x : PITCH.x + PITCH.w - sixW;
      ctx.strokeRect(sx, CENTRE_Y - sixH / 2, sixW, sixH);
      ctx.beginPath();
      ctx.arc(left ? PITCH.x + 108 : PITCH.x + PITCH.w - 108, CENTRE_Y, 4, 0, Math.PI * 2);
      ctx.fill();
      // Corner arcs.
      const cx = left ? PITCH.x : PITCH.x + PITCH.w;
      const cyTop = PITCH.y;
      const cyBottom = PITCH.y + PITCH.h;
      ctx.beginPath();
      ctx.arc(cx, cyTop, 18, left ? 0 : Math.PI / 2, left ? Math.PI / 2 : Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cyBottom, 18, left ? -Math.PI / 2 : Math.PI, left ? 0 : -Math.PI / 2);
      ctx.stroke();
    }
  }

  function drawGoals() {
    for (const side of [0, 1]) {
      const left = side === 0;
      const mouthX = left ? PITCH.x : PITCH.x + PITCH.w;
      const netX = left ? mouthX - GOAL_DEPTH : mouthX;
      const top = CENTRE_Y - GOAL_MOUTH / 2;
      // Net: hatched box behind the line.
      ctx.fillStyle = 'rgba(248, 250, 252, 0.16)';
      ctx.fillRect(Math.min(netX, mouthX), top, GOAL_DEPTH, GOAL_MOUTH);
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.55)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 5; i += 1) {
        const y = top + (GOAL_MOUTH / 5) * i;
        ctx.beginPath();
        ctx.moveTo(Math.min(netX, mouthX), y);
        ctx.lineTo(Math.max(netX, mouthX), y);
        ctx.stroke();
      }
      // Posts and crossbar.
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(mouthX, top);
      ctx.lineTo(netX, top);
      ctx.lineTo(netX, top + GOAL_MOUTH);
      ctx.lineTo(mouthX, top + GOAL_MOUTH);
      ctx.stroke();
    }
  }

  function drawPlayer(player, isControlled) {
    const team = TEAMS[player.side];
    // Shadow.
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(player.x + 2, player.y + 12, PLAYER.radius, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Controlled player gets a gold ring and a marker.
    if (isControlled) {
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(player.x, player.y, PLAYER.radius + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.moveTo(player.x, player.y - PLAYER.radius - 18);
      ctx.lineTo(player.x - 7, player.y - PLAYER.radius - 8);
      ctx.lineTo(player.x + 7, player.y - PLAYER.radius - 8);
      ctx.closePath();
      ctx.fill();
    }
    // Shirt.
    ctx.fillStyle = team.shirt;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Facing tick.
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.lineTo(player.x + player.facing.x * (PLAYER.radius + 4), player.y + player.facing.y * (PLAYER.radius + 4));
    ctx.stroke();
    // Number.
    ctx.fillStyle = team.number;
    ctx.font = `700 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(player.number), player.x, player.y + 1);
    ctx.textBaseline = 'alphabetic';
    // Stamina bar under the controlled player.
    if (isControlled) {
      const w = 44;
      const ratio = player.stamina / 100;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.fillRect(player.x - w / 2, player.y + PLAYER.radius + 8, w, 6);
      ctx.fillStyle = ratio < 0.25 ? '#ef4444' : ratio < 0.55 ? '#f59e0b' : '#22c55e';
      ctx.fillRect(player.x - w / 2, player.y + PLAYER.radius + 8, w * ratio, 6);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `600 9px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('STAMINA', player.x, player.y + PLAYER.radius + 24);
    }
  }

  function drawBall(ball) {
    // Shadow stays on the grass; the ball rises above it.
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(ball.x + 2, ball.y + 6, 9, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    const scale = 1 + ball.z / 320;
    const by = ball.y - ball.z;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ball.x, by, 9 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(ball.x, by, 3 * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawConfetti(world) {
    for (const piece of world.confetti) {
      ctx.globalAlpha = Math.max(0, Math.min(1, piece.life));
      ctx.fillStyle = piece.colour;
      ctx.fillRect(piece.x, piece.y, piece.size, piece.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawScoreboard(world) {
    const w = 520;
    const h = 56;
    const x = (FIELD.width - w) / 2;
    const y = 6;
    ctx.fillStyle = 'rgba(16, 24, 39, 0.92)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('TWILIGHT DERBY', x + w / 2, y + 16);
    // One row: FOX  score  GUL  clock.
    ctx.font = `700 20px ${FONT}`;
    ctx.fillStyle = TEAMS.home.shirt;
    ctx.fillText('FOX', x + 64, y + 44);
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`${world.scoreHome} - ${world.scoreAway}`, x + w / 2 - 46, y + 44);
    ctx.fillStyle = TEAMS.away.shirt;
    ctx.fillText('GUL', x + w / 2 + 46, y + 44);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText(matchClock(world), x + w - 58, y + 44);
  }

  function drawGoalBanner(world) {
    if (world.goalBanner <= 0 || !world.goalScorer) return;
    const team = TEAMS[world.goalScorer];
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillRect(0, FIELD.height / 2 - 70, FIELD.width, 140);
    ctx.fillStyle = PALETTE.banner;
    ctx.font = `800 64px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('GOAL!', FIELD.width / 2, FIELD.height / 2 + 8);
    ctx.fillStyle = team.shirt;
    ctx.font = `700 26px ${FONT}`;
    ctx.fillText(`${team.name} score — ${world.scoreHome} : ${world.scoreAway}`, FIELD.width / 2, FIELD.height / 2 + 48);
  }

  function overlayPanel(title, lines, footnote) {
    ctx.fillStyle = 'rgba(8, 12, 22, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const w = 640;
    const h = 300 + lines.length * 30;
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2;
    ctx.fillStyle = PALETTE.panel;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 16);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `800 44px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(title, FIELD.width / 2, y + 66);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `400 19px ${FONT}`;
    lines.forEach((line, i) => {
      ctx.fillText(line, FIELD.width / 2, y + 118 + i * 30);
    });
    if (footnote) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `600 16px ${FONT}`;
      ctx.fillText(footnote, FIELD.width / 2, y + h - 28);
    }
  }

  function draw(world, screen, best) {
    const now = performance.now();
    drawStands(now, world.crowdExcitement);
    drawPitch();
    drawGoals();
    // Away team first so the home side draws on top.
    for (const player of world.away) drawPlayer(player, false);
    for (const player of world.home) drawPlayer(player, player === world.controlled && screen === SCREEN_PLAY);
    drawBall(world.ball);
    drawConfetti(world);
    drawScoreboard(world);

    if (screen === SCREEN_TITLE) {
      overlayPanel(
        'TWILIGHT DERBY',
        [
          'Ember Foxes vs Harbour Gulls — five a side, under the lights.',
          'Move with WASD or arrows. Sprint with Shift — mind your stamina.',
          'Space passes to a teammate. X, or a mouse click, shoots at goal.',
          'First to the final whistle wins. Best result so far: ' + best + ' goal' + (best === 1 ? '' : 's') + ' for the Foxes.',
        ],
        'Press Space or click to kick off',
      );
    } else if (screen === SCREEN_PAUSED) {
      overlayPanel('PAUSED', ['Take a breath. The Foxes are waiting.'], 'Press P or Space to carry on');
    } else if (screen === SCREEN_OVER) {
      const result =
        world.scoreHome > world.scoreAway
          ? 'The Foxes take the derby!'
          : world.scoreHome < world.scoreAway
            ? 'The Gulls steal it at the death.'
            : 'Honours even under the lights.';
      overlayPanel(
        'FULL TIME',
        [
          `Ember Foxes ${world.scoreHome} — ${world.scoreAway} Harbour Gulls`,
          result,
          'Best result so far: ' + best + ' goal' + (best === 1 ? '' : 's') + ' for the Foxes.',
        ],
        'Press Space or click to play again',
      );
    }
    drawGoalBanner(world);
  }

  return { draw, resize };
}
