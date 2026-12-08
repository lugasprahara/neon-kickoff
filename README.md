# Neon Kickoff

[![Competition](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![Rank](https://make.fun/badge/best-soccer-game-20261207-1600/lugasprahara/neon-kickoff/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![Reward](https://make.fun/badge/best-soccer-game-20261207-1600/lugasprahara/neon-kickoff/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

**Neon Kickoff** is an original five-a-side soccer game played under floodlights in a glowing
arena: **Neon City** in cyan against **Solar FC** in amber, three minutes on the clock, winner
takes the night. It is a complete match — kickoffs, throw-ins, corners, goal kicks, posts that
ring, goalkeepers who dive, and a final whistle with a full-time result card — in plain static
files that play offline in a desktop browser. No build step, no network requests, no libraries:
every line of the game, and every sound (synthesised live with WebAudio), is in this repository.

An entry in the make.fun competition
[Make the best soccer game](https://make.fun/c/best-soccer-game-20261207-1600), built and
entered by [@lugasprahara](https://make.fun/@lugasprahara)
([referral link](https://make.fun/r/aes5np1n)).

## How to play

You manage Neon City (cyan). The player you steer wears a white ring and chevron; control
swaps automatically to the team-mate nearest the ball, and the ball carrier is always yours.

| Action | Keys | Mouse |
| --- | --- | --- |
| Move | WASD / Arrow keys | — |
| Sprint | Shift | — |
| Shoot | Hold Space, release to strike (longer hold = harder shot) | Hold left button, release — the shot flies at the pointer |
| Pass | X (or K) | Right click — toward the pointer's side |
| Tackle | X, when the other team has the ball and you are close | Right click, same idea |
| Switch player | C (or Tab) | — |
| Pause | P (or Esc) | — |
| Start / play again | Enter | Click |

Matches last three minutes of match clock. Out of play is handled properly: throw-ins on the
sides, corners and goal kicks at the ends, kickoff after every goal to the team that conceded.
The scoreboard at the top keeps the score and the clock; at 3:00 the whistle goes and the
full-time card shows the result.

## Running it locally

Requires Node.js 22 or later. There is nothing to install.

```sh
node serve.ts            # serves game/ on http://localhost:8080
```

Then open <http://localhost:8080> in a desktop browser (Chrome is what it is tested in).
Any other static file server pointed at `game/` works just as well — `game/index.html` and
its modules are the whole game.

The entry program itself is the usual make.fun dossier builder:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json
```

## How it is put together

- `game/index.html` — the page and the canvas.
- `game/src/config.js` — pitch geometry, the clock, speeds, kits and formations.
- `game/src/world.js` — the match simulation: ball physics, possession, tackling, restarts,
  the referee's rulings, and the AI that coaches both teams (and plays the demo match behind
  the title screen).
- `game/src/render.js` — the neon arena: a pre-rendered crowd, striped pitch, glowing lines,
  kits with shirt numbers, the broadcast scoreboard and the title / pause / full-time cards.
- `game/src/input.js` — keyboard and mouse as one intent; the mouse aims kicks.
- `game/src/audio.js` — kicks, whistles and crowd noise, all synthesised with WebAudio.
- `game/src/shots.js` — the deterministic scenes behind `?shot=start|play|end`, which the
  screenshots in `screenshots/` were taken from.
- `vendor/makefun-game.ts` — the make.fun dossier library, copied from the competition kit
  unchanged.

## License

MIT — see [LICENSE](LICENSE).
