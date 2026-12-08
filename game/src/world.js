// The match itself: two five-a-side teams, one ball, a clock and a referee's worth of rules —
// kickoffs, throw-ins, corners, goal kicks, posts that ring and a final whistle. The world is
// pure simulation (no drawing, no DOM): main.js feeds it input intents, render.js paints it.
// In demo mode the same AI that runs the other nine players also runs "yours", which is how
// the title screen and the screenshot scenes get a living match behind them.

import { BALL, FORMATION, MATCH_SECONDS, PITCH, PLAYER_RADIUS, BALL_RADIUS, SPEED, TEAMS } from './config.js';
import { range } from './random.js';

export const EVENT_KICK = 1;
export const EVENT_GOAL = 2;
export const EVENT_WHISTLE = 4;
export const EVENT_FULLTIME = 8;
export const EVENT_POST = 16;
export const EVENT_TACKLE = 32;

const PHASE_TITLE = 'title';
const PHASE_KICKOFF = 'kickoff';
const PHASE_PLAY = 'play';
const PHASE_GOAL = 'goal';
const PHASE_RESTART = 'restart';
const PHASE_OVER = 'over';

const CENTRE_X = PITCH.left + PITCH.width / 2;
const CENTRE_Y = PITCH.top + PITCH.height / 2;
const MOUTH_TOP = CENTRE_Y - PITCH.goalMouth / 2;
const MOUTH_BOT = CENTRE_Y + PITCH.goalMouth / 2;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);

function makePlayer(team, spec) {
  return {
    team,
    role: spec.role,
    num: spec.num,
    homeFrac: { x: spec.x, y: spec.y },
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    face: team === 0 ? 0 : Math.PI, // radians; 0 is +x (team 0 attacks right)
    kickCd: 0,
    tackleCd: 0,
    holdT: 0, // how long a goalkeeper has held the ball
    speedCap: SPEED[spec.role],
  };
}

export function createWorld(random) {
  const players = [];
  for (let team = 0; team < 2; team += 1) {
    for (const spec of FORMATION) players.push(makePlayer(team, spec));
  }

  const state = {
    phase: PHASE_TITLE,
    phaseT: 0,
    clock: 0,
    time: 0,
    score: [0, 0],
    players,
    ball: { x: CENTRE_X, y: CENTRE_Y, vx: 0, vy: 0, owner: null, looseT: 0, passTo: null },
    human: null, // the player object the human steers (team 0 outfielder nearest the ball)
    charge: 0,
    kickoffTeam: 0,
    banner: '',
    bannerSub: '',
    lastTouch: 0,
    scorers: [],
    demo: true,
  };

  /** A player's formation spot in stage pixels, from their own goal's point of view. */
  function homeSpot(p) {
    const fx = p.team === 0 ? p.homeFrac.x : 1 - p.homeFrac.x;
    return {
      x: PITCH.left + fx * PITCH.width,
      y: PITCH.top + p.homeFrac.y * PITCH.height,
    };
  }

  /** The goal a team attacks: team 0 shoots at the right-hand goal. */
  function attackGoal(team) {
    return { x: team === 0 ? PITCH.left + PITCH.width : PITCH.left, y: CENTRE_Y };
  }
  function ownGoal(team) {
    return { x: team === 0 ? PITCH.left : PITCH.left + PITCH.width, y: CENTRE_Y };
  }

  function placeForKickoff(kickTeam) {
    for (const p of players) {
      const spot = homeSpot(p);
      p.x = spot.x;
      p.y = spot.y;
      p.vx = 0;
      p.vy = 0;
      p.face = p.team === 0 ? 0 : Math.PI;
      p.kickCd = 0;
      p.tackleCd = 0;
      p.holdT = 0;
    }
    const ball = state.ball;
    ball.x = CENTRE_X;
    ball.y = CENTRE_Y;
    ball.vx = 0;
    ball.vy = 0;
    ball.looseT = 0;
    ball.passTo = null;
    // The kicking team's forward takes the ball at the centre spot.
    const taker = players.find((p) => p.team === kickTeam && p.role === 'fwd');
    taker.x = CENTRE_X + (kickTeam === 0 ? -16 : 16);
    taker.y = CENTRE_Y;
    ball.owner = taker;
    state.kickoffTeam = kickTeam;
    state.lastTouch = kickTeam;
  }

  function reset() {
    state.score = [0, 0];
    state.clock = 0;
    state.scorers = [];
    state.charge = 0;
    placeForKickoff(0);
    state.phase = PHASE_TITLE;
    state.phaseT = 0;
    state.banner = '';
    state.bannerSub = '';
  }

  function startMatch() {
    state.score = [0, 0];
    state.clock = 0;
    state.scorers = [];
    placeForKickoff(0);
    state.phase = PHASE_KICKOFF;
    state.phaseT = 0;
    state.banner = 'KICK OFF';
    state.bannerSub = `${TEAMS[0].name} vs ${TEAMS[1].name}`;
    pickHuman();
  }

  /** The human steers team 0's outfielder nearest the ball (never the goalkeeper). */
  function pickHuman() {
    let best = null;
    let bestD = Infinity;
    for (const p of players) {
      if (p.team !== 0 || p.role === 'gk') continue;
      const d = dist(p.x, p.y, state.ball.x, state.ball.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    state.human = best;
  }

  // ---- kicking ---------------------------------------------------------------

  function strike(p, tx, ty, speed, spread = 0) {
    const ball = state.ball;
    let ang = Math.atan2(ty - ball.y, tx - ball.x);
    if (spread > 0) ang += range(random, -spread, spread);
    ball.owner = null;
    ball.passTo = null;
    ball.vx = Math.cos(ang) * speed;
    ball.vy = Math.sin(ang) * speed;
    ball.looseT = 0.22; // the kicker cannot instantly re-collect their own kick
    p.kickCd = 0.35;
    state.lastTouch = p.team;
    return EVENT_KICK;
  }

  function passBall(p, receiver) {
    const ball = state.ball;
    const lead = 0.28; // aim where the receiver is running to
    const tx = receiver.x + receiver.vx * lead;
    const ty = receiver.y + receiver.vy * lead;
    const d = dist(ball.x, ball.y, tx, ty);
    const speed = clamp(d * 2.4, 320, BALL.passSpeed + 60);
    const ev = strike(p, tx, ty, speed, 0.02);
    ball.passTo = receiver;
    return ev;
  }

  /** The team-mate a pass should find: the most open one roughly toward `aim`. */
  function bestReceiver(p, aim) {
    let best = null;
    let bestScore = -Infinity;
    for (const mate of players) {
      if (mate.team !== p.team || mate === p || mate.role === 'gk') continue;
      const goal = attackGoal(p.team);
      let score = -dist(p.x, p.y, mate.x, mate.y) * 0.4;
      score += (p.team === 0 ? mate.x - p.x : p.x - mate.x) * 0.9; // forward is good
      score -= dist(mate.x, mate.y, goal.x, goal.y) * 0.25;
      if (aim) {
        const ang = Math.atan2(aim.y - p.y, aim.x - p.x);
        const to = Math.atan2(mate.y - p.y, mate.x - p.x);
        let diff = Math.abs(ang - to);
        if (diff > Math.PI) diff = 2 * Math.PI - diff;
        score += (1.6 - diff) * 160;
      }
      // Space around the receiver is worth a lot.
      let nearest = Infinity;
      for (const foe of players) {
        if (foe.team === p.team) continue;
        nearest = Math.min(nearest, dist(mate.x, mate.y, foe.x, foe.y));
      }
      score += nearest * 0.8;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    return best;
  }

  // ---- per-player steering -----------------------------------------------------

  /** Steer a player toward a point at a fraction of their top speed; returns nothing. */
  function steer(p, tx, ty, dt, effort = 1) {
    const dx = tx - p.x;
    const dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    const cap = p.speedCap * effort * (state.ball.owner === p ? SPEED.dribble / SPEED[p.role] : 1);
    let wantX = 0;
    let wantY = 0;
    if (d > 4) {
      const sp = Math.min(cap, d * 6);
      wantX = (dx / d) * sp;
      wantY = (dy / d) * sp;
    }
    const accel = 1500;
    p.vx += clamp(wantX - p.vx, -accel * dt, accel * dt);
    p.vy += clamp(wantY - p.vy, -accel * dt, accel * dt);
    if (Math.abs(p.vx) + Math.abs(p.vy) > 12) p.face = Math.atan2(p.vy, p.vx);
  }

  function formationTarget(p) {
    const spot = homeSpot(p);
    const ball = state.ball;
    const shiftX = (ball.x - CENTRE_X) * (p.role === 'def' ? 0.34 : p.role === 'mid' ? 0.52 : 0.38);
    const shiftY = (ball.y - CENTRE_Y) * 0.22;
    return {
      x: clamp(spot.x + shiftX, PITCH.left + 24, PITCH.left + PITCH.width - 24),
      y: clamp(spot.y + shiftY, PITCH.top + 24, PITCH.top + PITCH.height - 24),
    };
  }

  function gkTarget(p) {
    const goal = ownGoal(p.team);
    const dir = p.team === 0 ? 1 : -1;
    const ball = state.ball;
    let y;
    if (!ball.owner && Math.abs(ball.vx) > 260 && Math.sign(ball.vx) === (p.team === 0 ? -1 : 1)) {
      // A shot is coming: meet it where it will cross the line, not where it is now.
      const t = Math.abs((goal.x - ball.x) / ball.vx);
      y = clamp(ball.y + ball.vy * t, MOUTH_TOP - 10, MOUTH_BOT + 10);
    } else {
      // Otherwise shade toward the ball from the centre of the goal — never chase it fully.
      y = clamp(goal.y + (ball.y - goal.y) * 0.55, MOUTH_TOP - 22, MOUTH_BOT + 22);
    }
    // Step out a little as the ball comes near, stay home when it is far away.
    const near = clamp(1 - dist(p.x, p.y, ball.x, ball.y) / 420, 0, 1);
    return { x: goal.x + dir * (16 + near * 26), y };
  }

  /** Decide for one AI player this step; may return an event bitmask. */
  function aiControl(p, dt) {
    const ball = state.ball;
    let events = 0;
    const goal = attackGoal(p.team);
    const myGoal = ownGoal(p.team);

    if (ball.owner === p) {
      // --- the carrier ---
      if (p.role === 'gk') {
        p.holdT += dt;
        steer(p, p.x, p.y, dt, 0);
        if (p.holdT > 0.55) {
          // Launch it long, toward the far half's wide channel.
          const tx = CENTRE_X + (p.team === 0 ? 1 : -1) * range(random, 180, 330);
          const ty = range(random, PITCH.top + 90, PITCH.top + PITCH.height - 90);
          events |= strike(p, tx, ty, BALL.clearSpeed, 0.05);
          p.holdT = 0;
        }
        return events;
      }
      const dGoal = dist(p.x, p.y, goal.x, goal.y);
      // Nearest marker breathing down the carrier's neck.
      let foe = null;
      let foeD = Infinity;
      for (const q of players) {
        if (q.team === p.team) continue;
        const d = dist(p.x, p.y, q.x, q.y);
        if (d < foeD) {
          foeD = d;
          foe = q;
        }
      }
      if (dGoal < 230 && p.kickCd <= 0 && random() < 0.012) {
        // Shoot: aim at a corner of the mouth, away from the keeper — and sometimes beyond it.
        const aimY = goal.y + (ball.y < goal.y ? 1 : -1) * range(random, 26, 92);
        events |= strike(p, goal.x, aimY, BALL.shootSpeed * range(random, 0.78, 0.95), 0.05);
        return events;
      }
      if (foeD < 74 && p.kickCd <= 0 && random() < 0.05) {
        const receiver = bestReceiver(p, null);
        if (receiver) {
          events |= passBall(p, receiver);
          return events;
        }
      }
      // Dribble at the goal, bending away from the nearest marker.
      let tx = goal.x;
      let ty = goal.y + clamp((p.y - goal.y) * 0.4, -50, 50);
      if (foe && foeD < 110) {
        ty += (p.y < foe.y ? -1 : 1) * 130;
        tx = p.x + (p.team === 0 ? 1 : -1) * 160;
      }
      steer(p, tx, ty, dt, foeD < 90 ? SPEED.aiSprint : 0.94);
      return events;
    }

    // --- not the carrier ---
    const owner = ball.owner;
    const myTeamBall = owner !== null && owner.team === p.team;
    const loose = owner === null;

    if (p.role === 'gk') {
      const ballNow = state.ball;
      const shotComing = !ballNow.owner && Math.abs(ballNow.vx) > 260
        && Math.sign(ballNow.vx) === (p.team === 0 ? -1 : 1)
        && Math.abs(ballNow.x - myGoal.x) < 430;
      if (shotComing) {
        // Dive: full-speed lunge at the crossing point, no steering damp.
        const t = gkTarget(p);
        const dx = t.x - p.x;
        const dy = t.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d > 2) {
          p.vx = (dx / d) * SPEED.gk;
          p.vy = (dy / d) * SPEED.gk;
          p.face = Math.atan2(p.vy, p.vx);
        }
      } else if (loose && dist(p.x, p.y, ball.x, ball.y) < 120 && Math.abs(ball.x - myGoal.x) < 190) {
        steer(p, ball.x, ball.y, dt, 1); // rush a loose ball in the box
      } else {
        const t = gkTarget(p);
        steer(p, t.x, t.y, dt, 0.9);
      }
      return events;
    }

    if (loose) {
      // One chaser per team: the nearest outfielder. The pass receiver has first claim.
      if (ball.passTo === p) {
        steer(p, ball.x + ball.vx * 0.12, ball.y + ball.vy * 0.12, dt, 1);
        return events;
      }
      if (isNearestOutfielder(p)) {
        steer(p, ball.x + ball.vx * 0.1, ball.y + ball.vy * 0.1, dt, 1);
      } else {
        const t = formationTarget(p);
        steer(p, t.x, t.y, dt, 0.8);
      }
      return events;
    }

    if (myTeamBall) {
      // Support: hold shape, forwards lean toward the attack.
      const t = formationTarget(p);
      if (p.role === 'fwd') t.x += (p.team === 0 ? 1 : -1) * 60;
      steer(p, t.x, t.y, dt, 0.82);
      return events;
    }

    // The other team has it: the two nearest press, the rest drop into shape.
    const pressRank = pressOrder(p);
    if (pressRank === 0) {
      steer(p, owner.x + owner.vx * 0.08, owner.y + owner.vy * 0.08, dt, 1);
      if (dist(p.x, p.y, owner.x, owner.y) < PLAYER_RADIUS * 2 + 7 && p.tackleCd <= 0) {
        events |= tryTackle(p, owner);
      }
    } else if (pressRank === 1) {
      // Second presser cuts the lane to goal.
      const mx = (owner.x + myGoal.x) / 2;
      const my = (owner.y + myGoal.y) / 2;
      steer(p, mx, my, dt, 0.95);
    } else {
      const t = formationTarget(p);
      steer(p, t.x, t.y, dt, 0.88);
    }
    return events;
  }

  function isNearestOutfielder(p) {
    let best = null;
    let bestD = Infinity;
    for (const q of players) {
      if (q.team !== p.team || q.role === 'gk') continue;
      const d = dist(q.x, q.y, state.ball.x, state.ball.y);
      if (d < bestD) {
        bestD = d;
        best = q;
      }
    }
    return best === p;
  }

  /** 0 for the closest team-mate to the opposing carrier, 1 for the next, and so on. */
  function pressOrder(p) {
    const owner = state.ball.owner;
    if (!owner) return 9;
    const mates = players
      .filter((q) => q.team === p.team && q.role !== 'gk')
      .sort((a, b) => dist(a.x, a.y, owner.x, owner.y) - dist(b.x, b.y, owner.x, owner.y));
    return mates.indexOf(p);
  }

  function tryTackle(p, carrier) {
    p.tackleCd = 0.7;
    if (random() < 0.62) {
      const ball = state.ball;
      ball.owner = null;
      ball.passTo = null;
      const ang = Math.atan2(ball.y - carrier.y, ball.x - carrier.x) + range(random, -0.7, 0.7);
      ball.vx = Math.cos(ang) * 260;
      ball.vy = Math.sin(ang) * 260;
      ball.looseT = 0.3;
      carrier.kickCd = Math.max(carrier.kickCd, 0.3);
      return EVENT_TACKLE;
    }
    return 0;
  }

  // ---- the human ---------------------------------------------------------------

  let prevShootHeld = false;

  function humanControl(p, intent, dt) {
    const ball = state.ball;
    let events = 0;
    const hasBall = ball.owner === p;

    // Movement: the intent vector, normalised so diagonals are not faster.
    let mx = intent.moveX;
    let my = intent.moveY;
    const len = Math.hypot(mx, my);
    if (len > 0) {
      mx /= len;
      my /= len;
      const effort = intent.sprint && !hasBall ? SPEED.sprint : 1;
      steer(p, p.x + mx * 120, p.y + my * 120, dt, effort);
      p.face = Math.atan2(my, mx);
    } else {
      steer(p, p.x, p.y, dt, 0);
    }

    if (hasBall) {
      if (intent.shootHeld) {
        state.charge = Math.min(1, state.charge + dt / BALL.maxCharge);
      }
      if (prevShootHeld && !intent.shootHeld && state.charge > 0.02 && p.kickCd <= 0) {
        // Released: strike toward the aim point, or at the far goal's corner.
        let tx;
        let ty;
        if (intent.aimActive) {
          tx = intent.aim.x;
          ty = intent.aim.y;
        } else {
          const goal = attackGoal(0);
          tx = goal.x;
          ty = goal.y + (p.y < goal.y ? 1 : -1) * 40;
        }
        events |= strike(p, tx, ty, BALL.shootSpeed * (0.45 + 0.55 * state.charge), 0.015);
        state.charge = 0;
      }
      if (intent.passTapped && p.kickCd <= 0) {
        const receiver = bestReceiver(p, intent.aimActive ? intent.aim : null);
        if (receiver) events |= passBall(p, receiver);
        state.charge = 0;
      }
    } else {
      state.charge = 0;
      if (intent.passTapped && ball.owner && ball.owner.team !== 0) {
        const carrier = ball.owner;
        if (dist(p.x, p.y, carrier.x, carrier.y) < PLAYER_RADIUS * 2 + 9 && p.tackleCd <= 0) {
          events |= tryTackle(p, carrier);
        }
      }
      if (intent.switchTapped) pickHumanFar();
    }
    prevShootHeld = intent.shootHeld;
    return events;
  }

  /** Manual switch: hand control to the next-nearest outfielder to the ball. */
  function pickHumanFar() {
    const sorted = players
      .filter((q) => q.team === 0 && q.role !== 'gk')
      .sort((a, b) => dist(a.x, a.y, state.ball.x, state.ball.y) - dist(b.x, b.y, state.ball.x, state.ball.y));
    const idx = sorted.indexOf(state.human);
    state.human = sorted[(idx + 1) % sorted.length];
  }

  // ---- ball and bodies -----------------------------------------------------------

  function moveBall(dt) {
    const ball = state.ball;
    let events = 0;
    if (ball.owner) {
      const o = ball.owner;
      const fx = Math.cos(o.face);
      const fy = Math.sin(o.face);
      ball.x = o.x + fx * BALL.dribbleDist;
      ball.y = o.y + fy * BALL.dribbleDist;
      ball.vx = o.vx;
      ball.vy = o.vy;
      return events;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    const decay = Math.exp(-BALL.friction * dt);
    ball.vx *= decay;
    ball.vy *= decay;
    if (Math.hypot(ball.vx, ball.vy) < 6) {
      ball.vx = 0;
      ball.vy = 0;
    }
    ball.looseT = Math.max(0, ball.looseT - dt);
    // After a goal (or at full time) the ball simply settles where it lies — no line rulings.
    if (state.phase === PHASE_GOAL || state.phase === PHASE_OVER) {
      ball.vx *= 0.8;
      ball.vy *= 0.8;
      return events;
    }

    // The posts: two small circles at each mouth's edges that ring when struck.
    for (const gx of [PITCH.left, PITCH.left + PITCH.width]) {
      for (const py of [MOUTH_TOP, MOUTH_BOT]) {
        const d = dist(ball.x, ball.y, gx, py);
        if (d < BALL_RADIUS + 5 && d > 0.01) {
          const nx = (ball.x - gx) / d;
          const ny = (ball.y - py) / d;
          const dot = ball.vx * nx + ball.vy * ny;
          if (dot < 0) {
            ball.vx -= 2 * dot * nx;
            ball.vy -= 2 * dot * ny;
            ball.vx *= 0.72;
            ball.vy *= 0.72;
            ball.x = gx + nx * (BALL_RADIUS + 5.5);
            ball.y = py + ny * (BALL_RADIUS + 5.5);
            events |= EVENT_POST;
          }
        }
      }
    }

    // Side lines: out for a throw-in to the other team.
    if (ball.y < PITCH.top - BALL_RADIUS || ball.y > PITCH.top + PITCH.height + BALL_RADIUS) {
      const side = ball.y < CENTRE_Y ? PITCH.top : PITCH.top + PITCH.height;
      startRestart('throw', 1 - state.lastTouch, clamp(ball.x, PITCH.left + 30, PITCH.left + PITCH.width - 30), side);
      return events;
    }
    // End lines: a goal, a corner or a goal kick.
    if (ball.x < PITCH.left - BALL_RADIUS || ball.x > PITCH.left + PITCH.width + BALL_RADIUS) {
      const left = ball.x < CENTRE_X;
      const inMouth = ball.y > MOUTH_TOP && ball.y < MOUTH_BOT;
      const concedeTeam = left ? 0 : 1;
      if (inMouth) {
        events |= onGoal(1 - concedeTeam);
        return events;
      }
      const attackTeam = 1 - concedeTeam;
      if (state.lastTouch === attackTeam) {
        // Attackers put it out: goal kick, the defending keeper restarts.
        startRestart('goalkick', concedeTeam, left ? PITCH.left + 60 : PITCH.left + PITCH.width - 60, CENTRE_Y);
      } else {
        // Defenders put it out: corner at the nearest end corner.
        const cy = ball.y < CENTRE_Y ? PITCH.top + 14 : PITCH.top + PITCH.height - 14;
        startRestart('corner', attackTeam, left ? PITCH.left + 14 : PITCH.left + PITCH.width - 14, cy);
      }
      return events;
    }
    return events;
  }

  function onGoal(scoringTeam) {
    state.score[scoringTeam] += 1;
    state.scorers.push(scoringTeam);
    state.phase = PHASE_GOAL;
    state.phaseT = 0;
    state.banner = 'GOAL!';
    state.bannerSub = `${TEAMS[scoringTeam].name}  ${state.score[0]} — ${state.score[1]}  ${TEAMS[1 - scoringTeam].name}`;
    state.ball.owner = null;
    return EVENT_GOAL;
  }

  /** Park the ball with a restart taker and freeze play briefly. */
  function startRestart(kind, team, x, y) {
    const ball = state.ball;
    ball.x = x;
    ball.y = y;
    ball.vx = 0;
    ball.vy = 0;
    ball.passTo = null;
    // The taker: nearest outfielder of the restarting team (the keeper for a goal kick).
    let taker = null;
    if (kind === 'goalkick') {
      taker = players.find((p) => p.team === team && p.role === 'gk');
    } else {
      let bestD = Infinity;
      for (const p of players) {
        if (p.team !== team || p.role === 'gk') continue;
        const d = dist(p.x, p.y, x, y);
        if (d < bestD) {
          bestD = d;
          taker = p;
        }
      }
    }
    taker.x = x + (x < CENTRE_X ? 14 : -14);
    taker.y = clamp(y, PITCH.top + 16, PITCH.top + PITCH.height - 16);
    ball.owner = taker;
    taker.holdT = -0.4; // a beat longer before a keeper launches a goal kick
    state.phase = PHASE_RESTART;
    state.phaseT = 0;
    state.banner = kind === 'throw' ? 'THROW-IN' : kind === 'corner' ? 'CORNER' : 'GOAL KICK';
    state.bannerSub = TEAMS[team].name;
    state.lastTouch = team;
  }

  /** Loose-ball collection: feet, keeper's hands, and hard shots that cannon off bodies. */
  function collectBall() {
    const ball = state.ball;
    if (ball.owner || state.phase !== PHASE_PLAY) return;
    const speed = Math.hypot(ball.vx, ball.vy);
    for (const p of players) {
      const d = dist(p.x, p.y, ball.x, ball.y);
      if (d > PLAYER_RADIUS + BALL_RADIUS + 3) continue;
      if (ball.looseT > 0 && speed > 120) continue;
      if (ball.passTo && ball.passTo.team !== p.team && speed > 240) continue; // a pass is not stolen mid-flight by a bystander
      if (speed > 660) {
        if (p.role === 'gk' && random() < 0.8) {
          ball.owner = p;
          p.holdT = 0;
          ball.passTo = null;
          state.lastTouch = p.team;
        } else {
          // Cannon off: reflect and shed pace.
          const nx = (ball.x - p.x) / (d || 1);
          const ny = (ball.y - p.y) / (d || 1);
          const dot = ball.vx * nx + ball.vy * ny;
          if (dot < 0) {
            ball.vx -= 2 * dot * nx;
            ball.vy -= 2 * dot * ny;
            ball.vx *= 0.42;
            ball.vy *= 0.42;
            ball.looseT = 0.18;
          }
        }
      } else {
        ball.owner = p;
        p.holdT = 0;
        ball.passTo = null;
        state.lastTouch = p.team;
      }
      if (ball.owner) break;
    }
  }

  function separatePlayers(dt) {
    for (let i = 0; i < players.length; i += 1) {
      for (let j = i + 1; j < players.length; j += 1) {
        const a = players[i];
        const b = players[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const min = PLAYER_RADIUS * 2 - 2;
        if (d > 0.01 && d < min) {
          const push = ((min - d) / 2) * Math.min(1, dt * 18);
          const nx = dx / d;
          const ny = dy / d;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }
    for (const p of players) {
      p.x = clamp(p.x, PITCH.left - 14, PITCH.left + PITCH.width + 14);
      p.y = clamp(p.y, PITCH.top + 8, PITCH.top + PITCH.height - 8);
    }
  }

  // ---- the step -------------------------------------------------------------------

  /**
   * Advance the match one fixed step. `intent` is the human's input (ignored in demo mode,
   * where the AI also drives team 0's players). Returns an event bitmask for sounds.
   */
  function step(dt, intent, demo = false) {
    let events = 0;
    state.time += dt;
    state.phaseT += dt;
    for (const p of players) {
      p.kickCd = Math.max(0, p.kickCd - dt);
      p.tackleCd = Math.max(0, p.tackleCd - dt);
    }

    switch (state.phase) {
      case PHASE_TITLE: {
        // The demo match plays itself behind the title.
        for (const p of players) events |= aiControl(p, dt);
        break;
      }
      case PHASE_KICKOFF: {
        if (state.phaseT > 1.15) {
          state.phase = PHASE_PLAY;
          state.phaseT = 0;
          state.banner = '';
          events |= EVENT_WHISTLE;
        }
        break;
      }
      case PHASE_PLAY: {
        state.clock += dt;
        if (!demo) {
          if (state.ball.owner && state.ball.owner.team !== 0 && state.human === state.ball.owner) pickHuman();
          if (!state.human || state.human.role === 'gk') pickHuman();
          if (state.ball.owner && state.ball.owner.team === 0) state.human = state.ball.owner;
        }
        for (const p of players) {
          if (!demo && p === state.human) events |= humanControl(p, intent, dt);
          else events |= aiControl(p, dt);
        }
        if (state.clock >= MATCH_SECONDS) {
          state.phase = PHASE_OVER;
          state.phaseT = 0;
          state.banner = 'FULL TIME';
          state.bannerSub = resultLine();
          events |= EVENT_FULLTIME;
        }
        break;
      }
      case PHASE_GOAL: {
        // A short celebration: everyone drifts back toward shape, then kickoff to the
        // team that conceded.
        for (const p of players) {
          const t = formationTarget(p);
          steer(p, t.x, t.y, dt, 0.45);
        }
        if (state.phaseT > 2.3) {
          placeForKickoff(state.scorers[state.scorers.length - 1] === 0 ? 1 : 0);
          state.phase = PHASE_KICKOFF;
          state.phaseT = 0;
          state.banner = 'KICK OFF';
          state.bannerSub = '';
          if (!demo) pickHuman();
        }
        break;
      }
      case PHASE_RESTART: {
        // Players drift back toward shape while the taker composes the restart.
        for (const p of players) {
          if (state.ball.owner === p) continue;
          const t = p.role === 'gk' ? gkTarget(p) : formationTarget(p);
          steer(p, t.x, t.y, dt, 0.7);
        }
        if (state.phaseT > 0.85) {
          state.phase = PHASE_PLAY;
          state.phaseT = 0;
          state.banner = '';
          const taker = state.ball.owner;
          if (taker && taker.role === 'gk') {
            const tx = CENTRE_X + (taker.team === 0 ? 1 : -1) * range(random, 160, 300);
            const ty = range(random, PITCH.top + 100, PITCH.top + PITCH.height - 100);
            events |= strike(taker, tx, ty, BALL.clearSpeed, 0.05);
          } else if (taker) {
            const receiver = bestReceiver(taker, null);
            if (receiver) events |= passBall(taker, receiver);
          }
        }
        break;
      }
      case PHASE_OVER: {
        // Winners bounce, losers trudge: everyone slows to a wander around their spot.
        for (const p of players) {
          const t = formationTarget(p);
          steer(p, t.x, t.y, dt, 0.25);
        }
        break;
      }
      default:
        break;
    }

    // Integrate bodies, then the ball, then feet meeting it.
    if (state.phase !== PHASE_KICKOFF) {
      for (const p of players) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      separatePlayers(dt);
    }
    events |= moveBall(dt);
    if (state.phase === PHASE_PLAY || state.phase === PHASE_TITLE) collectBall();

    // Keep the human on the ball's owner when we have it, and on the chase when we do not.
    if (!demo && state.phase === PHASE_PLAY) {
      if (state.ball.owner && state.ball.owner.team === 0) state.human = state.ball.owner;
    }
    return events;
  }

  function resultLine() {
    const [a, b] = state.score;
    if (a > b) return `${TEAMS[0].name} WIN ${a} — ${b}`;
    if (b > a) return `${TEAMS[1].name} WIN ${a} — ${b}`;
    return `HONOURS EVEN, ${a} — ${b}`;
  }

  reset();
  return { state, reset, startMatch, step, resultLine, homeSpot };
}

export const PHASES = { PHASE_TITLE, PHASE_KICKOFF, PHASE_PLAY, PHASE_GOAL, PHASE_RESTART, PHASE_OVER };
