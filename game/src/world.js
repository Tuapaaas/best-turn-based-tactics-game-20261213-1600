// World state, movement rules, combat forecast and enemy AI choices.
import { COLS, ROWS, TERRAIN, CLASSES, MAPS, HERO_NAMES } from './config.js';

export function makeRng(seed) {
  let s = (seed >>> 0) || 7;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
export const key = (x, y) => x + ',' + y;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;

let nextId = 1;
export function makeUnit(cls, x, y, difficulty) {
  const c = CLASSES[cls];
  const hpBonus = c.side === 'enemy' ? (difficulty === 'hard' ? 4 : difficulty === 'story' ? -3 : 0) : 0;
  return { id: nextId++, cls, name: HERO_NAMES[cls] || c.name, x, y, px: x, py: y,
    hp: c.hp + hpBonus, maxHp: c.hp + hpBonus, status: {}, acted: false, movedTiles: 0,
    flash: 0, lungeX: 0, lungeY: 0, dead: false };
}
export function terrainAt(state, x, y) { return TERRAIN[state.rows[y][x]]; }
export function unitAt(state, x, y) { return state.units.find(u => !u.dead && u.x === x && u.y === y); }
export function living(state, side) { return state.units.filter(u => !u.dead && CLASSES[u.cls].side === side); }

// Dijkstra over terrain costs; occupied tiles block, allies may be passed.
export function reachableTiles(state, unit) {
  const c = CLASSES[unit.cls];
  const best = new Map([[key(unit.x, unit.y), { x: unit.x, y: unit.y, cost: 0, prev: null }]]);
  const queue = [best.get(key(unit.x, unit.y))];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBounds(x, y)) continue;
      const t = terrainAt(state, x, y);
      if (t.wall) continue;
      const occ = unitAt(state, x, y);
      if (occ && CLASSES[occ.cls].side !== CLASSES[unit.cls].side) continue;
      const cost = cur.cost + t.cost;
      if (cost > c.move) continue;
      const k = key(x, y);
      if (!best.has(k) || cost < best.get(k).cost) {
        const node = { x, y, cost, prev: cur };
        best.set(k, node); queue.push(node);
      }
    }
  }
  for (const [k, n] of best) { const occ = unitAt(state, n.x, n.y); if (occ && occ !== unit) best.delete(k); }
  return best;
}
export function pathTo(reach, x, y) {
  let node = reach.get(key(x, y)); const path = [];
  while (node) { path.unshift({ x: node.x, y: node.y }); node = node.prev; }
  return path;
}
export function tilesInRange(unit, minR, maxR) {
  const out = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
    if (d >= minR && d <= maxR) out.push({ x, y });
  }
  return out;
}

// The forecast the player sees before committing — with every modifier named.
export function forecastAttack(state, attacker, defender, opts = {}) {
  const a = CLASSES[attacker.cls], d = CLASSES[defender.cls];
  const reasons = [];
  let atk = a.atk + (attacker.status.tolled ? 2 : 0);
  if (attacker.status.tolled) reasons.push('Tolled +2 ATK');
  let dmg = atk - d.def;
  const aTerr = terrainAt(state, attacker.x, attacker.y);
  const dTerr = terrainAt(state, defender.x, defender.y);
  if (aTerr.hill && a.range[1] > 1) { dmg += 2; reasons.push('Hill +2 dmg'); }
  if (dTerr.def) { dmg -= dTerr.def; reasons.push(dTerr.name + ' -' + dTerr.def + ' dmg'); }
  if (defender.status.guarded) { dmg -= 4; reasons.push('Guarded -4 dmg'); }
  if (attacker.cls === 'lancer' && attacker.movedTiles >= 3) { dmg += 5; reasons.push('Charge +5 dmg'); }
  if (defender.status.marked && attacker.cls === 'lancer') { dmg += 3; reasons.push('Marked +3 dmg (combo)'); }
  if (opts.ability && attacker.cls === 'ember') { dmg += 2; reasons.push('Cinder Bloom +2'); }
  dmg = Math.max(1, dmg);
  let hit = 90;
  const ignoresCover = opts.ability && attacker.cls === 'arbalist';
  if (dTerr.cover && !ignoresCover) { hit -= dTerr.cover; reasons.push(dTerr.name + ' cover -' + dTerr.cover + '% hit'); }
  if (ignoresCover && dTerr.cover) reasons.push('Piercing Bolt ignores cover');
  if (attacker.status.blind) { hit -= 30; reasons.push('Steam Blind -30% hit'); }
  if (aTerr.hill && a.range[1] > 1) { hit += 10; reasons.push('Hill +10% hit'); }
  hit = Math.max(20, Math.min(100, hit));
  // Counterattack if defender survives and attacker is in defender range.
  let counter = 0;
  const dd = dist(attacker, defender);
  if (!opts.ability && dd >= d.range[0] && dd <= d.range[1] && dmg < defender.hp) {
    counter = Math.max(1, Math.floor((d.atk + (defender.status.tolled ? 2 : 0) - a.def) / 2));
  }
  return { dmg, hit, counter, reasons, lethal: dmg >= defender.hp };
}

export function buildInitiative(state) {
  return state.units.filter(u => !u.dead)
    .sort((a, b) => CLASSES[b.cls].speed - CLASSES[a.cls].speed || a.id - b.id)
    .map(u => u.id);
}

export function startMapState(mapIndex, difficulty, seed, carriedHp) {
  const map = MAPS[mapIndex];
  const units = [];
  for (const [cls, x, y] of map.heroes) {
    const u = makeUnit(cls, x, y, difficulty);
    if (carriedHp && carriedHp[cls] != null) u.hp = Math.min(u.maxHp, carriedHp[cls]);
    units.push(u);
  }
  for (const [cls, x, y] of map.enemies) units.push(makeUnit(cls, x, y, difficulty));
  const state = { mapIndex, map, rows: map.rows, units, round: 1, queue: [], queuePos: 0,
    log: [], telegraph: [], stats: { damage: 0, kills: 0, heals: 0 }, over: null, difficulty };
  for (const u of units) if (terrainAt(state, u.x, u.y).soak) u.status.soaked = 2;
  state.queue = buildInitiative(state);
  return state;
}

// Enemy AI: score every (destination, target) pair by expected value.
export function chooseEnemyAction(state, unit) {
  const c = CLASSES[unit.cls];
  const heroes = living(state, 'hero');
  if (!heroes.length) return { type: 'wait' };
  if (unit.cls === 'bellringer') {
    const allies = living(state, 'enemy').filter(u => u !== unit && !u.status.tolled);
    if (allies.length >= 2) return { type: 'ability' };
  }
  if (unit.cls === 'abbot' && state.round % 2 === 0 && !state.telegraph.length) {
    // Aim the slam at the densest hero cluster.
    let bestTile = null, bestScore = -1;
    for (const h of heroes) {
      let score = 0;
      for (const o of heroes) if (Math.abs(o.x - h.x) <= 1 && Math.abs(o.y - h.y) <= 1) score++;
      if (score > bestScore) { bestScore = score; bestTile = { x: h.x, y: h.y }; }
    }
    return { type: 'telegraph', x: bestTile.x, y: bestTile.y };
  }
  const reach = reachableTiles(state, unit);
  let best = null;
  for (const node of reach.values()) {
    const ghost = { ...unit, x: node.x, y: node.y, movedTiles: node.cost };
    for (const h of heroes) {
      const d = dist(ghost, h);
      if (d < c.range[0] || d > c.range[1]) continue;
      const f = forecastAttack(state, ghost, h);
      let score = f.dmg * f.hit / 100 + (f.lethal ? 30 : 0) - f.counter * 0.7;
      if (h.hp <= 8) score += 6;                       // finish the wounded
      if (terrainAt(state, node.x, node.y).cover) score += 1.5;
      if (!best || score > best.score) best = { type: 'attack', moveTo: node, target: h, score };
    }
  }
  if (best) return best;
  // No shot: advance toward the nearest hero, preferring cover.
  let bestNode = null, bestScore = -Infinity;
  for (const node of reach.values()) {
    const nearest = Math.min(...heroes.map(h => Math.abs(h.x - node.x) + Math.abs(h.y - node.y)));
    let score = -nearest * 2 + (terrainAt(state, node.x, node.y).cover ? 2 : 0);
    if (score > bestScore) { bestScore = score; bestNode = node; }
  }
  return { type: 'move', moveTo: bestNode };
}

export function checkEnd(state) {
  if (!living(state, 'hero').length) return 'defeat';
  const boss = state.units.find(u => u.cls === 'abbot');
  if (boss && boss.dead) return 'victory';
  if (!living(state, 'enemy').length) return 'victory';
  return null;
}
export function tickStatuses(state, unit, log) {
  if (unit.status.burn) {
    unit.hp -= 3; log(unit.name + ' burns for 3');
    if (unit.hp <= 0) { unit.hp = 0; unit.dead = true; }
  }
  for (const k of Object.keys(unit.status)) {
    unit.status[k]--;
    if (unit.status[k] <= 0) delete unit.status[k];
  }
  if (!unit.dead && terrainAt(state, unit.x, unit.y).soak) unit.status.soaked = Math.max(unit.status.soaked || 0, 2);
}
