# Chess: scope, architecture and roadmap

## Intent

A two-player (same screen) chess game in TypeScript, built as a learning
project in clean, composition-first OOP with design patterns. The goal is the
design itself, not a product for users. The current code is the third
refactor and a starting point; it may be rebuilt as far as needed.

The main problem of the previous attempts was coupling: classes reached into
each other in every direction (`Move -> Board -> Painter -> Board`,
`Condition -> Board -> Painter`, `Player <-> Board`), so every change spread.

## Scope

In:

- Full rules: all piece moves, castling, en passant, promotion, check,
  checkmate, stalemate.
- Draws: stalemate, fifty-move rule, threefold repetition, insufficient
  material, draw by agreement.
- Move history with undo and redo.
- FEN import and export.
- PGN / SAN notation.
- Chess clock.

Out (separate topics): computer opponent, online play.

## Architecture

Layers with dependencies pointing one way only:

```
UI  ->  Game (turns, history, undo)  ->  Rules  ->  Movement  ->  Model
```

- A lower layer never imports a higher one.
- A lower layer reports upwards by returning values or emitting events
  (Observer), never by calling the UI.
- Domain state is immutable: an operation returns a new value instead of
  changing an existing one.
- Composition over inheritance: behaviour is assembled from small objects
  behind interfaces, not inherited from base classes.

## Subsystems, in order

Each subsystem goes through the full `.ai/` process (brainstorming, contract
in code, plan, tests, implementation) and gets its own spec.

1. **Model** - square, piece, board, position state, FEN.
   Spec: [2026-12-16-model-design.md](2026-12-16-model-design.md).
2. **Move generation** - `Move` as a value describing one move, pseudo-legal
   moves per piece type (castling included), attack detection, and
   `applyMove(position, move)`.
   Spec: [2026-12-16-moves-design.md](2026-12-16-moves-design.md).
3. **Rules** - legality (own king not left in check), game outcome (check,
   mate, stalemate, draws). Must reject positions where the side not to move
   is in check (precondition of the movement layer).
4. **Game** - turns, history, undo/redo, events for the UI.
5. **UI** - board rendering, input, promotion choice. The old code under
   `src/` is removed at the end of this step, as its own task.
6. **Extras**, two separate parts, each with its own spec:
   - **Notation** - SAN and PGN.
     Spec: [2026-12-19-notation-design.md](2026-12-19-notation-design.md).
   - **Clock** - time for each side, loss on time.
     Spec: [2026-12-19-clock-design.md](2026-12-19-clock-design.md).

The new code is written next to the old one; the old game keeps running until
the new UI replaces it.
