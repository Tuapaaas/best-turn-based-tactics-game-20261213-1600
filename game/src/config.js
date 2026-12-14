// Banner of the Ninth Bell — classes, terrain and maps.
export const COLS = 12, ROWS = 9, TILE = 62;
export const BOARD_X = 18, BOARD_Y = 118;
export const TERRAIN = {
  '.': { name:'Causeway', cost:1, cover:0,  def:0, color:'#8a7a5c', dark:'#77684e' },
  '~': { name:'Shallow water', cost:2, cover:0, def:0, color:'#2e6f86', dark:'#265d71', soak:true },
  'F': { name:'Bellwood forest', cost:1, cover:25, def:0, color:'#2f5d3a', dark:'#274e30' },
  '^': { name:'Hill', cost:1, cover:0, def:0, color:'#9c8a63', dark:'#877550', hill:true },
  'R': { name:'Ruins', cost:1, cover:10, def:2, color:'#6e6a72', dark:'#5d5963' },
  'B': { name:'Bell tile', cost:1, cover:0, def:1, color:'#b08a3e', dark:'#96742f' },
  '#': { name:'Flooded wall', cost:99, cover:0, def:0, color:'#3c4450', dark:'#323943', wall:true },
};
export const CLASSES = {
  warden:    { name:'Warden',     side:'hero', hp:30, atk:9,  def:4, move:4, range:[1,1], speed:5, color:'#3f7fbf', accent:'#ffd76a', ability:'Shieldwall', abilityText:'Guard self + adjacent allies (-4 dmg)' },
  lancer:    { name:'Lancer',     side:'hero', hp:24, atk:10, def:2, move:6, range:[1,1], speed:8, color:'#c8553d', accent:'#ffe3b3', ability:'Piercing Charge', abilityText:'+5 dmg after moving 3+ tiles' },
  arbalist:  { name:'Arbalist',   side:'hero', hp:20, atk:9,  def:1, move:4, range:[2,3], speed:7, color:'#4d9e6b', accent:'#eaffea', ability:'Piercing Bolt', abilityText:'Ignores cover, applies Marked' },
  tidecaller:{ name:'Tidecaller', side:'hero', hp:21, atk:7,  def:1, move:5, range:[1,2], speed:6, color:'#2aa7a0', accent:'#c8fff8', ability:'Tide Mend', abilityText:'Heal ally 10, Soak + push enemies' },
  ember:     { name:'Emberwright',side:'hero', hp:20, atk:10, def:1, move:4, range:[1,3], speed:6, color:'#e07b2a', accent:'#fff0c2', ability:'Cinder Bloom', abilityText:'AoE fire; Soaked foes: Steam Blind' },
  husk:      { name:'Gloam Husk', side:'enemy',hp:22, atk:8,  def:2, move:4, range:[1,1], speed:4, color:'#5b4a7a', accent:'#c9b8ff', ability:'—', abilityText:'' },
  skitter:   { name:'Skitter',    side:'enemy',hp:14, atk:7,  def:0, move:7, range:[1,1], speed:10,color:'#7a3d63', accent:'#ffb8dd', ability:'—', abilityText:'' },
  archer:    { name:'Gloam Archer',side:'enemy',hp:16,atk:8,  def:1, move:4, range:[2,3], speed:6, color:'#4a5d7a', accent:'#bcd6ff', ability:'—', abilityText:'' },
  bellringer:{ name:'Bellringer', side:'enemy',hp:20, atk:6,  def:2, move:4, range:[1,2], speed:5, color:'#8a6d2f', accent:'#ffe9a8', ability:'Dull Toll', abilityText:'Buffs nearby Gloam +2 ATK' },
  abbot:     { name:'Abbot of Low Water', side:'enemy', hp:52, atk:12, def:4, move:3, range:[1,2], speed:5, color:'#2c2340', accent:'#ffd76a', ability:'Low-Water Slam', abilityText:'Telegraphs a 3x3 slam', boss:true },
};
export const HERO_ORDER = ['warden','lancer','arbalist','tidecaller','ember'];
export const HERO_NAMES = { warden:'Mara', lancer:'Pell', arbalist:'Sova', tidecaller:'Ila', ember:'Fen' };
// Legend rows: terrain chars. Units: [classKey, x, y]
export const MAPS = [
  { title:'1 · Sunken Causeway', objective:'Defeat all Gloam on the causeway',
    rows:[
      '....~~...F..',
      '.F..~~..R...',
      '....~~...^..',
      '..R.~~..F...',
      '....BB......',
      '..F.~~...R..',
      '....~~..^...',
      '.^..~~...F..',
      '....~~......'],
    heroes:[['warden',1,4],['lancer',1,3],['arbalist',0,5],['tidecaller',1,6],['ember',0,2]],
    enemies:[['husk',8,4],['husk',9,3],['skitter',8,6],['archer',10,2],['bellringer',10,5],['skitter',9,7]] },
  { title:'2 · Bellwood Ambush', objective:'Survive the ambush — defeat every Gloam',
    rows:[
      '.FF....~~.F.',
      '.F..R..~~...',
      '....F..~~.R.',
      '..^....BB...',
      '.F...##.....',
      '....F.##..F.',
      '..R....~~...',
      '.F..^..~~.F.',
      '....F..~~...'],
    heroes:[['warden',2,4],['lancer',1,5],['arbalist',0,3],['tidecaller',1,6],['ember',0,4]],
    enemies:[['skitter',6,2],['skitter',7,6],['husk',8,4],['archer',10,3],['archer',10,6],['bellringer',9,4],['husk',9,7]] },
  { title:'3 · The Drowned Belfry', objective:'Defeat the Abbot of Low Water',
    rows:[
      '..F..~~...R.',
      '.....~~..F..',
      '.R...BB.....',
      '....~~~~..^.',
      '..^..BB..F..',
      '....~~~~....',
      '.F...BB...R.',
      '.....~~.....',
      '..R..~~..F..'],
    heroes:[['warden',2,4],['lancer',1,3],['arbalist',0,5],['tidecaller',1,6],['ember',0,2]],
    enemies:[['abbot',9,4],['bellringer',10,3],['archer',10,6],['husk',8,2],['husk',8,6],['skitter',7,4]] },
];
export const STATUS_INFO = {
  soaked:{ label:'SOAKED', color:'#7fd8ff' }, burn:{ label:'BURN', color:'#ffb35c' },
  marked:{ label:'MARKED', color:'#ffe66d' }, guarded:{ label:'GUARDED', color:'#a8c8ff' },
  blind:{ label:'STEAM BLIND', color:'#e8e8e8' }, tolled:{ label:'TOLLED +2', color:'#ffe9a8' },
};
