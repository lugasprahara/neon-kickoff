// Painting Neon Kickoff: a floodlit arena at night. The stadium (crowd, boards, glow) is
// rendered once to an offscreen canvas; each frame then draws the striped pitch, the goals,
// the players with their neon-trimmed kits, the ball and the broadcast furniture — scoreboard,
// clock, banners — and, over the top, the title, pause and full-time screens.

import { BALL_RADIUS, MATCH_SECONDS, PITCH, PLAYER_RADIUS, STAGE, TEAMS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const CX = PITCH.left + PITCH.width / 2;
const CY = PITCH.top + PITCH.height / 2;
const MOUTH_TOP = CY - PITCH.goalMouth / 2;
const MOUTH_BOT = CY + PITCH.goalMouth / 2;
const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** The stadium backdrop, painted once: stands of tiny crowd lights, boards, floodlight bloom. */
function paintBackdrop() {
  const c = document.createElement('canvas');
  c.width = STAGE.width;
  c.height = STAGE.height;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, STAGE.height);
  grad.addColorStop(0, '#070b1a');
  grad.addColorStop(0.5, '#0a1024');
  grad.addColorStop(1, '#05070f');
  g.fillStyle = grad;
  g.fillRect(0, 0, STAGE.width, STAGE.height);

  // The crowd: thousands of dim dots, denser and brighter near the pitch, in both kits' hues.
  let seed = 1234567;
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  const palette = ['#3d5a80', '#5b7fa6', '#2b4a73', '#7a6a9e', '#4a7a8c', '#8c7a4a', '#a65b7a'];
  for (let i = 0; i < 5200; i += 1) {
    const x = rnd() * STAGE.width;
    const y = rnd() * STAGE.height;
    const dx = Math.max(0, Math.abs(x - CX) - PITCH.width / 2);
    const dy = Math.max(0, Math.abs(y - CY) - PITCH.height / 2);
    const d = Math.hypot(dx, dy);
    if (d < 26) continue; // the apron stays clear
    const fade = Math.max(0.12, 1 - d / 460);
    g.globalAlpha = (0.25 + rnd() * 0.6) * fade;
    g.fillStyle = palette[Math.floor(rnd() * palette.length)];
    g.fillRect(x, y, 2.2, 2.2);
  }
  g.globalAlpha = 1;

  // Floodlight bloom in the corners.
  for (const [fx, fy] of [[60, 40], [STAGE.width - 60, 40], [60, STAGE.height - 40], [STAGE.width - 60, STAGE.height - 40]]) {
    const rg = g.createRadialGradient(fx, fy, 4, fx, fy, 300);
    rg.addColorStop(0, 'rgba(190,230,255,0.20)');
    rg.addColorStop(1, 'rgba(190,230,255,0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, STAGE.width, STAGE.height);
  }

  // Advertising boards around the pitch, all house brands of this little world.
  const boards = [
    ['VOLT COLA', '#1fd6f2'],
    ['NEON CITY FC', '#ff3df0'],
    ['GLOW TYRES', '#8dff57'],
    ['PIXEL BANK', '#ffb02e'],
    ['SOLAR FC', '#ffb02e'],
    ['MIDNIGHT NOODLES', '#ff3df0'],
  ];
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const topBoards = 6;
  for (let i = 0; i < topBoards; i += 1) {
    const w = PITCH.width / topBoards;
    const x = PITCH.left + i * w;
    const [text, colour] = boards[i % boards.length];
    g.fillStyle = 'rgba(8,12,26,0.9)';
    g.fillRect(x + 3, PITCH.top - 34, w - 6, 24);
    g.strokeStyle = colour;
    g.globalAlpha = 0.5;
    g.strokeRect(x + 3, PITCH.top - 34, w - 6, 24);
    g.globalAlpha = 1;
    g.fillStyle = colour;
    g.font = `700 13px ${FONT}`;
    g.fillText(text, x + w / 2, PITCH.top - 21);
  }
  for (let i = 0; i < topBoards; i += 1) {
    const w = PITCH.width / topBoards;
    const x = PITCH.left + i * w;
    const [text, colour] = boards[(i + 3) % boards.length];
    g.fillStyle = 'rgba(8,12,26,0.9)';
    g.fillRect(x + 3, PITCH.top + PITCH.height + 10, w - 6, 24);
    g.strokeStyle = colour;
    g.globalAlpha = 0.5;
    g.strokeRect(x + 3, PITCH.top + PITCH.height + 10, w - 6, 24);
    g.globalAlpha = 1;
    g.fillStyle = colour;
    g.font = `700 13px ${FONT}`;
    g.fillText(text, x + w / 2, PITCH.top + PITCH.height + 23);
  }
  return c;
}

function paintPitch(ctx) {
  const { left, top, width, height } = PITCH;
  // Mowing stripes along the length of the pitch.
  const stripes = 14;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#0d7a38' : '#0a6c31';
    ctx.fillRect(left + (width / stripes) * i, top, width / stripes + 1, height);
  }
  // A soft sheen from the floodlights.
  const sheen = ctx.createRadialGradient(CX, CY, 80, CX, CY, 760);
  sheen.addColorStop(0, 'rgba(255,255,255,0.10)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.16)');
  ctx.fillStyle = sheen;
  ctx.fillRect(left, top, width, height);

  // The goals first, behind the lines: box nets with a white frame.
  for (const side of [0, 1]) {
    const gx = side === 0 ? left : left + width;
    const dir = side === 0 ? -1 : 1;
    const nx = gx + dir * PITCH.goalDepth;
    ctx.fillStyle = 'rgba(200,230,255,0.10)';
    ctx.fillRect(Math.min(gx, nx), MOUTH_TOP, PITCH.goalDepth, PITCH.goalMouth);
    ctx.strokeStyle = 'rgba(220,240,255,0.35)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(gx + (dir * PITCH.goalDepth * i) / 4, MOUTH_TOP);
      ctx.lineTo(gx + (dir * PITCH.goalDepth * i) / 4, MOUTH_BOT);
      ctx.stroke();
    }
    for (let i = 1; i < 6; i += 1) {
      const y = MOUTH_TOP + (PITCH.goalMouth * i) / 6;
      ctx.beginPath();
      ctx.moveTo(gx, y);
      ctx.lineTo(nx, y);
      ctx.stroke();
    }
    ctx.strokeStyle = '#f4faff';
    ctx.lineWidth = 4;
    ctx.shadowColor = 'rgba(160,220,255,0.8)';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(nx, MOUTH_TOP);
    ctx.lineTo(gx, MOUTH_TOP);
    ctx.lineTo(gx, MOUTH_BOT);
    ctx.lineTo(nx, MOUTH_BOT);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  // Lines, glowing faintly cyan-white.
  ctx.strokeStyle = 'rgba(240,255,250,0.92)';
  ctx.lineWidth = 3;
  ctx.shadowColor = 'rgba(120,240,255,0.55)';
  ctx.shadowBlur = 7;
  ctx.strokeRect(left, top, width, height);
  ctx.beginPath();
  ctx.moveTo(CX, top);
  ctx.lineTo(CX, top + height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CX, CY, 78, 0, Math.PI * 2);
  ctx.stroke();
  for (const side of [0, 1]) {
    const dir = side === 0 ? 1 : -1;
    const gx = side === 0 ? left : left + width;
    ctx.strokeRect(
      Math.min(gx, gx + dir * PITCH.boxWidth),
      CY - PITCH.boxHeight / 2,
      PITCH.boxWidth,
      PITCH.boxHeight,
    );
    ctx.strokeRect(
      Math.min(gx, gx + dir * (PITCH.boxWidth * 0.38)),
      CY - PITCH.boxHeight * 0.28,
      PITCH.boxWidth * 0.38,
      PITCH.boxHeight * 0.56,
    );
    ctx.beginPath();
    ctx.arc(gx + dir * PITCH.spotDist, CY, 4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(240,255,250,0.92)';
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(CX, CY, 4, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(240,255,250,0.92)';
  ctx.fill();
  ctx.shadowBlur = 0;
}

function paintPlayer(ctx, p, state) {
  const team = TEAMS[p.team];
  const kit = p.role === 'gk' ? team.gkKit : team.kit;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(p.x + 3, p.y + 6, PLAYER_RADIUS, PLAYER_RADIUS * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  // The human's marker: a pulsing ring and a chevron overhead.
  if (state.human === p && state.phase !== 'over') {
    const pulse = 1 + Math.sin(state.time * 6) * 0.12;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.shadowColor = team.glow;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(p.x, p.y, (PLAYER_RADIUS + 6) * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    const bob = Math.sin(state.time * 6) * 2;
    ctx.beginPath();
    ctx.moveTo(p.x - 6, p.y - PLAYER_RADIUS - 16 + bob);
    ctx.lineTo(p.x + 6, p.y - PLAYER_RADIUS - 16 + bob);
    ctx.lineTo(p.x, p.y - PLAYER_RADIUS - 9 + bob);
    ctx.closePath();
    ctx.fill();
  }
  // Body: a kit disc with a darker shorts band and a trim ring.
  const grad = ctx.createRadialGradient(p.x - 4, p.y - 5, 3, p.x, p.y, PLAYER_RADIUS + 2);
  grad.addColorStop(0, kit);
  grad.addColorStop(1, team.kitDark);
  ctx.fillStyle = p.role === 'gk' ? kit : grad;
  ctx.shadowColor = team.glow;
  ctx.shadowBlur = 9;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_RADIUS - 1.5, 0, Math.PI * 2);
  ctx.stroke();
  // Facing tick.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.x + Math.cos(p.face) * (PLAYER_RADIUS - 5), p.y + Math.sin(p.face) * (PLAYER_RADIUS - 5));
  ctx.lineTo(p.x + Math.cos(p.face) * (PLAYER_RADIUS + 3), p.y + Math.sin(p.face) * (PLAYER_RADIUS + 3));
  ctx.stroke();
  // Head and shirt number.
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath();
  ctx.arc(p.x, p.y, 5.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(4,10,18,0.85)';
  ctx.font = `800 9px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + PLAYER_RADIUS - 4.5);
}

function paintBall(ctx, ball, trail) {
  for (let i = 0; i < trail.length; i += 1) {
    const t = trail[i];
    ctx.globalAlpha = (i / trail.length) * 0.16;
    ctx.fillStyle = '#bff3ff';
    ctx.beginPath();
    ctx.arc(t.x, t.y, BALL_RADIUS * (0.4 + (i / trail.length) * 0.6), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(ball.x + 2, ball.y + 5, BALL_RADIUS, BALL_RADIUS * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  const speed = Math.hypot(ball.vx, ball.vy);
  ctx.fillStyle = '#fbfdff';
  ctx.shadowColor = 'rgba(160,230,255,0.9)';
  ctx.shadowBlur = speed > 240 ? 16 : 7;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, BALL_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#12202e';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, 2.6, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2 + ball.x * 0.02;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * 5.4, ball.y + Math.sin(a) * 5.4, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function clockText(clock) {
  const s = Math.min(MATCH_SECONDS, Math.floor(clock));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function paintScoreboard(ctx, state) {
  const w = 560;
  const h = 54;
  const x = CX - w / 2;
  const y = 6;
  ctx.fillStyle = 'rgba(5,9,20,0.86)';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,240,255,0.5)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 12);
  ctx.stroke();
  ctx.textBaseline = 'middle';
  // Team chips.
  for (const side of [0, 1]) {
    const team = TEAMS[side];
    const chipX = side === 0 ? x + 14 : x + w - 14 - 118;
    ctx.fillStyle = team.kit;
    roundRect(ctx, chipX, y + 10, 34, 34, 7);
    ctx.fill();
    ctx.fillStyle = '#04121c';
    ctx.font = `900 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(team.short, chipX + 17, y + h / 2 + 1);
    ctx.fillStyle = '#eaf7ff';
    ctx.font = `800 14px ${FONT}`;
    ctx.textAlign = side === 0 ? 'left' : 'right';
    ctx.fillText(team.name, side === 0 ? chipX + 44 : chipX - 8, y + h / 2 + 1);
  }
  // The score, big in the middle.
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 25px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(120,240,255,0.8)';
  ctx.shadowBlur = 12;
  ctx.fillText(`${state.score[0]} — ${state.score[1]}`, CX, y + h / 2 - 6);
  ctx.shadowBlur = 0;
  // The clock under the score.
  ctx.fillStyle = '#9fdcff';
  ctx.font = `700 14px ${FONT}`;
  ctx.fillText(clockText(state.clock), CX, y + h - 9);
}

function paintBanner(ctx, state) {
  if (!state.banner) return;
  const fade = state.phase === 'goal' ? Math.min(1, state.phaseT * 3) : Math.min(1, state.phaseT * 5);
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 74px ${FONT}`;
  ctx.shadowColor = state.phase === 'goal' ? 'rgba(255,61,240,0.95)' : 'rgba(120,240,255,0.9)';
  ctx.shadowBlur = 34;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(state.banner, CX, CY - 120);
  ctx.shadowBlur = 0;
  if (state.bannerSub) {
    ctx.font = `700 24px ${FONT}`;
    ctx.fillStyle = '#d9f4ff';
    ctx.fillText(state.bannerSub, CX, CY - 72);
  }
  ctx.restore();
}

function paintCharge(ctx, state) {
  if (state.charge <= 0 || !state.human) return;
  const p = state.human;
  const w = 46;
  ctx.fillStyle = 'rgba(5,9,20,0.8)';
  roundRect(ctx, p.x - w / 2, p.y - PLAYER_RADIUS - 34, w, 8, 4);
  ctx.fill();
  ctx.fillStyle = state.charge > 0.85 ? '#ff3df0' : '#1fd6f2';
  roundRect(ctx, p.x - w / 2 + 1.5, p.y - PLAYER_RADIUS - 32.5, (w - 3) * state.charge, 5, 2.5);
  ctx.fill();
}

function paintTitle(ctx, state, lastLine) {
  const grad = ctx.createLinearGradient(0, 0, 0, STAGE.height);
  grad.addColorStop(0, 'rgba(4,6,16,0.62)');
  grad.addColorStop(0.55, 'rgba(4,6,16,0.30)');
  grad.addColorStop(1, 'rgba(4,6,16,0.72)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // The wordmark, two-tone neon.
  ctx.font = `900 96px ${FONT}`;
  ctx.shadowColor = 'rgba(31,214,242,0.95)';
  ctx.shadowBlur = 42;
  ctx.fillStyle = '#eafcff';
  ctx.fillText('NEON', CX - 148, 128);
  ctx.shadowColor = 'rgba(255,61,240,0.95)';
  ctx.fillStyle = '#ffe9fd';
  ctx.fillText('KICKOFF', CX + 178, 128);
  ctx.shadowBlur = 0;
  ctx.font = `600 21px ${FONT}`;
  ctx.fillStyle = '#bfe9ff';
  ctx.fillText('Five-a-side under the floodlights. Three minutes, two clubs, one glowing ball.', CX, 184);
  // Controls card.
  const w = 560;
  const h = 168;
  const x = CX - w / 2;
  const y = STAGE.height - h - 42;
  ctx.fillStyle = 'rgba(5,9,20,0.85)';
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,240,255,0.45)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 14);
  ctx.stroke();
  ctx.font = `700 17px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  const pulse = 0.72 + Math.sin(state.time * 4) * 0.28;
  ctx.globalAlpha = pulse;
  ctx.fillText('CLICK OR PRESS ENTER TO PLAY', CX, y + 30);
  ctx.globalAlpha = 1;
  ctx.font = `500 15px ${FONT}`;
  ctx.fillStyle = '#a9cfe8';
  const lines = [
    'Move  WASD / Arrows        Sprint  Shift        Switch player  C',
    'Shoot  hold + release Space, or hold + release Left Click (aim with the mouse)',
    'Pass / Tackle  X or Right Click        Pause  P',
  ];
  lines.forEach((line, i) => ctx.fillText(line, CX, y + 66 + i * 28));
  if (lastLine) {
    ctx.font = `600 14px ${FONT}`;
    ctx.fillStyle = '#7fa8c9';
    ctx.fillText(`Last match: ${lastLine}`, CX, y + h - 14);
  }
}

function paintOver(ctx, state, resultLine) {
  ctx.fillStyle = 'rgba(3,5,12,0.66)';
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);
  const w = 620;
  const h = 300;
  const x = CX - w / 2;
  const y = CY - h / 2 - 10;
  ctx.fillStyle = 'rgba(6,10,22,0.94)';
  roundRect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,240,255,0.6)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 18);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 25px ${FONT}`;
  ctx.fillStyle = '#9fdcff';
  ctx.fillText('F U L L   T I M E', CX, y + 44);
  ctx.font = `900 64px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(120,240,255,0.85)';
  ctx.shadowBlur = 24;
  ctx.fillText(`${state.score[0]} — ${state.score[1]}`, CX, y + 116);
  ctx.shadowBlur = 0;
  ctx.font = `800 27px ${FONT}`;
  const winner = state.score[0] === state.score[1] ? null : state.score[0] > state.score[1] ? 0 : 1;
  ctx.fillStyle = winner === null ? '#d9f4ff' : TEAMS[winner].kit;
  ctx.fillText(resultLine, CX, y + 172);
  ctx.font = `600 16px ${FONT}`;
  ctx.fillStyle = '#a9cfe8';
  ctx.fillText(`${TEAMS[0].name}  vs  ${TEAMS[1].name} — three minutes, settled`, CX, y + 208);
  ctx.font = `700 18px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  const pulse = 0.72 + Math.sin(state.time * 4) * 0.28;
  ctx.globalAlpha = pulse;
  ctx.fillText('PRESS ENTER OR CLICK TO PLAY AGAIN', CX, y + h - 34);
  ctx.globalAlpha = 1;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const backdrop = paintBackdrop();
  const trail = [];
  let lastPhase = '';

  function fit() {
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const scale = Math.min(canvas.width / STAGE.width, canvas.height / STAGE.height);
    return {
      scale,
      ox: (canvas.width - STAGE.width * scale) / 2,
      oy: (canvas.height - STAGE.height * scale) / 2,
    };
  }

  return {
    /** Convert a client (CSS pixel) point to stage coordinates, for mouse aim. */
    toStage(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      const scale = Math.min(canvas.width / STAGE.width, canvas.height / STAGE.height);
      const ox = (canvas.width - STAGE.width * scale) / 2;
      const oy = (canvas.height - STAGE.height * scale) / 2;
      return {
        x: ((clientX - rect.left) * dpr - ox) / scale,
        y: ((clientY - rect.top) * dpr - oy) / scale,
      };
    },
    draw(state, screen, opts = {}) {
      const { scale, ox, oy } = fit();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#05070f';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(scale, 0, 0, scale, ox, oy);

      // A goal flash: the whole arena breathes magenta for a beat.
      if (state.phase !== lastPhase) {
        lastPhase = state.phase;
      }
      ctx.drawImage(backdrop, 0, 0);
      paintPitch(ctx);
      if (state.phase === 'goal') {
        ctx.fillStyle = `rgba(255,61,240,${0.10 * Math.max(0, 1 - state.phaseT / 2.3)})`;
        ctx.fillRect(PITCH.left, PITCH.top, PITCH.width, PITCH.height);
      }

      // Ball trail for fast loose balls.
      if (!state.ball.owner && Math.hypot(state.ball.vx, state.ball.vy) > 200) {
        trail.push({ x: state.ball.x, y: state.ball.y });
        if (trail.length > 9) trail.shift();
      } else if (trail.length > 0) {
        trail.shift();
      }

      // Players in y order so lower ones overlap upper ones naturally.
      const sorted = [...state.players].sort((a, b) => a.y - b.y);
      for (const p of sorted) paintPlayer(ctx, p, state);
      paintBall(ctx, state.ball, trail);
      paintCharge(ctx, state);
      paintScoreboard(ctx, state);
      // Match banners belong to the match screens only — the title and full-time cards
      // carry their own headlines, and a stray "CORNER" behind them is just noise.
      if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) paintBanner(ctx, state);

      if (screen === SCREEN_TITLE) paintTitle(ctx, state, opts.lastLine ?? '');
      else if (screen === SCREEN_OVER) paintOver(ctx, state, opts.resultLine ?? '');
      else if (screen === SCREEN_PAUSED) {
        ctx.fillStyle = 'rgba(3,5,12,0.6)';
        ctx.fillRect(0, 0, STAGE.width, STAGE.height);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `900 54px ${FONT}`;
        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = 'rgba(120,240,255,0.85)';
        ctx.shadowBlur = 22;
        ctx.fillText('PAUSED', CX, CY - 16);
        ctx.shadowBlur = 0;
        ctx.font = `600 17px ${FONT}`;
        ctx.fillStyle = '#bfe9ff';
        ctx.fillText('Press P to resume', CX, CY + 30);
      } else if (screen === SCREEN_PLAY) {
        // A fading controls hint in the opening seconds of a real match.
        const hint = opts.hintT ?? 0;
        if (hint > 0) {
          ctx.globalAlpha = Math.min(0.85, hint);
          ctx.font = `600 14px ${FONT}`;
          ctx.textAlign = 'center';
          ctx.fillStyle = '#cfeeff';
          ctx.fillText('WASD move · Shift sprint · Space shoot · X pass · mouse aims', CX, STAGE.height - 14);
          ctx.globalAlpha = 1;
        }
      }
    },
  };
}
