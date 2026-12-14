// Boot, turn flow, combat resolution, AI turns and screenshot staging.
import { CLASSES, MAPS, HERO_ORDER } from './config.js';
import { makeRng, startMapState, reachableTiles, pathTo, tilesInRange, forecastAttack,
  chooseEnemyAction, checkEnd, tickStatuses, unitAt, terrainAt, dist, key, living, buildInitiative } from './world.js';
import { drawBoard, tileCenter, spawnParticles, stepEffects } from './render.js';
import { drawTopBar, drawSidePanel, drawActionBar, drawBanner, actionButtonRects, panel } from './hud.js';
import { attachInput, KEY_DIRS } from './input.js';
import { sfx, toggleMute, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const rng = makeRng(parseInt(params.get('seed') || '7', 10));

const G = {
  screen: 'title', difficulty: 'standard', mapIndex: 0, state: null,
  mode: 'move', cursor: { x: 1, y: 4 }, inspect: null, forecast: null,
  effects: [], banner: null, busy: false, hasMoved: false, hasActed: false,
  help: false, carriedHp: null, campaign: { damage: 0, kills: 0, rounds: 0 },
  titleButtons: [], endButtons: [],
};
const log = (s) => { G.state.log.push(s); };
const activeUnit = () => G.state ? G.state.units.find(u => u.id === G.state.queue[G.state.queuePos]) : null;
const isHero = (u) => u && CLASSES[u.cls].side === 'hero';

function banner(text, sub, color) { G.banner = { text, sub, color, life: 110 }; }
function floatText(unit, text, color, big) {
  const c = tileCenter(unit.x, unit.y);
  G.effects.push({ kind: 'text', x: c.x, y: c.y - 34, text, color, big, life: 80 });
}
function burst(unit, color, n) { const c = tileCenter(unit.x, unit.y); spawnParticles(G.effects, c.x, c.y, color, n); }

function newMap(index) {
  G.mapIndex = index;
  G.state = startMapState(index, G.difficulty, 7, G.carriedHp);
  G.screen = 'battle'; G.effects = []; G.forecast = null;
  log('— ' + G.state.map.title + ' —');
  log(G.state.map.objective + '.');
  log('Initiative order is set by SPEED. Gold ring = acting now.');
  banner('ROUND 1', G.state.map.title, '#ffd76a'); sfx.bell();
  beginTurn();
}
function beginTurn() {
  const end = checkEnd(G.state);
  if (end) return finishMap(end);
  let u = activeUnit();
  while (u && u.dead) { advanceQueue(); u = activeUnit(); }
  if (!u) return;
  G.hasMoved = false; G.hasActed = false; u.movedTiles = 0;
  G.inspect = u; G.cursor = { x: u.x, y: u.y }; G.forecast = null;
  G.mode = 'move';
  if (!isHero(u) && !G.staged) { G.busy = true; setTimeout(() => enemyTurn(u), 700); }
  else { G.busy = false; sfx.select(); }
}
function advanceQueue() {
  G.state.queuePos++;
  if (G.state.queuePos >= G.state.queue.length) {
    G.state.queuePos = 0; G.state.round++;
    G.state.queue = buildInitiative(G.state);
    banner('ROUND ' + G.state.round, '', '#ffd76a'); sfx.bell();
    log('— Round ' + G.state.round + ' —');
  }
}
function endTurn() {
  const u = activeUnit();
  if (u) tickStatuses(G.state, u, log);
  advanceQueue(); beginTurn();
}

function moveAlong(unit, path, done) {
  if (path.length <= 1) { done(); return; }
  G.busy = true; let i = 1;
  const step = () => {
    if (i >= path.length) { unit.px = unit.x; unit.py = unit.y; G.busy = false; done(); return; }
    const from = { x: unit.px, y: unit.py }, to = path[i];
    let t = 0; sfx.move();
    const anim = () => {
      t += 0.22;
      unit.px = from.x + (to.x - from.x) * Math.min(1, t);
      unit.py = from.y + (to.y - from.y) * Math.min(1, t);
      if (t < 1) requestAnimationFrame(anim);
      else { unit.x = to.x; unit.y = to.y; i++; step(); }
    };
    anim();
  };
  step();
}
function doMove(unit, dest) {
  const reach = reachableTiles(G.state, unit);
  const node = reach.get(key(dest.x, dest.y));
  if (!node) return false;
  const path = pathTo(reach, dest.x, dest.y);
  unit.movedTiles = path.length - 1;
  moveAlong(unit, path, () => {
    if (terrainAt(G.state, unit.x, unit.y).soak) { unit.status.soaked = 2; floatText(unit, 'SOAKED', '#7fd8ff'); }
    log(unit.name + ' moves ' + unit.movedTiles + ' tiles' +
      (unit.cls === 'lancer' && unit.movedTiles >= 3 ? ' — CHARGE ready (+5)' : ''));
    G.hasMoved = true; G.mode = 'attack'; G.inspect = unit;
    if (!isHero(unit)) G.busy = true;
  });
  return true;
}

function resolveHit(attacker, defender, opts = {}) {
  const f = forecastAttack(G.state, attacker, defender, opts);
  attacker.lungeX = Math.sign(defender.x - attacker.x) * 12;
  attacker.lungeY = Math.sign(defender.y - attacker.y) * 8;
  setTimeout(() => { attacker.lungeX = 0; attacker.lungeY = 0; }, 220);
  if (rng() * 100 >= f.hit) {
    const why = f.reasons.find(r => r.includes('cover')) ? 'MISS — forest cover'
      : attacker.status.blind ? 'MISS — steam blind' : 'MISS';
    floatText(defender, why, '#cfe0f2', true); sfx.miss();
    log(attacker.name + ' misses ' + defender.name + ' (' + f.hit + '% hit' +
      (f.reasons.length ? '; ' + f.reasons.join(', ') : '') + ')');
    return false;
  }
  defender.hp -= f.dmg; defender.flash = 8; burst(defender, '#ffb35c', 18); sfx.hit();
  floatText(defender, '-' + f.dmg, '#ffb35c', true);
  log(attacker.name + ' hits ' + defender.name + ' for ' + f.dmg +
    (f.reasons.length ? ' (' + f.reasons.join(', ') + ')' : ''));
  if (isHero(attacker)) { G.state.stats.damage += f.dmg; G.campaign.damage += f.dmg; }
  if (defender.hp <= 0) {
    defender.hp = 0; defender.dead = true; burst(defender, CLASSES[defender.cls].color, 30); sfx.death();
    floatText(defender, 'FALLEN', '#ff5a4e', true);
    log(defender.name + ' falls!');
    if (isHero(attacker)) { G.state.stats.kills++; G.campaign.kills++; }
    return true;
  }
  if (f.counter > 0) {
    attacker.hp -= f.counter; attacker.flash = 8; burst(attacker, '#ff8a7a', 10);
    floatText(attacker, 'counter -' + f.counter, '#ff8a7a');
    log(defender.name + ' counters for ' + f.counter);
    if (attacker.hp <= 0) { attacker.hp = 0; attacker.dead = true; log(attacker.name + ' falls to the counter!'); sfx.death(); }
  }
  return true;
}

function heroAttack(target, ability) {
  const u = activeUnit();
  if (u.cls === 'ember' && ability) return emberBloom(u, target);
  resolveHit(u, target, { ability });
  if (ability && u.cls === 'arbalist' && !target.dead) {
    target.status.marked = 2; floatText(target, 'MARKED', '#ffe66d');
    log(target.name + ' is MARKED — Lancer deals +3 to it.');
  }
  afterAct();
}
function emberBloom(u, centerUnit) {
  sfx.fire();
  const tiles = [{ x: centerUnit.x, y: centerUnit.y },
    ...[[1,0],[-1,0],[0,1],[0,-1]].map(([dx, dy]) => ({ x: centerUnit.x + dx, y: centerUnit.y + dy }))];
  let combo = false;
  for (const t of tiles) {
    const c = tileCenter(t.x, t.y);
    G.effects.push({ kind: 'ring', x: c.x, y: c.y, r: 8, color: '#ff9a3c', life: 30 });
    spawnParticles(G.effects, c.x, c.y, '#ffb35c', 10);
    const target = unitAt(G.state, t.x, t.y);
    if (!target || isHero(target)) continue;
    const wasSoaked = !!target.status.soaked;
    resolveHit(u, target, { ability: true });
    if (!target.dead) {
      target.status.burn = 2;
      if (wasSoaked) { delete target.status.soaked; target.status.blind = 2; combo = true;
        floatText(target, 'STEAM BLIND!', '#ffffff', true); }
    }
  }
  if (combo) { banner('STEAM BLIND!', 'Soaked + fire: -30% hit for 2 turns', '#ffffff'); log('COMBO: Steam Blind! Soaked Gloam are blinded by steam.'); }
  afterAct();
}
function heroAbility(targetTile) {
  const u = activeUnit();
  const target = unitAt(G.state, targetTile.x, targetTile.y);
  if (u.cls === 'warden') {
    u.status.guarded = 2;
    for (const ally of living(G.state, 'hero')) if (dist(u, ally) <= 1) ally.status.guarded = 2;
    floatText(u, 'SHIELDWALL', '#a8c8ff', true); sfx.bell();
    log('Mara raises Shieldwall: nearby heroes GUARDED (-4 dmg).');
    afterAct(); return;
  }
  if (!target) return;
  if (u.cls === 'tidecaller') {
    if (isHero(target)) {
      const healed = Math.min(10, target.maxHp - target.hp);
      target.hp += healed; G.state.stats.heals += healed; sfx.heal();
      burst(target, '#7fd8ff', 16); floatText(target, '+' + healed + ' HP', '#8affc1', true);
      log('Ila mends ' + target.name + ' for ' + healed + ' HP.');
    } else {
      target.status.soaked = 2; floatText(target, 'SOAKED', '#7fd8ff', true); sfx.heal();
      const dx = Math.sign(target.x - u.x), dy = Math.sign(target.y - u.y);
      const nx = target.x + dx, ny = target.y + dy;
      if (nx >= 0 && ny >= 0 && nx < 12 && ny < 9 && !unitAt(G.state, nx, ny) && !terrainAt(G.state, nx, ny).wall) {
        target.x = nx; target.y = ny; target.px = nx; target.py = ny;
      }
      log('Ila soaks and shoves ' + target.name + ' — now ripe for Steam Blind.');
    }
    afterAct(); return;
  }
  if (!isHero(target)) heroAttack(target, true);
}
function afterAct() {
  G.hasActed = true; G.forecast = null;
  const end = checkEnd(G.state);
  if (end) { setTimeout(() => finishMap(end), 650); return; }
  setTimeout(() => { if (G.screen === 'battle') endTurn(); }, 620);
}

function enemyTurn(u) {
  if (G.screen !== 'battle' || u.dead) { G.busy = false; return; }
  // Resolve a telegraphed slam at the start of the boss's next turn.
  if (u.cls === 'abbot' && G.state.telegraph.length) {
    banner('LOW-WATER SLAM!', '', '#ff8a7a'); sfx.hit();
    for (const t of G.state.telegraph) {
      const c = tileCenter(t.x, t.y);
      G.effects.push({ kind: 'ring', x: c.x, y: c.y, r: 8, color: '#7fd8ff', life: 34 });
      const target = unitAt(G.state, t.x, t.y);
      if (target && isHero(target)) {
        target.hp -= 10; target.flash = 8; floatText(target, 'SLAM -10', '#ff8a7a', true);
        if (target.hp <= 0) { target.hp = 0; target.dead = true; log(target.name + ' falls to the slam!'); }
      }
    }
    log('The Abbot slams the telegraphed tiles for 10!');
    G.state.telegraph = [];
    const end = checkEnd(G.state);
    if (end) return finishMap(end);
  }
  const action = chooseEnemyAction(G.state, u);
  const finish = () => {
    const end = checkEnd(G.state);
    if (end) return finishMap(end);
    setTimeout(endTurn, 420);
  };
  if (action.type === 'ability') { // Bellringer toll
    sfx.bell(); floatText(u, 'DULL TOLL', '#ffe9a8', true);
    for (const ally of living(G.state, 'enemy')) if (ally !== u && dist(u, ally) <= 3) ally.status.tolled = 2;
    log('Bellringer tolls: nearby Gloam TOLLED (+2 ATK).');
    return finish();
  }
  if (action.type === 'telegraph') {
    G.state.telegraph = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = action.x + dx, y = action.y + dy;
      if (x >= 0 && y >= 0 && x < 12 && y < 9) G.state.telegraph.push({ x, y });
    }
    banner('SLAM TELEGRAPHED', 'Red tiles slam for 10 on the Abbot\'s next turn — move!', '#ff8a7a');
    log('The Abbot raises the flood — red tiles will slam next turn!');
    sfx.bell(); return finish();
  }
  const doAttack = () => {
    if (action.type === 'attack' && !action.target.dead) resolveHit(u, action.target);
    else if (action.moveTo) log(u.name + ' advances.');
    finish();
  };
  if (action.moveTo && (action.moveTo.x !== u.x || action.moveTo.y !== u.y)) {
    const reach = reachableTiles(G.state, u);
    const path = pathTo(reach, action.moveTo.x, action.moveTo.y);
    u.movedTiles = path.length - 1;
    moveAlong(u, path, () => { G.busy = true; setTimeout(doAttack, 260); });
  } else setTimeout(doAttack, 260);
}

function finishMap(result) {
  G.campaign.rounds += G.state.round;
  if (result === 'victory') {
    sfx.victory();
    G.carriedHp = {};
    for (const h of living(G.state, 'hero')) G.carriedHp[h.cls] = Math.min(h.maxHp, h.hp + 8);
    G.screen = G.mapIndex >= MAPS.length - 1 ? 'campaign' : 'victory';
  } else G.screen = 'defeat';
}

// ---- view computation ----
function currentView() {
  const u = activeUnit();
  const view = { effects: G.effects, cursor: G.cursor, activeId: u && u.id,
    selectedId: G.inspect && G.inspect.id, forecast: G.forecast, mode: G.mode,
    buttonsEnabled: G.screen === 'battle' && isHero(u) && !G.busy,
    canAct: !G.hasActed, moveTiles: [], attackTiles: [], abilityTiles: [], path: null,
    inspect: G.inspect, hint: '', prompt: '' };
  if (G.screen !== 'battle' || !u) return view;
  if (isHero(u) && !G.busy) {
    const c = CLASSES[u.cls];
    if (G.mode === 'move' && !G.hasMoved) {
      const reach = reachableTiles(G.state, u);
      view.moveTiles = [...reach.values()].filter(n => !(n.x === u.x && n.y === u.y));
      if (reach.has(key(G.cursor.x, G.cursor.y))) view.path = pathTo(reach, G.cursor.x, G.cursor.y);
      view.prompt = u.name + ' (' + c.name + '): click a BLUE tile to move. Water costs 2.';
    } else if (G.mode === 'attack' && !G.hasActed) {
      view.attackTiles = tilesInRange(u, c.range[0], c.range[1]);
      view.prompt = u.name + ': click a RED enemy to attack. Hover previews the forecast.';
    } else if (G.mode === 'ability' && !G.hasActed) {
      const range = u.cls === 'warden' ? [0, 0] : u.cls === 'tidecaller' ? [0, 2] : c.range;
      view.abilityTiles = tilesInRange(u, range[0], range[1]);
      view.prompt = c.ability + ': ' + c.abilityText + (u.cls === 'warden' ? ' Click Mara to raise it.' : ' Click a PURPLE target.');
    } else view.prompt = u.name + ' has acted. Press End Turn.';
    if (G.hasMoved && !G.hasActed && G.mode === 'move') view.prompt = 'Moved. Now Attack (2), Ability (3) or Wait (4).';
  } else if (!isHero(u)) view.prompt = CLASSES[u.cls].name + ' is acting… watch the telegraphs!';
  return view;
}
function updateForecast(tile) {
  const u = activeUnit();
  G.forecast = null;
  if (!u || !isHero(u) || G.hasActed || !tile) return;
  const target = unitAt(G.state, tile.x, tile.y);
  if (!target || isHero(target)) return;
  const c = CLASSES[u.cls], d = dist(u, target);
  if ((G.mode === 'attack' || G.mode === 'ability') && d >= c.range[0] && d <= c.range[1] && u.cls !== 'tidecaller') {
    G.forecast = { attacker: u, defender: target, ...forecastAttack(G.state, u, target, { ability: G.mode === 'ability' }) };
  }
}

// ---- input ----
function onTileClick(tile) {
  const u = activeUnit();
  if (!tile || !u || !isHero(u) || G.busy || G.screen !== 'battle') return;
  const target = unitAt(G.state, tile.x, tile.y);
  if (target) G.inspect = target;
  if (G.mode === 'move' && !G.hasMoved && !target) {
    if (doMove(u, tile)) return;
  }
  if (G.mode === 'attack' && !G.hasActed && target && !isHero(target)) {
    const c = CLASSES[u.cls], d = dist(u, target);
    if (d >= c.range[0] && d <= c.range[1]) { heroAttack(target, false); return; }
    log(target.name + ' is out of range (' + c.range[0] + '-' + c.range[1] + ').');
  }
  if (G.mode === 'ability' && !G.hasActed) heroAbility(tile);
}
function onButton(id) {
  const u = activeUnit();
  if (!u || !isHero(u) || G.busy) return;
  if (id === 'wait') { log(u.name + ' waits, watching the water.'); afterAct(); }
  else if (id === 'end') endTurn();
  else { G.mode = id; sfx.select(); updateForecast(G.cursor); }
}
attachInput(canvas, {
  hover: (p, tile) => {
    if (tile) { G.cursor = tile; const t = unitAt(G.state || { units: [] }, tile.x, tile.y);
      if (t && G.screen === 'battle') G.inspect = t; updateForecast(tile); }
  },
  click: (p, tile) => {
    if (G.help) { G.help = false; return; }
    if (G.screen === 'title') { for (const b of G.titleButtons) if (inside(p, b)) b.fn(); return; }
    if (G.screen !== 'battle') { for (const b of G.endButtons) if (inside(p, b)) b.fn(); return; }
    for (const b of actionButtonRects()) if (inside(p, b)) { onButton(b.id); return; }
    onTileClick(tile);
  },
  key: (k) => {
    if (k === 'm') { toggleMute(); return; }
    if (k === 'h') { G.help = !G.help; return; }
    if (G.screen === 'title' && (k === 'enter' || k === ' ')) { G.carriedHp = null; newMap(0); return; }
    if (G.screen !== 'battle') return;
    if (KEY_DIRS[k]) { const [dx, dy] = KEY_DIRS[k];
      G.cursor.x = Math.max(0, Math.min(11, G.cursor.x + dx));
      G.cursor.y = Math.max(0, Math.min(8, G.cursor.y + dy));
      const t = unitAt(G.state, G.cursor.x, G.cursor.y); if (t) G.inspect = t;
      updateForecast(G.cursor); return; }
    if (k === 'enter') onTileClick(G.cursor);
    else if (k === 'escape') { G.mode = G.hasMoved ? 'attack' : 'move'; G.forecast = null; }
    else if (k === '1') onButton('move'); else if (k === '2') onButton('attack');
    else if (k === '3') onButton('ability'); else if (k === '4') onButton('wait');
    else if (k === 'e') onButton('end');
    else if (k === 'r') { G.carriedHp = null; newMap(G.mapIndex); }
    else if (k === 'tab') { const heroes = living(G.state, 'hero');
      const i = heroes.indexOf(G.inspect); G.inspect = heroes[(i + 1) % heroes.length];
      G.cursor = { x: G.inspect.x, y: G.inspect.y }; }
  },
});
const inside = (p, b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;

// ---- screens ----
function drawBackdrop(time) {
  const grad = ctx.createLinearGradient(0, 0, 0, 800);
  grad.addColorStop(0, '#16283e'); grad.addColorStop(0.6, '#0e1a28'); grad.addColorStop(1, '#0a121c');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 1280, 800);
  ctx.fillStyle = 'rgba(127,216,255,0.10)';
  for (let i = 0; i < 5; i++) ctx.fillRect(0, 640 + i * 32 + Math.sin(time / 700 + i) * 5, 1280, 12);
  // distant bell tower silhouette
  ctx.fillStyle = '#0b1420'; ctx.fillRect(1060, 120, 90, 520);
  ctx.beginPath(); ctx.moveTo(1040, 120); ctx.lineTo(1105, 30); ctx.lineTo(1170, 120); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd76a'; ctx.beginPath(); ctx.arc(1105, 170, 22, 0, 7); ctx.fill();
  ctx.fillStyle = '#0b1420'; ctx.fillRect(1083, 186, 44, 8);
}
function bigButton(x, y, w, h, label, fn, primary) {
  ctx.fillStyle = primary ? '#ffd76a' : '#22344c';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = primary ? '#fff' : '#4a5a70'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = primary ? '#1a1405' : '#eef4fb'; ctx.font = 'bold 21px system-ui'; ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 7);
  return { x, y, w, h, fn };
}
function drawTitle(time) {
  drawBackdrop(time); G.titleButtons = [];
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('Banner of the Ninth Bell', 560, 110);
  ctx.fillStyle = '#cfe0f2'; ctx.font = '20px system-ui';
  ctx.fillText('Five wardens. A flooded valley. The Gloam is ringing the low bells.', 560, 146);
  ctx.fillText('Turn-based tactics: initiative order, terrain cover, damage forecasts, status combos.', 560, 174);
  panel(ctx, 90, 205, 940, 250, 'YOUR WARDENS — click Start, then move on blue, strike on red');
  HERO_ORDER.forEach((cls, i) => {
    const c = CLASSES[cls], x = 120 + i * 185;
    ctx.fillStyle = c.color; ctx.beginPath(); ctx.arc(x + 60, 285, 34, 0, 7); ctx.fill();
    ctx.fillStyle = c.accent; ctx.fillRect(x + 34, 254, 52, 9);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 19px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(c.name, x + 60, 345);
    ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 14px system-ui'; ctx.fillText(c.ability, x + 60, 368);
    ctx.fillStyle = '#aebfd2'; ctx.font = '13px system-ui';
    const words = c.abilityText.split(' '); let line = '', yy = 390;
    for (const w of words) { if ((line + w).length > 24) { ctx.fillText(line, x + 60, yy); yy += 16; line = ''; } line += w + ' '; }
    ctx.fillText(line, x + 60, yy);
    ctx.fillText('HP ' + c.hp + ' · SPD ' + c.speed, x + 60, 438);
  });
  ctx.fillStyle = '#cfe0f2'; ctx.font = 'bold 16px system-ui'; ctx.textAlign = 'left';
  ctx.fillText('Difficulty:', 330, 510);
  ['story', 'standard', 'hard'].forEach((d, i) => {
    G.titleButtons.push(bigButton(430 + i * 150, 482, 140, 44, d[0].toUpperCase() + d.slice(1) + (G.difficulty === d ? ' ✓' : ''),
      () => { G.difficulty = d; }, G.difficulty === d));
  });
  G.titleButtons.push(bigButton(390, 552, 340, 64, '▶  START — Map 1 of 3', () => { G.carriedHp = null; G.campaign = { damage: 0, kills: 0, rounds: 0 }; newMap(0); }, true));
  G.titleButtons.push(bigButton(750, 552, 200, 64, 'How to Play (H)', () => { G.help = true; }, false));
  ctx.fillStyle = '#8fa6bd'; ctx.font = '15px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('Mouse or arrows + Enter · 1 Move 2 Attack 3 Ability 4 Wait · E end turn · M mute' + (isMuted() ? ' (muted)' : ''), 560, 665);
  ctx.fillText('Combos: Soak a foe, then burn it for STEAM BLIND. Mark a foe, then charge it with the Lancer.', 560, 695);
}
function drawEnd(time) {
  drawBackdrop(time); G.endButtons = [];
  const won = G.screen !== 'defeat';
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#ffd76a' : '#ff8a7a'; ctx.font = 'bold 62px Georgia, serif';
  ctx.fillText(G.screen === 'campaign' ? 'THE NINTH BELL RINGS!' : won ? 'VICTORY' : 'THE WARDENS FALL', 640, 140);
  ctx.fillStyle = '#cfe0f2'; ctx.font = '21px system-ui';
  ctx.fillText(G.screen === 'campaign' ? 'The Abbot of Low Water is defeated. The valley drains, bell by bell.'
    : won ? G.state.map.title + ' is clear. Heroes recover +8 HP for the next map.'
    : 'The Gloam keeps the causeway… this time.', 640, 182);
  panel(ctx, 340, 220, 600, 240, 'BATTLE REPORT');
  const heroes = G.state.units.filter(u => CLASSES[u.cls].side === 'hero');
  ctx.textAlign = 'left'; ctx.font = 'bold 20px system-ui'; ctx.fillStyle = '#eef4fb';
  ctx.fillText('Rounds fought:        ' + G.state.round, 400, 285);
  ctx.fillText('Heroes standing:    ' + heroes.filter(h => !h.dead).length + ' / 5', 400, 322);
  ctx.fillText('Damage dealt:         ' + G.state.stats.damage, 400, 359);
  ctx.fillText('Gloam defeated:      ' + G.state.stats.kills, 400, 396);
  ctx.fillText('Healing done:          ' + G.state.stats.heals, 400, 433);
  heroes.forEach((h, i) => {
    const c = CLASSES[h.cls], x = 400 + i * 104;
    ctx.fillStyle = h.dead ? '#3a3a3a' : c.color; ctx.beginPath(); ctx.arc(x + 34, 505, 26, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(h.name, x + 34, 548);
    ctx.fillStyle = h.dead ? '#ff8a7a' : '#8affc1'; ctx.font = '13px system-ui';
    ctx.fillText(h.dead ? 'fallen' : h.hp + '/' + h.maxHp + ' HP', x + 34, 568);
  });
  if (G.screen === 'victory')
    G.endButtons.push(bigButton(470, 610, 340, 62, '▶  NEXT MAP — ' + MAPS[G.mapIndex + 1].title, () => newMap(G.mapIndex + 1), true));
  else if (G.screen === 'campaign')
    G.endButtons.push(bigButton(470, 610, 340, 62, '▶  PLAY AGAIN', () => { G.carriedHp = null; G.campaign = { damage: 0, kills: 0, rounds: 0 }; newMap(0); }, true));
  else
    G.endButtons.push(bigButton(470, 610, 340, 62, '↻  RETRY MAP', () => { G.carriedHp = null; newMap(G.mapIndex); }, true));
}
function drawHelp() {
  ctx.fillStyle = 'rgba(5,8,12,0.88)'; ctx.fillRect(0, 0, 1280, 800);
  panel(ctx, 240, 90, 800, 620, 'HOW TO PLAY — click anywhere or press H to close');
  const lines = [
    'TURN ORDER: units act one at a time by SPEED (top bar). Gold ring = acting now.',
    'YOUR TURN: Move on BLUE tiles, then Attack (red) or Ability (purple), or Wait.',
    'FORECAST: hover a target — damage, hit %, counterattack and WHY are shown first.',
    'TERRAIN: forest cover -25% hit · hill +2 dmg/+10% for ranged · ruins -2 dmg.',
    '           shallow water costs 2 move and SOAKS you · bell tile -1 dmg.',
    'COMBOS:  Tidecaller Soak + Emberwright fire = STEAM BLIND (-30% hit).',
    '           Arbalist MARKED + Lancer charge (move 3+) = +3 bonus damage.',
    '           Warden Shieldwall guards adjacent allies (-4 damage taken).',
    'ENEMIES: Bellringers buff their kin; the Abbot telegraphs a 3x3 SLAM in red —',
    '           get out of the red tiles before his next turn!',
    'KEYS: arrows/WASD cursor · Enter confirm · Esc cancel · 1/2/3/4 actions',
    '           E end turn · Tab inspect hero · R restart map · M mute · H help',
    'WIN: clear all Gloam (map 3: defeat the Abbot). LOSE: all wardens fall.',
    'Three maps: Sunken Causeway → Bellwood Ambush → The Drowned Belfry.',
  ];
  ctx.font = '17px system-ui'; ctx.fillStyle = '#eef4fb'; ctx.textAlign = 'left';
  lines.forEach((l, i) => ctx.fillText(l, 285, 155 + i * 36));
}

// ---- screenshot staging: real mid-battle states, deterministic ----
function stageShot(n) {
  G.staged = true; // freeze AI timers so the staged state is what renders
  const byCls = (cls) => G.state.units.find(u => u.cls === cls);
  const place = (u, x, y) => { u.x = x; u.y = y; u.px = x; u.py = y; };
  const setActive = (u) => {
    G.state.queue = [u.id, ...G.state.queue.filter(id => id !== u.id)];
    G.state.queuePos = 0; G.inspect = u; G.busy = false;
  };
  if (n === 1) {
    newMap(0); G.banner = null; G.state.round = 2;
    place(byCls('warden'), 5, 4); place(byCls('lancer'), 4, 3); place(byCls('arbalist'), 6, 3);
    place(byCls('tidecaller'), 4, 6); place(byCls('ember'), 3, 2);
    const husk = G.state.units.filter(u => u.cls === 'husk')[0]; place(husk, 8, 3); husk.hp = 15;
    place(G.state.units.filter(u => u.cls === 'skitter')[0], 8, 6);
    place(byCls('archer'), 10, 2); place(byCls('bellringer'), 10, 5);
    const sova = byCls('arbalist'); setActive(sova); G.mode = 'attack'; G.hasMoved = false;
    G.cursor = { x: 8, y: 3 }; updateForecast(G.cursor);
    G.state.log = ['— Round 2 —', 'Pell charges 4 tiles — CHARGE ready (+5)', 'Mara raises Shieldwall: heroes GUARDED',
      'Gloam Husk hits Mara for 1 (Guarded -4)', 'Sova lines up a shot through the bellwood…'];
    G.shotMoveTiles = true;
  } else if (n === 2) {
    newMap(0); G.state.round = 3;
    place(byCls('ember'), 5, 4); place(byCls('tidecaller'), 4, 5); place(byCls('warden'), 4, 3);
    place(byCls('lancer'), 3, 6); place(byCls('arbalist'), 3, 2);
    const husks = G.state.units.filter(u => u.cls === 'husk');
    place(husks[0], 7, 4); husks[0].status.soaked = 2; husks[0].hp = 16;
    place(husks[1], 7, 3); husks[1].status.soaked = 2;
    const sk = G.state.units.filter(u => u.cls === 'skitter')[0];
    place(sk, 8, 4); sk.status.soaked = 2; sk.status.marked = 2;
    place(byCls('bellringer'), 10, 5); place(byCls('archer'), 10, 2);
    const fen = byCls('ember'); setActive(fen); G.mode = 'ability';
    G.cursor = { x: 7, y: 4 }; updateForecast(G.cursor);
    banner('SOAKED + FIRE = STEAM BLIND', 'Cinder Bloom will blind every Soaked Gloam it burns', '#ffffff');
    if (G.banner) G.banner.life = 100000;
    G.state.log = ['— Round 3 —', 'Ila soaks and shoves Gloam Husk — ripe for Steam Blind',
      'Sova marks Skitter — Lancer deals +3 to it', 'Fen targets Cinder Bloom on the Soaked pack…'];
  } else if (n === 3) {
    newMap(2); G.banner = null; G.state.round = 3;
    place(byCls('warden'), 6, 4); place(byCls('lancer'), 6, 3); place(byCls('arbalist'), 4, 5);
    place(byCls('tidecaller'), 5, 6); place(byCls('ember'), 4, 2);
    byCls('warden').status.guarded = 2; byCls('lancer').hp = 17;
    G.state.telegraph = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++)
      G.state.telegraph.push({ x: 6 + dx, y: 4 + dy });
    const mara = byCls('warden'); setActive(mara); G.mode = 'move';
    G.cursor = { x: 5, y: 4 };
    G.state.log = ['— Round 3 —', 'The Abbot raises the flood — red tiles will slam next turn!',
      'Bellringer tolls: nearby Gloam TOLLED (+2 ATK)', 'Mara must move out of the SLAM zone…'];
  } else if (n === 4) {
    newMap(2); G.banner = null; G.state.round = 6;
    G.state.stats = { damage: 148, kills: 6, heals: 24 };
    for (const e of G.state.units.filter(u => CLASSES[u.cls].side === 'enemy')) { e.dead = true; e.hp = 0; }
    const hp = { warden: 19, lancer: 12, arbalist: 20, tidecaller: 15, ember: 9 };
    for (const h of G.state.units.filter(u => CLASSES[u.cls].side === 'hero')) h.hp = hp[h.cls];
    G.screen = 'campaign';
  }
}

function frame(time) {
  G.effects = stepEffects(G.effects);
  if (G.banner && G.banner.life < 100000) { G.banner.life--; if (G.banner.life <= 0) G.banner = null; }
  if (G.state) for (const u of G.state.units) if (u.flash > 0) u.flash--;
  if (G.screen === 'title') drawTitle(time);
  else if (G.screen === 'battle') {
    ctx.fillStyle = '#0d1219'; ctx.fillRect(0, 0, 1280, 800);
    const view = currentView();
    if (G.shotMoveTiles && G.mode === 'attack') {
      const u = activeUnit();
      view.moveTiles = [...reachableTiles(G.state, u).values()].filter(n => !(n.x === u.x && n.y === u.y));
    }
    drawTopBar(ctx, G.state, activeUnit() && activeUnit().id);
    drawBoard(ctx, G.state, view, time);
    drawSidePanel(ctx, G.state, view);
    drawActionBar(ctx, view);
    drawBanner(ctx, G.banner, time);
  } else drawEnd(time);
  if (G.help) drawHelp();
  requestAnimationFrame(frame);
}

const shot = parseInt(params.get('shot') || '0', 10);
if (shot >= 1 && shot <= 4) stageShot(shot);
requestAnimationFrame(frame);
