# Banner of the Ninth Bell

[![make.fun bounty](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Tuapaaas/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Tuapaaas/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)

A turn-based tactics game for the browser. Five wardens hold the flooded
causeways of a bell-tower valley against the Gloam, across three maps:
the Sunken Causeway, the Bellwood Ambush, and the Drowned Belfry, where the
Abbot of Low Water telegraphs a flood-slam you must step out of.

## How to play

- Units act one at a time in **initiative order** (by speed) — the queue is
  at the top, the gold ring marks who is acting now.
- On a hero's turn: **Move** on blue tiles, then **Attack** (red) or use an
  **Ability** (purple), or **Wait**.
- Hover a target to see the **damage forecast** before you commit: damage,
  hit chance, counterattack, and *why* (forest cover, hill bonus, guarding…).
- Terrain matters: forest gives cover (−25% hit), hills boost ranged units,
  ruins reduce damage, shallow water costs 2 move and leaves you **Soaked**.
- Combos: Soak a foe with the Tidecaller, then burn it with the Emberwright
  for **Steam Blind**; Mark a foe with the Arbalist, then charge it with the
  Lancer (move 3+ first) for bonus damage; the Warden's Shieldwall guards
  adjacent allies.
- Enemies think too: they pick targets by expected value, Bellringers buff
  their kin, and the boss telegraphs a 3×3 slam one turn ahead.
- Win by clearing each map (map 3: defeat the Abbot). Lose if all wardens fall.

## Controls

Mouse click, or arrows/WASD + Enter. `1` Move, `2` Attack, `3` Ability,
`4` Wait, `E` end turn, `Esc` cancel, `Tab` inspect hero, `H` help,
`R` restart map, `M` mute. Difficulty (Story/Standard/Hard) is chosen on the
title screen. Add `?seed=N` to the URL for a deterministic battle.

## Run it

Static files, no build step, no network requests. Either open
`game/index.html` in a desktop browser, or serve it:

```
node serve.ts        # then open http://localhost:8137
```

`main.ts` is the hand-in program: it copies `game/` and `screenshots/` to
`MAKEFUN_OUTPUT_DIR` (or `/output`) and writes `dossier.json` via
`vendor/makefun-game.ts`.

## Layout

- `game/index.html` — page shell
- `game/src/config.js` — classes, terrain, maps
- `game/src/world.js` — state, pathfinding, damage forecast, enemy AI
- `game/src/render.js` — board, unit silhouettes, overlays, effects
- `game/src/hud.js` — turn order, unit card, forecast, combat log
- `game/src/input.js` — mouse + keyboard
- `game/src/audio.js` — WebAudio synth sound effects (no audio files)
- `game/src/main.js` — boot, turn flow, combat, screens, screenshot staging
- `screenshots/` — four real renders (`?shot=1..4&seed=7`, see `shots.json`)

All code, art, names and sounds are original; units and terrain are drawn
with canvas primitives. MIT licensed (see `LICENSE`).
