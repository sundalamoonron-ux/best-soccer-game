// The two teams: who they are, where they stand, how they move, and how the ones the
// human is not driving think. Each side has five players — a keeper, two defenders, a
// midfielder and a forward — placed by formation and mirrored by which way they attack.
// The AI is simple and readable: chase the loose ball, press the carrier, hold a shifted
// formation spot otherwise; a carrier dribbles upfield, passes when pressed, shoots in range.

import { BALL, FORMATION, GOAL_MOUTH, PITCH, PLAYER, TEAMS } from './config.js';

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Build one side's five players from the formation, mirrored if they attack left. */
export function createTeam(side) {
  const team = TEAMS[side];
  return FORMATION.map((spot, index) => {
    const fx = team.attacks === 1 ? spot.x : 1 - spot.x;
    return {
      side,
      role: spot.role,
      number: index + 1,
      x: PITCH.x + PITCH.w * fx,
      y: PITCH.y + PITCH.h * spot.y,
      vx: 0,
      vy: 0,
      facing: { x: team.attacks, y: 0 },
      stamina: PLAYER.staminaMax,
      sprinting: false,
      shield: 0,
      /** Formation anchor, for returning to shape after the ball moves on. */
      anchorX: PITCH.x + PITCH.w * fx,
      anchorY: PITCH.y + PITCH.h * spot.y,
    };
  });
}

/** The outfield player of `players` closest to a point (keepers never chase upfield). */
export function nearestOutfield(players, x, y) {
  let best = null;
  let bestDistance = Infinity;
  for (const player of players) {
    if (player.role === 'GK') continue;
    const d = distance(player.x, player.y, x, y);
    if (d < bestDistance) {
      bestDistance = d;
      best = player;
    }
  }
  return best;
}

/** The closest player of either side to a point, keeper included. */
export function nearestPlayer(allPlayers, x, y) {
  let best = null;
  let bestDistance = Infinity;
  for (const player of allPlayers) {
    const d = distance(player.x, player.y, x, y);
    if (d < bestDistance) {
      bestDistance = d;
      best = player;
    }
  }
  return best;
}

/** A player's top speed right now: sprinting costs stamina, tired legs run slower. */
export function playerSpeed(player, sprinting) {
  const tired = player.stamina < PLAYER.tiredAt;
  const top = sprinting && !tired ? PLAYER.sprintSpeed : PLAYER.speed;
  return tired ? top * PLAYER.tiredSpeed : top;
}

/** Steer a player toward a direction for one step, spending or recovering stamina. */
export function movePlayer(player, dir, sprint, dt) {
  const top = playerSpeed(player, sprint);
  const wantX = dir.x * top;
  const wantY = dir.y * top;
  const blend = Math.min(1, (PLAYER.accel / Math.max(top, 1)) * dt);
  player.vx += (wantX - player.vx) * blend;
  player.vy += (wantY - player.vy) * blend;
  player.x = clamp(player.x + player.vx * dt, PITCH.x + PLAYER.radius, PITCH.x + PITCH.w - PLAYER.radius);
  player.y = clamp(player.y + player.vy * dt, PITCH.y + PLAYER.radius, PITCH.y + PITCH.h - PLAYER.radius);
  if (Math.hypot(dir.x, dir.y) > 0.1) {
    const length = Math.hypot(dir.x, dir.y);
    player.facing = { x: dir.x / length, y: dir.y / length };
  }
  player.sprinting = sprint && Math.hypot(player.vx, player.vy) > PLAYER.speed * 0.8;
  if (player.sprinting) player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrain * dt);
  else player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.staminaRegen * dt);
  if (player.shield > 0) player.shield -= dt;
}

/** Where a player should stand when the ball is elsewhere: anchor shifted toward the ball. */
export function supportSpot(player, ball, side) {
  const team = TEAMS[side];
  const ballPullX = (ball.x - (PITCH.x + PITCH.w / 2)) * 0.28;
  const ballPullY = (ball.y - (PITCH.y + PITCH.h / 2)) * 0.34;
  let x = player.anchorX + ballPullX * (player.role === 'FW' ? 1.6 : 1);
  let y = player.anchorY + ballPullY;
  // Forwards stay upfield, defenders stay goal-side; nobody crowds the ball.
  if (player.role === 'DF') {
    x = team.attacks === 1 ? Math.min(x, PITCH.x + PITCH.w * 0.55) : Math.max(x, PITCH.x + PITCH.w * 0.45);
  }
  if (player.role === 'FW') {
    x = team.attacks === 1 ? Math.max(x, PITCH.x + PITCH.w * 0.45) : Math.min(x, PITCH.x + PITCH.w * 0.55);
  }
  return { x: clamp(x, PITCH.x + 30, PITCH.x + PITCH.w - 30), y: clamp(y, PITCH.y + 30, PITCH.y + PITCH.h - 30) };
}

/** The keeper's spot: on the goal line, tracking the ball, out to meet a close threat. */
export function keeperSpot(player, ball, side) {
  const team = TEAMS[side];
  const goalX = team.attacks === 1 ? PITCH.x + 34 : PITCH.x + PITCH.w - 34;
  const centreY = PITCH.y + PITCH.h / 2;
  const ballNear = Math.abs(ball.x - goalX) < 320;
  const x = ballNear ? goalX + (ball.x - goalX) * 0.25 : goalX;
  const y = clamp(centreY + (ball.y - centreY) * (ballNear ? 0.72 : 0.45), centreY - GOAL_MOUTH / 2 - 10, centreY + GOAL_MOUTH / 2 + 10);
  return { x, y };
}

/**
 * Pick the best teammate to pass to: forward and open beats sideways and marked, and a
 * pass should travel roughly where the carrier is already facing.
 */
export function bestPassTarget(players, carrier, allPlayers) {
  const team = TEAMS[carrier.side];
  let best = null;
  let bestScore = -Infinity;
  for (const mate of players) {
    if (mate === carrier) continue;
    const dx = mate.x - carrier.x;
    const dy = mate.y - carrier.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 40 || dist > 620) continue;
    const forward = (dx * team.attacks) / Math.max(dist, 1);
    const facing = (dx * carrier.facing.x + dy * carrier.facing.y) / Math.max(dist, 1);
    const openness = distanceToClosestOpponent(allPlayers, mate);
    const score = forward * 2.2 + facing * 1.4 + Math.min(openness, 220) / 220 - dist / 900;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/** Distance from a player to the nearest opponent (for openness). */
function distanceToClosestOpponent(allPlayers, player) {
  let best = Infinity;
  for (const other of allPlayers) {
    if (other.side === player.side) continue;
    best = Math.min(best, distance(player.x, player.y, other.x, other.y));
  }
  return best;
}

/**
 * Decide what one AI-driven player does this step. Returns an intent:
 * {move, sprint, pass, shoot, shootAt}. `context` carries the ball, both teams' players,
 * the random source, and whether this player may act like a carrier.
 */
export function decidePlayer(player, context) {
  const { ball, allPlayers, random } = context;
  const team = TEAMS[player.side];
  const goalX = team.attacks === 1 ? PITCH.x + PITCH.w : PITCH.x;
  const centreY = PITCH.y + PITCH.h / 2;
  const intent = { move: { x: 0, y: 0 }, sprint: false, pass: false, shoot: false, shootAt: null };

  if (player.role === 'GK') {
    // A keeper who has claimed the ball distributes it upfield, then returns to the line.
    if (ball.owner === player) {
      intent.pass = true;
      return intent;
    }
    const spot = keeperSpot(player, ball, player.side);
    intent.move = toward(player, spot.x, spot.y);
    return intent;
  }

  const isCarrier = ball.owner === player;
  const ballLoose = ball.owner === null;
  const teamMates = allPlayers.filter((p) => p.side === player.side);

  if (isCarrier) {
    // Dribble upfield, away from the nearest presser; pass when pressed, shoot in range.
    const presser = nearestOpponentTo(allPlayers, player);
    const pressDistance = presser ? distance(player.x, player.y, presser.x, presser.y) : 999;
    const goalDistance = Math.abs(goalX - player.x);
    const shootChance = goalDistance < BALL.shootRange ? 0.02 : 0;
    if (goalDistance < BALL.shootRange && random() < shootChance + 0.012) {
      intent.shoot = true;
      intent.shootAt = { x: goalX, y: centreY + (random() - 0.5) * (GOAL_MOUTH - 50) };
      return intent;
    }
    if (pressDistance < 70 && random() < 0.09) {
      intent.pass = true;
      return intent;
    }
    const away = presser ? { x: player.x - presser.x, y: player.y - presser.y } : { x: 0, y: 0 };
    const awayLength = Math.hypot(away.x, away.y) || 1;
    intent.move = normalise({
      x: team.attacks * 0.85 + (away.x / awayLength) * 0.45,
      y: (centreY - player.y) * 0.0012 + (away.y / awayLength) * 0.45,
    });
    intent.sprint = pressDistance < 110 || goalDistance < 260;
    return intent;
  }

  // The closest outfielder chases a loose ball or presses the carrier.
  const chaser = nearestOutfield(teamMates, ball.x, ball.y);
  if (chaser === player && (ballLoose || (ball.owner && ball.owner.side !== player.side))) {
    const target = ball.owner || ball;
    intent.move = toward(player, target.x, target.y);
    intent.sprint = distance(player.x, player.y, target.x, target.y) > 130;
    return intent;
  }

  // Everyone else holds shape, drifting toward the ball.
  const spot = supportSpot(player, ball, player.side);
  const d = distance(player.x, player.y, spot.x, spot.y);
  if (d > 26) {
    intent.move = toward(player, spot.x, spot.y);
    intent.sprint = d > 260;
  }
  return intent;
}

function toward(player, x, y) {
  const dx = x - player.x;
  const dy = y - player.y;
  const length = Math.hypot(dx, dy);
  if (length < 1) return { x: 0, y: 0 };
  return { x: dx / length, y: dy / length };
}

function normalise(v) {
  const length = Math.hypot(v.x, v.y) || 1;
  return { x: v.x / length, y: v.y / length };
}

function nearestOpponentTo(allPlayers, player) {
  let best = null;
  let bestDistance = Infinity;
  for (const other of allPlayers) {
    if (other.side === player.side) continue;
    const d = distance(player.x, player.y, other.x, other.y);
    if (d < bestDistance) {
      bestDistance = d;
      best = other;
    }
  }
  return best;
}
