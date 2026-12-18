# 🏮 Lantern Tide — a duel of four seasons

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/gdd-sys/best-card-game-20261218-0000/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/gdd-sys/best-card-game-20261218-0000/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

Entered in the make.fun bounty **“Make the best card game”**:
https://make.fun/bounty/best-card-game-20261218-0000

A complete, original card duel that runs offline in a desktop browser from
static files — no build step, no network, no libraries, no image or audio
files (the river, lanterns and every sound are generated in code).

## The game

You are the Lantern Bearer, crossing the night river against a Keeper who
guards the far shore. Bring their health to 0 before they snuff yours.

- **Four elements**, told apart by colour *and* shape: ▲ Ember (speed and
  direct fire), ● Tide (draw and freeze), ✿ Bloom (healing and growth),
  ◆ Stone (armor and walls). 21 distinct cards, two 24-card decks.
- **Resonance ⛓** — the core combo: play cards of one element in a row and
  each later spirit in the chain arrives bigger (+1/+1, then +2/+2…). Break
  the chain and it resets, so every hand asks: chain now, or answer the board?
- **A readable opponent**: the Keeper announces its **intent** every turn
  (“LETHAL”, “summoning something vast”, “must break your Guard”…) computed
  from the real position — then plays value trades, guard-aware attacks and
  its own resonance chains. Three Keepers, from apprentice to the Drowned Elder.
- **Keywords**: Swift, Guard, Ward, Thorns, Frozen; armor, fatigue, rites
  (one-shot spells), growing ember energy to 10.
- **Feel**: dealt hands, summon pops, floating damage, spark bursts, screen
  shake, a drifting lantern river, synthesized WebAudio chimes, victory confetti.

## Play

```sh
node serve.ts          # then open http://localhost:8080
```

Mouse: click a glowing card to play it; click a READY spirit, then its target
(or the Keeper's portrait to strike face). Keyboard: `1–8` select, `Enter`
play, `Space` end turn, `H` help, `M` mute, `Esc` cancel.

## Layout

| File | Job |
|---|---|
| `game/index.html` | Table, title, help and end screens |
| `game/styles.css` | Night-river look, card faces, animations |
| `game/src/cards.js` | Element + card catalog, both decks |
| `game/src/engine.js` | Pure rules: turns, resonance, combat, effects |
| `game/src/ai.js` | The Keeper: intent, card choice, attack choice |
| `game/src/render.js` | Card faces, board spirits, hero strips |
| `game/src/fx.js` | River canvas, particles, synthesized sound |
| `game/src/main.js` | Screens, input, turn flow, screenshot staging |
| `main.ts` | Hands `game/` + `screenshots/` + dossier to `/output` |
| `vendor/makefun-game.ts` | The kit's dossier library, unchanged |

## Hand in / verify

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots in `screenshots/` are real renders of the game (staged through the
engine itself via `?shot=table|title|win|lose`, see `shots.json`): the cover is
a mid-duel table with both shores populated, a live resonance chain and the
Keeper's intent showing.

MIT licensed — see `LICENSE`.
