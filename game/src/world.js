// The match: two teams, a ball, a clock and a score. One step advances everything —
// players, the ball, tackles, goals, the banner after a goal, and the final whistle.
// The human drives the home outfielder nearest the ball; control switches the moment
// possession changes, so the player always has someone useful under their fingers.

import { BALL, GOAL_MOUTH, MATCH_SECONDS, PITCH, PLAYER, STEP, TEAMS } from './config.js';
import { ballSpeed, createBall, giveTo, kickToward, placeForKickoff, release, stepBall } from './ball.js';
import { bestPassTarget, createTeam, decidePlayer, movePlayer, nearestOutfield, nearestPlayer } from './teams.js';

export const EVENT_NONE = 0;
export const EVENT_GOAL = 1;
export const EVENT_OVER = 2;
export const EVENT_KICKOFF = 4;

/** Seconds a goal banner stays up before the next kickoff. */
const GOAL_PAUSE = 1.7;
/** Seconds the full-time screen waits before it can be restarted. */
const OVER_PAUSE = 0.8;

export function createWorld(random) {
  const world = {
    random,
    home: createTeam('home'),
    away: createTeam('away'),
    ball: createBall(),
    scoreHome: 0,
    scoreAway: 0,
    /** Real seconds played; the clock shows elapsed / MATCH_SECONDS * 90 minutes. */
    elapsed: 0,
    over: false,
    /** 'home' | 'away' | null: who kicks off next, and the countdown to it. */
    kickoffSide: 'home',
    kickoffIn: 0,
    /** Seconds left on the goal banner, 0 when no banner shows. */
    goalBanner: 0,
    goalScorer: null,
    /** The home player the human currently drives. */
    controlled: null,
    overIn: 0,
    confetti: [],
    /** Seconds since the last goal, for the crowd's calm. */
    crowdExcitement: 0,
  };
  resetForKickoff(world, 'home');
  world.controlled = nearestOutfield(world.home, world.ball.x, world.ball.y);
  return world;
}

/** Put everyone on their formation spots and the ball on the centre spot. */
export function resetForKickoff(world, side) {
  const { home, away } = world;
  for (const player of [...home, ...away]) {
    player.x = player.anchorX;
    player.y = player.anchorY;
    player.vx = 0;
    player.vy = 0;
    player.stamina = PLAYER.staminaMax;
    player.shield = 0;
    player.facing = { x: TEAMS[player.side].attacks, y: 0 };
  }
  placeForKickoff(world.ball);
  world.kickoffSide = side;
  world.kickoffIn = 0;
  world.goalBanner = 0;
  world.goalScorer = null;
  world.controlled = nearestOutfield(home, world.ball.x, world.ball.y);
}

/** Force a goal state (staging only): the scorer's team leads by one, banner up, confetti. */
export function forceGoal(world, side) {
  if (side === 'home') world.scoreHome += 1;
  else world.scoreAway += 1;
  world.goalScorer = side;
  world.goalBanner = GOAL_PAUSE;
  world.crowdExcitement = 1;
  const goalX = side === 'home' ? PITCH.x + PITCH.w : PITCH.x;
  world.ball.x = goalX + (side === 'home' ? 6 : -6);
  world.ball.y = PITCH.y + PITCH.h / 2;
  release(world.ball, 0, 0);
  spawnConfetti(world, goalX, PITCH.y + PITCH.h / 2);
}

/** Force the match to full time (staging only). */
export function forceFullTime(world) {
  world.elapsed = MATCH_SECONDS;
  world.over = true;
  world.overIn = OVER_PAUSE;
}

function spawnConfetti(world, x, y) {
  world.confetti = [];
  for (let i = 0; i < 90; i += 1) {
    const angle = world.random() * Math.PI * 2;
    const speed = 60 + world.random() * 260;
    world.confetti.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 60,
      life: 0.9 + world.random() * 0.9,
      colour: ['#fbbf24', '#f97316', '#0d9488', '#f8fafc', '#e11d48'][i % 5],
      size: 3 + world.random() * 4,
    });
  }
}

function allPlayers(world) {
  return [...world.home, ...world.away];
}

/** Pick who the human drives: the home outfielder nearest the ball. */
function pickControlled(world) {
  const next = nearestOutfield(world.home, world.ball.x, world.ball.y);
  if (next) world.controlled = next;
}

/**
 * One fixed step of the match. `human` is the human intent for the controlled player —
 * {move, sprint, pass, shoot, shootAt} — or null when the home side is autopiloted
 * (screenshot staging). Returns event flags (EVENT_GOAL, EVENT_OVER, EVENT_KICKOFF).
 */
export function stepWorld(world, human) {
  if (world.over) {
    if (world.overIn > 0) world.overIn -= STEP;
    updateConfetti(world);
    return EVENT_NONE;
  }

  // A goal banner freezes play, then the conceding team kicks off.
  if (world.goalBanner > 0) {
    world.goalBanner -= STEP;
    updateConfetti(world);
    if (world.goalBanner <= 0) {
      const conceding = world.goalScorer === 'home' ? 'away' : 'home';
      resetForKickoff(world, conceding);
      return EVENT_KICKOFF;
    }
    return EVENT_NONE;
  }

  world.elapsed += STEP;
  if (world.crowdExcitement > 0) world.crowdExcitement = Math.max(0, world.crowdExcitement - STEP * 0.25);

  const players = allPlayers(world);
  const context = { ball: world.ball, allPlayers: players, random: world.random };

  // Decide and move every player.
  for (const player of players) {
    let intent;
    if (human && player === world.controlled) {
      intent = human;
    } else {
      intent = decidePlayer(player, context);
    }
    movePlayer(player, intent.move, intent.sprint, STEP);
    if (intent.pass) doPass(world, player);
    if (intent.shoot) doShoot(world, player, intent.shootAt);
  }

  // A loose ball is claimed by the first player close enough to trap it.
  if (world.ball.owner === null && ballSpeed(world.ball) < 320) {
    const taker = nearestPlayer(players, world.ball.x, world.ball.y);
    if (taker && Math.hypot(taker.x - world.ball.x, taker.y - world.ball.y) < PLAYER.radius + 6) {
      giveTo(world.ball, taker);
      taker.shield = PLAYER.shield;
      if (taker.side === 'home') world.controlled = taker;
    }
  }

  // A tackle: an opponent brushing a dribbling carrier knocks the ball loose.
  const carrier = world.ball.owner;
  if (carrier && carrier.shield <= 0) {
    for (const other of players) {
      if (other.side === carrier.side) continue;
      if (Math.hypot(other.x - carrier.x, other.y - carrier.y) < PLAYER.tackleRange) {
        const angle = world.random() * Math.PI * 2;
        release(world.ball, Math.cos(angle) * 190, Math.sin(angle) * 190);
        world.ball.lastTouch = other;
        break;
      }
    }
  }

  // Control follows the ball: the nearest home outfielder takes over.
  if (world.ball.owner && world.ball.owner.side === 'home') {
    world.controlled = world.ball.owner;
  } else if (world.ball.owner === null || world.ball.owner.side === 'away') {
    pickControlled(world);
  }

  // The ball moves, and may cross a goal line.
  const goal = stepBall(world.ball, STEP);
  if (goal === 'goal-home' || goal === 'goal-away') {
    const side = goal === 'goal-home' ? 'home' : 'away';
    if (side === 'home') world.scoreHome += 1;
    else world.scoreAway += 1;
    world.goalScorer = side;
    world.goalBanner = GOAL_PAUSE;
    world.crowdExcitement = 1;
    spawnConfetti(world, world.ball.x, world.ball.y);
    return EVENT_GOAL;
  }

  updateConfetti(world);

  if (world.elapsed >= MATCH_SECONDS) {
    world.over = true;
    world.overIn = OVER_PAUSE;
    return EVENT_OVER;
  }
  return EVENT_NONE;
}

function updateConfetti(world) {
  for (const piece of world.confetti) {
    piece.x += piece.vx * STEP;
    piece.y += piece.vy * STEP;
    piece.vy += 320 * STEP;
    piece.life -= STEP;
  }
  world.confetti = world.confetti.filter((piece) => piece.life > 0);
}

/** Pass to the best teammate: led so the ball meets their run. */
export function doPass(world, carrier) {
  if (world.ball.owner !== carrier) return false;
  const mates = carrier.side === 'home' ? world.home : world.away;
  const target = bestPassTarget(mates, carrier, allPlayers(world));
  if (!target) return false;
  const lead = BALL.passLead;
  const tx = target.x + target.vx * lead;
  const ty = target.y + target.vy * lead;
  kickToward(world.ball, tx, ty, BALL.passSpeed);
  world.ball.lastTouch = carrier;
  return true;
}

/** Shoot at the opponent's goal (or at an aimed point): the ball rises and comes down. */
export function doShoot(world, shooter, aim) {
  if (world.ball.owner !== shooter) return false;
  const team = TEAMS[shooter.side];
  const goalX = team.attacks === 1 ? PITCH.x + PITCH.w : PITCH.x;
  const centreY = PITCH.y + PITCH.h / 2;
  const target = aim || { x: goalX, y: centreY + (shooter.y > centreY ? -1 : 1) * (GOAL_MOUTH / 2 - 26) };
  kickToward(world.ball, target.x, target.y, BALL.shootSpeed, BALL.shotRise);
  world.ball.lastTouch = shooter;
  return true;
}

/** The clock as the crowd sees it: minutes and seconds of a 90-minute match. */
export function matchClock(world) {
  const minutes = (world.elapsed / MATCH_SECONDS) * 90;
  const whole = Math.floor(minutes);
  const seconds = Math.floor((minutes - whole) * 60);
  return `${String(whole).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/** The score line for the scoreboard. */
export function scoreLine(world) {
  return `${world.scoreHome} - ${world.scoreAway}`;
}
