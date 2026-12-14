// Mouse + keyboard input, translated to board tiles and UI clicks.
import { COLS, ROWS, TILE, BOARD_X, BOARD_Y } from './config.js';

export function attachInput(canvas, handlers) {
  const toLocal = (ev) => {
    const r = canvas.getBoundingClientRect();
    return { x: (ev.clientX - r.left) * 1280 / r.width, y: (ev.clientY - r.top) * 800 / r.height };
  };
  const toTile = (p) => {
    const x = Math.floor((p.x - BOARD_X) / TILE), y = Math.floor((p.y - BOARD_Y) / TILE);
    return x >= 0 && y >= 0 && x < COLS && y < ROWS ? { x, y } : null;
  };
  canvas.addEventListener('mousemove', (ev) => { const p = toLocal(ev); handlers.hover(p, toTile(p)); });
  canvas.addEventListener('click', (ev) => { const p = toLocal(ev); handlers.click(p, toTile(p)); });
  window.addEventListener('keydown', (ev) => {
    const k = ev.key.toLowerCase();
    if (['arrowup','arrowdown','arrowleft','arrowright',' '].includes(k)) ev.preventDefault();
    handlers.key(k, ev);
  });
}
export const KEY_DIRS = {
  arrowup:[0,-1], w:[0,-1], arrowdown:[0,1], s:[0,1],
  arrowleft:[-1,0], a:[-1,0], arrowright:[1,0], d:[1,0],
};
