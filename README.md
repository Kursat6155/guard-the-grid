# Guard the Grid: A Browser Game About False Meter Readings

A browser game and checked JavaScript model that finds the cheapest set of meters to protect against hidden false readings in a power grid.

### [▶ Play in your browser](https://kursat6155.github.io/guard-the-grid/) (five grids, and a new one every day)

[![Meters of a power grid are locked one by one. An attack shows false readings while the alarm level stays the same, until the defence is safe.](docs/img/game.gif)](https://kursat6155.github.io/guard-the-grid/)

[![CI](https://github.com/Kursat6155/guard-the-grid/actions/workflows/ci.yml/badge.svg)](https://github.com/Kursat6155/guard-the-grid/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
![No dependencies](https://img.shields.io/badge/dependencies-none-blue.svg)

Someone sends false meter readings to a power grid's control room. The lies fit together, so **the alarm stays quiet**. Which meters must you protect, and how cheaply can it be done?

## Three surprises

1. **A stricter alarm does not help.** One false meter raises the alarm value in grid 5 from 12 to at least 89. A coordinated lie leaves it exactly where it was.
2. **You do not need to protect everything.** For $n$ towns, $n - 1$ well-chosen meters stop every hidden attack in this model. One fewer is never enough.
3. **A simple greedy rule is perfect.** Take the cheapest meter that still tells you something new. [Nothing beats it, and the proof is short](docs/PROOF.md#5-the-cheapest-defence).

## The idea behind it

| Level | Topic | Where |
| --- | --- | --- |
| Beginner | A lie that fits, with three towns and no formulas | [Part 1](docs/PROOF.md#1-an-example-you-can-do-in-your-head) |
| Intermediate | How a control room estimates the state of a grid | [Parts 2 and 3](docs/PROOF.md#2-the-control-room) |
| Advanced | Safe means full rank, and greedy means cheapest | [Parts 4 and 5](docs/PROOF.md#4-when-is-a-defence-safe) |
| Practice | What real grids add | [Part 6](docs/PROOF.md#6-from-the-game-to-real-grids) |

The attack was [published in 2009](https://doi.org/10.1145/1653662.1653666) and is a standard topic in power system security. This project looks at it from the defender's side.

## Use the code

The core is one file without dependencies.

```js
import { cheapest, hiddenAttack, isSafe, level, meters } from "./web/js/grid.js";

const grid = level(4);
const defence = cheapest(grid);             // the meters to lock
isSafe(grid, defence);                      // true
hiddenAttack(grid, defence.slice(1));       // the lie that is possible with one lock less
```

## How it is checked

```bash
node --test tests_web/*.test.mjs
```

- The greedy price equals the result of a separate search over all defences, in every level and in 60 random grids.
- In 400 random defences, a hidden attack exists exactly when the rank condition says so, it never touches a locked meter, and it leaves the alarm value unchanged.
- Safety is decided with whole numbers of any size, so rounding cannot decide a level.
- The first two years of daily grids are generated and checked.

## Limits

This is a teaching model: a linear grid, an attacker who knows everything, and locks that never fail. [Part 6](docs/PROOF.md#6-from-the-game-to-real-grids) lists what is missing. Do not use it to judge the security of a real system.

## Related projects

- [outguess-the-machine](https://github.com/Kursat6155/outguess-the-machine): guard three gates against an attacker that learns your habits
- [grid-operator-sim](https://github.com/Kursat6155/grid-operator-sim): keep a power grid alive in a browser game on real grid physics
- [power-systems-notebooks](https://github.com/Kursat6155/power-systems-notebooks): load flow, short circuit and reliability from first principles
- [fewer-lines-more-power](https://github.com/Kursat6155/fewer-lines-more-power): switch off power lines and deliver more, with a proven maximum

## Related simulations

- [Hypothesis Testing](https://eigenarium.com/en/sim/hypothesis-testing/): when an alarm should ring and how often it is wrong.
- [Linear Transformations](https://eigenarium.com/en/sim/linear-transformations/): matrices as maps, the reason some false readings stay invisible.

[Eigenarium](https://eigenarium.com/en/) is my free, open collection of interactive science simulations.

## Contribute

A grid that is surprisingly hard, a clearer proof or a translation is welcome as an [issue](https://github.com/Kursat6155/guard-the-grid/issues).

## Citation and author

I study Engineering Technology for Strategy and Security (STRATEGOS) at the University of Genoa. This is an independent project, not course material. Citation data is in [`CITATION.cff`](CITATION.cff). Written by [Kürşat Deniz](https://github.com/Kursat6155) ([kursatdeniz.me](https://kursatdeniz.me)). MIT licence.
