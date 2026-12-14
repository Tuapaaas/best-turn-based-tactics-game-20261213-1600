// HUD: turn-order queue, unit card, damage forecast, combat log, screens.
import { CLASSES, STATUS_INFO } from './config.js';

export const PANEL_X = 782, PANEL_W = 480;
export function panel(ctx, x, y, w, h, title) {
  ctx.fillStyle = 'rgba(16,22,32,0.92)'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = '#4a5a70'; ctx.lineWidth = 1.5; ctx.stroke();
  if (title) { ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'left'; ctx.fillText(title, x + 12, y + 20); }
}
function wrap(ctx, text, x, y, maxW, lh) {
  const words = text.split(' '); let line = '', yy = y;
  for (const w of words) {
    if (ctx.measureText(line + w).width > maxW && line) { ctx.fillText(line, x, yy); yy += lh; line = ''; }
    line += w + ' ';
  }
  if (line) ctx.fillText(line, x, yy);
  return yy + lh;
}

// Top bar: map title, round, initiative queue chips (active highlighted).
export function drawTopBar(ctx, state, activeId) {
  ctx.fillStyle = '#0d1219'; ctx.fillRect(0, 0, 1280, 102);
  ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 24px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText('Banner of the Ninth Bell', 18, 32);
  ctx.fillStyle = '#cfe0f2'; ctx.font = 'bold 17px system-ui';
  ctx.fillText(state.map.title + '   ·   ROUND ' + state.round, 18, 58);
  ctx.fillStyle = '#8fa6bd'; ctx.font = '14px system-ui';
  ctx.fillText('TURN ORDER →', 18, 84);
  const ids = state.queue.slice(state.queuePos).concat(state.queue.slice(0, state.queuePos));
  let x = 128;
  for (const id of ids) {
    const u = state.units.find(v => v.id === id);
    if (!u || u.dead) continue;
    const c = CLASSES[u.cls], w = 104;
    if (x + w > 1270) break;
    const active = id === activeId;
    ctx.fillStyle = active ? '#ffd76a' : c.side === 'hero' ? '#1d3550' : '#40222e';
    ctx.beginPath(); ctx.roundRect(x, 64, w, 32, 7); ctx.fill();
    ctx.strokeStyle = active ? '#fff' : c.color; ctx.lineWidth = active ? 3 : 2; ctx.stroke();
    ctx.fillStyle = c.color; ctx.beginPath(); ctx.arc(x + 14, 80, 9, 0, 7); ctx.fill();
    ctx.fillStyle = active ? '#1a1405' : '#eef4fb'; ctx.font = 'bold 13px system-ui'; ctx.textAlign = 'left';
    const chipName = { archer:'Archer', husk:'Husk', abbot:'Abbot' }[u.cls] || u.name;
    ctx.fillText(chipName, x + 27, 78);
    ctx.font = '11px system-ui'; ctx.fillStyle = active ? '#4a3a08' : '#9db4cc';
    const short = { tidecaller:'Tidecaller', ember:'Ember', archer:'Archer', husk:'Husk',
      bellringer:'Bellringer', abbot:'Abbot' }[u.cls] || c.name;
    ctx.fillText(short + ' ' + u.hp + 'hp', x + 27, 91);
    x += w + 7;
  }
}

export function drawSidePanel(ctx, state, view) {
  const x = PANEL_X;
  panel(ctx, x, 110, PANEL_W, 64, 'OBJECTIVE');
  ctx.fillStyle = '#eef4fb'; ctx.font = 'bold 17px system-ui'; ctx.textAlign = 'left';
  ctx.fillText(state.map.objective, x + 12, 152);
  const foes = state.units.filter(u => !u.dead && CLASSES[u.cls].side === 'enemy').length;
  ctx.fillStyle = '#ffb8a8'; ctx.font = '14px system-ui';
  ctx.fillText('Gloam remaining: ' + foes + '    Heroes standing: ' +
    state.units.filter(u => !u.dead && CLASSES[u.cls].side === 'hero').length + '/5', x + 12, 170);

  const u = view.inspect;
  panel(ctx, x, 182, PANEL_W, 128, u ? 'UNIT' : 'UNIT — hover or click a unit');
  if (u) {
    const c = CLASSES[u.cls];
    ctx.fillStyle = c.color; ctx.beginPath(); ctx.arc(x + 34, 232, 20, 0, 7); ctx.fill();
    ctx.fillStyle = c.accent; ctx.fillRect(x + 20, 214, 28, 6);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 22px system-ui';
    ctx.fillText(u.name + ' — ' + c.name, x + 64, 228);
    ctx.font = '15px system-ui'; ctx.fillStyle = '#cfe0f2';
    ctx.fillText('HP ' + u.hp + '/' + u.maxHp + '   ATK ' + c.atk + '   DEF ' + c.def +
      '   MOVE ' + c.move + '   RANGE ' + c.range[0] + '-' + c.range[1] + '   SPD ' + c.speed, x + 64, 252);
    ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 15px system-ui';
    ctx.fillText('Ability: ' + c.ability, x + 14, 278);
    ctx.fillStyle = '#aebfd2'; ctx.font = '14px system-ui';
    ctx.fillText(c.abilityText, x + 14, 298);
    const sts = Object.keys(u.status);
    if (sts.length) { ctx.fillStyle = '#7fd8ff'; ctx.font = 'bold 13px system-ui';
      ctx.fillText('Status: ' + sts.map(s => STATUS_INFO[s].label).join('  ·  '), x + 250, 278); }
  }

  // Damage forecast — shown before the player commits.
  panel(ctx, x, 318, PANEL_W, 132, 'DAMAGE FORECAST');
  const f = view.forecast;
  if (f) {
    ctx.fillStyle = '#fff'; ctx.font = 'bold 19px system-ui';
    ctx.fillText(f.attacker.name + ' → ' + f.defender.name, x + 14, 362);
    ctx.font = 'bold 26px system-ui'; ctx.fillStyle = '#ffb35c';
    ctx.fillText(f.dmg + ' dmg', x + 14, 394);
    ctx.fillStyle = '#7fd8ff'; ctx.fillText(f.hit + '% hit', x + 150, 394);
    ctx.fillStyle = f.counter ? '#ff8a7a' : '#8fa6bd'; ctx.font = 'bold 19px system-ui';
    ctx.fillText(f.counter ? 'counter ' + f.counter : 'no counter', x + 290, 394);
    ctx.fillStyle = '#aebfd2'; ctx.font = '14px system-ui';
    wrap(ctx, f.reasons.length ? 'Why: ' + f.reasons.join(' · ') : 'Why: clean shot, no modifiers', x + 14, 418, PANEL_W - 28, 17);
    if (f.lethal) { ctx.fillStyle = '#ff5a4e'; ctx.font = 'bold 15px system-ui'; ctx.fillText('LETHAL if it hits!', x + 380, 362); }
  } else {
    ctx.fillStyle = '#8fa6bd'; ctx.font = '15px system-ui';
    wrap(ctx, view.hint || 'Pick Attack, then hover a red target to preview damage, hit chance and counterattack before you commit.', x + 14, 364, PANEL_W - 28, 20);
  }

  panel(ctx, x, 458, PANEL_W, 150, 'COMBAT LOG');
  ctx.font = '14px system-ui'; ctx.textAlign = 'left';
  const lines = state.log.slice(-7);
  lines.forEach((line, i) => {
    ctx.fillStyle = i === lines.length - 1 ? '#ffffff' : '#9db4cc';
    ctx.fillText(line.slice(0, 62), x + 14, 492 + i * 16);
  });

  panel(ctx, x, 616, PANEL_W, 62, 'TERRAIN');
  ctx.font = '13px system-ui'; ctx.fillStyle = '#cfe0f2';
  ctx.fillText('Forest cover -25% hit · Hill +2 dmg/+10% · Ruins -2 dmg', x + 14, 652);
  ctx.fillText('Shallow water: cost 2, SOAKED · Bell tile: -1 dmg · H = help', x + 14, 670);
}

export const ACTION_BUTTONS = [
  { id: 'move', label: 'Move', key: '1' }, { id: 'attack', label: 'Attack', key: '2' },
  { id: 'ability', label: 'Ability', key: '3' }, { id: 'wait', label: 'Wait', key: '4' },
  { id: 'end', label: 'End Turn ⏎', key: 'E' },
];
export function actionButtonRects() {
  return ACTION_BUTTONS.map((b, i) => ({ ...b, x: 18 + i * 150, y: 692, w: 140, h: 52 }));
}
export function drawActionBar(ctx, view) {
  ctx.fillStyle = '#0d1219'; ctx.fillRect(0, 684, 1280, 116);
  for (const b of actionButtonRects()) {
    const enabled = view.buttonsEnabled && (b.id === 'end' || b.id === 'wait' || view.canAct);
    const active = view.mode === b.id;
    ctx.fillStyle = active ? '#ffd76a' : enabled ? '#22344c' : '#18202c';
    ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 9); ctx.fill();
    ctx.strokeStyle = active ? '#fff' : '#4a5a70'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = active ? '#1a1405' : enabled ? '#eef4fb' : '#5d7089';
    ctx.font = 'bold 19px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + 26);
    ctx.font = '12px system-ui'; ctx.fillText('key ' + b.key, b.x + b.w / 2, b.y + 44);
  }
  ctx.fillStyle = '#cfe0f2'; ctx.font = 'bold 16px system-ui'; ctx.textAlign = 'left';
  wrap(ctx, view.prompt || '', 782, 712, 480, 20);
  ctx.fillStyle = '#8fa6bd'; ctx.font = '13px system-ui';
  ctx.fillText('Click / arrows+Enter · Esc cancel · Tab inspect · M mute · R restart', 18, 772);
}

export function drawBanner(ctx, banner, time) {
  if (!banner) return;
  const a = Math.min(1, banner.life / 25);
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(10,14,20,0.86)'; ctx.fillRect(10, 330, 752, 96);
  ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(10, 330); ctx.lineTo(762, 330); ctx.moveTo(10, 426); ctx.lineTo(762, 426); ctx.stroke();
  ctx.fillStyle = banner.color || '#ffd76a'; ctx.textAlign = 'center';
  let size = 46; ctx.font = 'bold ' + size + 'px Georgia, serif';
  while (ctx.measureText(banner.text).width > 720 && size > 24) { size -= 2; ctx.font = 'bold ' + size + 'px Georgia, serif'; }
  ctx.fillText(banner.text, 386, 388);
  if (banner.sub) { ctx.font = 'bold 17px system-ui'; ctx.fillStyle = '#eef4fb'; ctx.fillText(banner.sub, 386, 416); }
  ctx.globalAlpha = 1;
}
