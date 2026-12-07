// The ball: position, velocity and a little height, so a shot visibly rises off the grass
// and drops again. The ball is either free (rolling, with friction) or owned by a player
// (dribbling just ahead of them). Goals are checked against the mouth on each goal line;
// everywhere else the ball bounces off the pitch walls, so play never stops for a throw-in.

import { BALL, GOAL_DEPTH, GOAL_MOUTH, PITCH } from './config.js';

export const BALL_FREE = 0;
export const BALL_OWNED = 1;

export function createBall() {
  return {
    x: PITCH.x + PITCH.w / 2,
    y: PITCH.y + PITCH.h / 2,
    vx: 0,
    vy: 0,
    /** Visual height above the grass, in pixels; 0 means rolling on the ground. */
    z: 0,
    vz: 0,
    owner: null,
    state: BALL_FREE,
    /** Who touched it last, for deciding who a loose ball favours. */
    lastTouch: null,
    /** Speed of the last kick, for the kick sound's strength. */
    lastKick: 0,
  };
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

/** Put the ball at the centre spot, still, for a kickoff. */
export function placeForKickoff(ball) {
  ball.x = PITCH.x + PITCH.w / 2;
  ball.y = PITCH.y + PITCH.h / 2;
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.vz = 0;
  ball.owner = null;
  ball.state = BALL_FREE;
  ball.lastKick = 0;
}

/** Give the ball to a player: it dribbles just ahead of their facing. */
export function giveTo(ball, player) {
  ball.owner = player;
  ball.state = BALL_OWNED;
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.vz = 0;
  ball.lastTouch = player;
}

/** Loose ball: it rolls free with the given velocity. */
export function release(ball, vx, vy, vz = 0) {
  ball.owner = null;
  ball.state = BALL_FREE;
  ball.vx = vx;
  ball.vy = vy;
  ball.vz = vz;
  ball.lastKick = Math.hypot(vx, vy);
}

/**
 * Kick the ball toward a point: a pass travels flat and true, a shot rises and comes down.
 * `rise` is the peak visual height in pixels.
 */
export function kickToward(ball, tx, ty, speed, rise = 0) {
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const length = Math.hypot(dx, dy) || 1;
  // Rise to `rise` pixels against the same gravity stepBall applies (520 px/s^2).
  const vz = rise > 0 ? Math.sqrt(2 * 520 * rise) : 0;
  release(ball, (dx / length) * speed, (dy / length) * speed, vz);
  return vz;
}

/**
 * Advance the ball one step. Returns 'goal-home' when the Foxes score (right goal),
 * 'goal-away' when the Gulls score (left goal), or null.
 */
export function stepBall(ball, dt) {
  if (ball.state === BALL_OWNED && ball.owner) {
    const owner = ball.owner;
    const facing = owner.facing;
    ball.x = owner.x + facing.x * BALL.dribbleGap;
    ball.y = owner.y + facing.y * BALL.dribbleGap;
    ball.z = 0;
    return null;
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0) ball.vz -= 520 * dt;
  if (ball.z <= 0) {
    ball.z = 0;
    if (ball.vz < 0) ball.vz = 0;
  }

  // Drag: the ball slows on the grass, and stops instead of creeping forever.
  const drag = Math.pow(BALL.friction, dt * 60);
  ball.vx *= drag;
  ball.vy *= drag;
  if (ballSpeed(ball) < BALL.stopSpeed && ball.z === 0) {
    ball.vx = 0;
    ball.vy = 0;
  }

  const top = PITCH.y + BALL.radius;
  const bottom = PITCH.y + PITCH.h - BALL.radius;
  const centreY = PITCH.y + PITCH.h / 2;
  const inMouth = Math.abs(ball.y - centreY) < GOAL_MOUTH / 2;
  const leftLine = PITCH.x - GOAL_DEPTH;
  const rightLine = PITCH.x + PITCH.w + GOAL_DEPTH;

  // Goal mouths: the ball crosses the line inside the posts and it is a goal.
  if (ball.x < PITCH.x - BALL.radius && inMouth && ball.vx < 0) return 'goal-away';
  if (ball.x > PITCH.x + PITCH.w + BALL.radius && inMouth && ball.vx > 0) return 'goal-home';

  // Top and bottom walls always bounce.
  if (ball.y < top) {
    ball.y = top;
    ball.vy = Math.abs(ball.vy) * 0.6;
  } else if (ball.y > bottom) {
    ball.y = bottom;
    ball.vy = -Math.abs(ball.vy) * 0.6;
  }
  // Side walls bounce too, except inside a goal mouth where the ball runs into the net.
  if (ball.x < PITCH.x + BALL.radius && !(inMouth && ball.vx < 0)) {
    ball.x = PITCH.x + BALL.radius;
    ball.vx = Math.abs(ball.vx) * 0.6;
  } else if (ball.x > PITCH.x + PITCH.w - BALL.radius && !(inMouth && ball.vx > 0)) {
    ball.x = PITCH.x + PITCH.w - BALL.radius;
    ball.vx = -Math.abs(ball.vx) * 0.6;
  }
  // Inside the net the ball is stopped by the back of the goal.
  if (ball.x < leftLine) ball.x = leftLine;
  if (ball.x > rightLine) ball.x = rightLine;
  return null;
}
