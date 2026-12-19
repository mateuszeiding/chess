# Chess

Chess for two people at one screen, in TypeScript and without a framework.
A learning project: the point is the design, built from small objects that
depend on each other in one direction only.

- All rules: castling, en passant, promotion, checkmate, stalemate and every
  draw (repetition, fifty and seventy-five moves, insufficient material,
  agreement).
- Undo and redo of the whole game, endings included.
- Saving and loading a position (FEN) or a whole game (PGN).
- A chess clock with an increment per move.

There is no computer opponent and no online play.

## Running it

You need [Node.js](https://nodejs.org) and [pnpm](https://pnpm.io).

```
pnpm install
pnpm dev
```

| Command | What it does |
|---|---|
| `pnpm test` | runs the tests |
| `pnpm typecheck` | checks the types |
| `pnpm lint` | checks style and formatting (`pnpm lint --write` fixes them) |
| `pnpm build` | builds the app into `dist/` |

## How it is built

```
UI  ->  Clock, Notation  ->  Game  ->  Rules  ->  Movement  ->  Model
```

Every layer may use the ones to its right, never the ones to its left. Clock
and Notation do not know each other. Changes travel back as signals the
higher layer subscribes to.

| Folder in `src/` | What it knows | Start reading at | Design |
|---|---|---|---|
| `model` | pieces, squares, an immutable position, FEN | [Position.ts](src/model/Position.ts) | [spec](.ai/docs/specs/2026-12-16-model-design.md) |
| `movement` | how pieces move and attack | [movement.ts](src/movement/movement.ts) | [spec](.ai/docs/specs/2026-12-16-moves-design.md) |
| `rules` | which moves are legal, when the game ends | [LegalPosition.ts](src/rules/LegalPosition.ts) | [spec](.ai/docs/specs/2026-12-17-rules-design.md) |
| `game` | history, undo, the players' decisions | [Game.ts](src/game/Game.ts) | [spec](.ai/docs/specs/2026-12-18-game-design.md) |
| `notation` | SAN and PGN text | [Pgn.ts](src/notation/Pgn.ts) | [spec](.ai/docs/specs/2026-12-19-notation-design.md) |
| `clock` | the time of both players | [Clock.ts](src/clock/Clock.ts) | [spec](.ai/docs/specs/2026-12-19-clock-design.md) |
| `ui` | the screen and the clicks | [startApp.ts](src/ui/startApp.ts) | [spec](.ai/docs/specs/2026-12-18-ui-design.md) |

`shared` holds two small helpers that know nothing about chess: `Result` for
expected errors and `Signal` for "something changed".

Each spec records the decisions behind its layer: the options considered, the
one chosen and what it costs. The [roadmap](.ai/docs/specs/2026-12-16-chess-roadmap-design.md)
shows the whole picture.
