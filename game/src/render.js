// Canvas rendering: terrain board, unit silhouettes, overlays, effects.
import { COLS, ROWS, TILE, BOARD_X, BOARD_Y, TERRAIN, CLASSES, STATUS_INFO } from './config.js';
import { terrainAt, key } from './world.js';

export const tileCenter = (x, y) => ({ x: BOARD_X + x * TILE + TILE / 2, y: BOARD_Y + y * TILE + TILE / 2 });

function drawTerrainTile(ctx, state, x, y, time) {
  const ch = state.rows[y][x], t = TERRAIN[ch];
  const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
  ctx.fillStyle = (x + y) % 2 ? t.color : t.dark;
  ctx.fillRect(px, py, TILE, TILE);
  ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
  ctx.save(); ctx.translate(px + TILE / 2, py + TILE / 2);
  if (ch === '~') { // animated ripples
    ctx.strokeStyle = 'rgba(190,235,255,0.55)'; ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      const off = Math.sin(time / 500 + x + i) * 4;
      ctx.arc(off, i * 14, 13, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    }
  } else if (ch === 'F') { // bellwood pines
    for (const [ox, oy, s] of [[-14, 8, 1], [12, 10, 0.8], [0, -8, 1.15]]) {
      ctx.fillStyle = '#1e4028';
      ctx.beginPath(); ctx.moveTo(ox, oy - 20 * s); ctx.lineTo(ox - 12 * s, oy + 10 * s); ctx.lineTo(ox + 12 * s, oy + 10 * s); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd76a'; ctx.beginPath(); ctx.arc(ox, oy - 20 * s, 2.6, 0, 7); ctx.fill();
    }
  } else if (ch === '^') {
    ctx.fillStyle = 'rgba(70,58,38,0.8)';
    ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(-20, 16); ctx.lineTo(20, 16); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f4ecd8';
    ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(-7, -4); ctx.lineTo(7, -4); ctx.closePath(); ctx.fill();
  } else if (ch === 'R') {
    ctx.fillStyle = 'rgba(40,38,46,0.75)';
    ctx.fillRect(-18, -4, 12, 20); ctx.fillRect(2, -14, 12, 30); ctx.fillRect(-8, 8, 22, 8);
    ctx.fillStyle = 'rgba(220,220,230,0.5)'; ctx.fillRect(2, -14, 12, 4);
  } else if (ch === 'B') { // bell tile
    ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 19, 0, 7); ctx.stroke();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.moveTo(-8, 8); ctx.quadraticCurveTo(-8, -12, 0, -12);
    ctx.quadraticCurveTo(8, -12, 8, 8); ctx.lineTo(11, 13); ctx.lineTo(-11, 13); ctx.closePath(); ctx.fill();
  } else if (ch === '#') {
    ctx.fillStyle = '#242a33'; ctx.fillRect(-TILE / 2, -TILE / 2, TILE, TILE);
    ctx.strokeStyle = 'rgba(150,180,210,0.35)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-24, -10); ctx.lineTo(24, -10); ctx.moveTo(-24, 8); ctx.lineTo(24, 8); ctx.stroke();
  } else { // causeway stones
    ctx.fillStyle = 'rgba(0,0,0,0.10)';
    ctx.fillRect(-22, -18, 18, 12); ctx.fillRect(6, 4, 20, 12);
  }
  ctx.restore();
}

export function drawBoard(ctx, state, view, time) {
  // backdrop glow + frame
  ctx.fillStyle = '#10151d'; ctx.fillRect(BOARD_X - 8, BOARD_Y - 8, COLS * TILE + 16, ROWS * TILE + 16);
  ctx.strokeStyle = '#b08a3e'; ctx.lineWidth = 3;
  ctx.strokeRect(BOARD_X - 8, BOARD_Y - 8, COLS * TILE + 16, ROWS * TILE + 16);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTerrainTile(ctx, state, x, y, time);
  // overlays: move blue, attack red, ability purple, telegraph dark red
  const paint = (tiles, fill, stroke) => {
    for (const t of tiles) {
      const px = BOARD_X + t.x * TILE, py = BOARD_Y + t.y * TILE;
      ctx.fillStyle = fill; ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6); }
    }
  };
  paint(view.moveTiles || [], 'rgba(60,140,255,0.42)', 'rgba(160,210,255,0.95)');
  paint(view.attackTiles || [], 'rgba(255,55,45,0.50)', 'rgba(255,170,150,1)');
  paint(view.abilityTiles || [], 'rgba(175,85,255,0.50)', 'rgba(230,190,255,1)');
  paint(state.telegraph || [], 'rgba(200,20,30,0.45)', '#ff5a4e');
  if ((state.telegraph || []).length) {
    const t = state.telegraph[Math.floor(state.telegraph.length / 2)];
    const c = tileCenter(t.x, t.y);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 15px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('SLAM!', c.x, c.y - 22);
  }
  // path preview
  if (view.path && view.path.length > 1) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.setLineDash([8, 6]); ctx.beginPath();
    view.path.forEach((p, i) => { const c = tileCenter(p.x, p.y); i ? ctx.lineTo(c.x, c.y) : ctx.moveTo(c.x, c.y); });
    ctx.stroke(); ctx.setLineDash([]);
  }
  // cursor
  if (view.cursor) {
    const px = BOARD_X + view.cursor.x * TILE, py = BOARD_Y + view.cursor.y * TILE;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.strokeRect(px + 2, py + 2, TILE - 4, TILE - 4);
  }
  const sorted = [...state.units].filter(u => !u.dead).sort((a, b) => a.py - b.py);
  for (const u of sorted) drawUnit(ctx, u, view.activeId === u.id, view.selectedId === u.id, time);
  drawEffects(ctx, view.effects || []);
}

// Distinct silhouette per class, drawn from primitives.
function drawSilhouette(ctx, cls, c) {
  ctx.fillStyle = c.color; ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 2;
  const body = (w, h) => { ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2 + 6, w, h, 8); ctx.fill(); ctx.stroke(); };
  if (cls === 'warden') { body(30, 32); ctx.fillStyle = c.accent; ctx.fillRect(-19, -8, 10, 26); ctx.strokeRect(-19, -8, 10, 26); }
  else if (cls === 'lancer') { body(24, 30); ctx.strokeStyle = '#e8e8e8'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(10, 16); ctx.lineTo(26, -24); ctx.stroke(); ctx.fillStyle = c.accent; ctx.beginPath(); ctx.moveTo(26, -24); ctx.lineTo(18, -16); ctx.lineTo(28, -14); ctx.closePath(); ctx.fill(); }
  else if (cls === 'arbalist') { body(24, 28); ctx.strokeStyle = '#5a3d22'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(14, 0, 15, -1.2, 1.2); ctx.stroke(); ctx.strokeStyle = '#ddd'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(19, -14); ctx.lineTo(19, 14); ctx.stroke(); }
  else if (cls === 'tidecaller') { ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(15, 20); ctx.lineTo(-15, 20); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.strokeStyle = c.accent; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(16, 18); ctx.lineTo(16, -18); ctx.stroke(); ctx.fillStyle = '#7fd8ff'; ctx.beginPath(); ctx.arc(16, -21, 5, 0, 7); ctx.fill(); }
  else if (cls === 'ember') { ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(16, 20); ctx.lineTo(-16, 20); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#ffb35c'; ctx.beginPath(); ctx.arc(14, -8, 7, 0, 7); ctx.fill(); ctx.fillStyle = '#fff0c2'; ctx.beginPath(); ctx.arc(14, -8, 3.5, 0, 7); ctx.fill(); }
  else if (cls === 'skitter') { ctx.beginPath(); ctx.ellipse(0, 8, 19, 12, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.strokeStyle = c.color; ctx.lineWidth = 3; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(s * 12, 6 + i * 5); ctx.lineTo(s * 24, 14 + i * 5); ctx.stroke(); } }
  else if (cls === 'bellringer') { body(26, 32); ctx.fillStyle = c.accent; ctx.beginPath(); ctx.moveTo(-9, -24); ctx.quadraticCurveTo(0, -36, 9, -24); ctx.lineTo(12, -14); ctx.lineTo(-12, -14); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  else if (cls === 'abbot') { body(38, 40); ctx.fillStyle = c.accent; ctx.beginPath(); ctx.moveTo(-13, -30); ctx.quadraticCurveTo(0, -48, 13, -30); ctx.lineTo(17, -16); ctx.lineTo(-17, -16); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#7fd8ff'; ctx.fillRect(-16, 14, 32, 5); }
  else if (cls === 'archer') { body(24, 28); ctx.strokeStyle = '#c9b8ff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(-14, 0, 14, 1.9, 4.4); ctx.stroke(); }
  else { body(28, 32); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(-10, -2, 20, 5); } // husk
  // head + eyes
  ctx.fillStyle = '#f2d5b8'; ctx.beginPath(); ctx.arc(0, -14, 8, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = c.side === 'enemy' ? '#ff5a4e' : '#222';
  ctx.beginPath(); ctx.arc(-3, -14, 1.6, 0, 7); ctx.arc(3, -14, 1.6, 0, 7); ctx.fill();
  ctx.fillStyle = c.accent; ctx.fillRect(-8, -23, 16, 4); // class band
}

export function drawUnit(ctx, unit, isActive, isSelected, time) {
  const c = CLASSES[unit.cls];
  const cx = BOARD_X + unit.px * TILE + TILE / 2 + unit.lungeX;
  const cy = BOARD_Y + unit.py * TILE + TILE / 2 + unit.lungeY + Math.sin(time / 400 + unit.id) * 1.5;
  ctx.save(); ctx.translate(cx, cy);
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(0, 22, 17, 6, 0, 0, 7); ctx.fill();
  if (isActive) { ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(0, 20, 24, 9, 0, 0, 7); ctx.stroke();
    ctx.fillStyle = '#ffd76a'; ctx.beginPath(); ctx.moveTo(0, -38); ctx.lineTo(-8, -50); ctx.lineTo(8, -50); ctx.closePath(); ctx.fill(); }
  if (isSelected && !isActive) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(0, 20, 22, 8, 0, 0, 7); ctx.stroke(); }
  if (unit.flash > 0) { ctx.globalAlpha = 0.65; }
  drawSilhouette(ctx, unit.cls, c);
  ctx.globalAlpha = 1;
  ctx.restore();
  // name + HP bar
  const w = 54, bx = cx - w / 2, by = cy - 46;
  ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(bx - 2, by - 11, w + 4, 24);
  ctx.fillStyle = c.side === 'hero' ? '#bfe3ff' : '#ffc4bc';
  ctx.fillText(unit.name, cx, by);
  ctx.fillStyle = '#3a3a3a'; ctx.fillRect(bx, by + 3, w, 7);
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#58c96b' : frac > 0.25 ? '#e8b93e' : '#e04b3a';
  ctx.fillRect(bx, by + 3, w * frac, 7);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 9px system-ui';
  ctx.fillText(unit.hp + '/' + unit.maxHp, cx, by + 10);
  // status labels
  const sts = Object.keys(unit.status);
  sts.forEach((s, i) => {
    ctx.font = 'bold 9px system-ui';
    const label = STATUS_INFO[s].label, tw = ctx.measureText(label).width + 8;
    ctx.fillStyle = 'rgba(10,14,20,0.85)'; ctx.fillRect(cx - tw / 2, cy + 26 + i * 13, tw, 12);
    ctx.fillStyle = STATUS_INFO[s].color; ctx.fillText(label, cx, cy + 35 + i * 13);
  });
}

export function drawEffects(ctx, effects) {
  for (const e of effects) {
    if (e.kind === 'text') {
      ctx.globalAlpha = Math.min(1, e.life / 30);
      ctx.font = 'bold ' + (e.big ? 26 : 19) + 'px system-ui'; ctx.textAlign = 'center';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.8)';
      ctx.strokeText(e.text, e.x, e.y); ctx.fillStyle = e.color; ctx.fillText(e.text, e.x, e.y);
      ctx.globalAlpha = 1;
    } else if (e.kind === 'particle') {
      ctx.globalAlpha = Math.min(1, e.life / 25); ctx.fillStyle = e.color;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    } else if (e.kind === 'ring') {
      ctx.globalAlpha = Math.min(1, e.life / 25); ctx.strokeStyle = e.color; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
    }
  }
}
export function spawnParticles(effects, x, y, color, n = 16) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = 0.6 + Math.random() * 2.4;
    effects.push({ kind: 'particle', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1, r: 2 + Math.random() * 3.5, color, life: 34 });
  }
}
export function stepEffects(effects) {
  for (const e of effects) {
    e.life--;
    if (e.kind === 'text') e.y -= 0.7;
    if (e.kind === 'particle') { e.x += e.vx; e.y += e.vy; e.vy += 0.08; }
    if (e.kind === 'ring') e.r += 2.2;
  }
  return effects.filter(e => e.life > 0);
}
