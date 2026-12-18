# Subsystem 3: Rules

Part of [the roadmap](2026-12-16-chess-roadmap-design.md). Builds on
[the model](2026-12-16-model-design.md) and
[move generation](2026-12-16-moves-design.md). The rules layer is the
referee: it answers "which moves are allowed?" and "is the game over, and
how?".

## Goals

- Legal moves: the pseudo-legal moves that do not leave the mover's own king
  in check.
- Check, checkmate, stalemate.
- Draws decided by the position and its history: insufficient material,
  repetition, the fifty/seventy-five-move rule, following FIDE (see decision
  2).
- A guarantee that the layers below only ever see positions where the side
  not to move is not in check (the precondition of `generateMoves` and
  `applyMove`).

Non-goals: draw by agreement and the act of claiming a draw (the game layer,
subsystem 4: both are a player's decision, not a property of the position);
resignation and time loss (subsystems 4 and 6); notation (subsystem 6).

Anti-goals: the rules layer holding mutable state; the movement layer
importing anything from the rules; end conditions as a list of pluggable
objects (see decision 3).

## Constraints

- Same as the earlier subsystems: `erasableSyntaxOnly` (no `enum`, no
  parameter properties), immutable values, new code next to the old code.
- New code lives in `src/rules/`.
- Dependencies: rules import model and movement; nothing below imports rules.

## Chess rules this layer implements

Confirmed with the user:

- A move is **legal** if, after it, the mover's own king is not attacked.
- **Check**: the king of the side to move is attacked. **Checkmate**: check
  and no legal move; the other side wins. **Stalemate**: no check and no legal
  move; draw.
- **Insufficient material** (draw, ends the game): only these cases:
  - king against king;
  - king and one bishop, or king and one knight, against a lone king;
  - only kings and bishops, with every bishop on squares of the same colour
    (any number, either side).
  Any pawn, rook or queen, two knights, or bishop against knight is
  sufficient: mate is possible if the opponent plays badly.
- **Repetition**: the same position (see "Same position" below) has occurred
  three times, not necessarily in a row: a player may claim a draw. Five
  times: the game ends in a draw.
- **Fifty/seventy-five-move rule**: `halfmoveClock >= 100` (fifty moves of
  each side without a pawn move or capture): a player may claim a draw.
  `halfmoveClock >= 150`: the game ends in a draw.
- A checkmate always wins, also on the move that would reach a seventy-five
  move or fivefold draw.

**Same position** (for repetition): same pieces on the same squares, same
side to move, same castling rights, and same en passant possibility. The en
passant square counts only if an en passant capture is actually legal. This
closes the gap noted in the moves spec: a pinned pawn next to the landing
square sets the square in `Position`, but does not make two positions
differ here.

## Decisions

### 1. Repetition: the game stores the history, the rules count it

Options considered:

- **A. The game counts.** The rules provide only a position key; the game
  layer keeps a map key -> count. The draw rule is split over two layers.
- **B. The rules receive the history as data.** The game stores the earlier
  positions (it needs them for undo anyway) and passes them in; the rules
  build the key -> count map for the one call and throw it away.
- **C. A stateful rules object** that collects positions as moves are made.
  Undo has to roll back state in two places.
- **D. An immutable counter value** stored by the game next to every
  position. Two things to keep in sync: positions and counters.

**Chosen: B.** One source of truth (the list of positions); the counter is
always derived from it. Counting from scratch is cheap: only positions since
the last pawn move or capture can repeat (at most ~150).

### 2. Draws follow FIDE: claimable versus automatic

Options considered:

- **A. Automatic at three repetitions and fifty moves.** One shape of result,
  but not the rules: a player who wants to play on cannot.
- **B. As in FIDE.** The result separates "the game is over" from "a draw
  may be claimed".

**Chosen: B.** The analysis reports both (see decision 3). Claiming itself is
done in the game layer, through the same channel as a draw by agreement.

### 3. One analysis call returning a value object

Options considered:

- **A. Separate functions** (`legalMoves`, `isCheck`, `outcome`,
  `claimableDraw`). The outcome needs the legal moves too, so work is
  repeated and the caller has to combine the pieces.
- **B. One `analyze` returning an immutable `Analysis`** with legal moves,
  check, outcome and claimable draw. Small, separately tested functions
  inside; `analyze` composes them.
- **C. A list of end-condition objects** (Specification / Chain of
  Responsibility). FIDE fixes the list, and the order matters (checkmate
  beats a seventy-five move draw), which a list would hide.

**Chosen: B.**

### 4. `LegalPosition`: a position the referee has approved

Options considered:

- **A. A check function** the caller must remember to call.
- **B. `analyze` checks every time**, so every call returns a result or an
  error, although only externally loaded positions can fail.
- **C. A wrapper type that can only be obtained after the check**
  (smart constructor, "parse, don't validate", as `Position.create` in the
  model).

**Chosen: C.** The compiler rejects an unchecked position. `LegalPosition`
wraps a `Position` (composition). It is created only by `load` (a position
from outside, checked) and by `play` (after a legal move, legal by
construction). The game layer talks to the referee only; it does not call
`applyMove` itself.

### 5. Insufficient material: the standard list

Options considered:

- **A. The standard list of cases** (see "Chess rules" above).
- **B. Full dead-position analysis** (for example locked pawn chains). A
  search problem of its own, rare in real games.

**Chosen: A.**

### 6. The referee's operations are methods on `LegalPosition`

Options considered:

- **A. Free functions** `load`, `play`, `analyze`, as in the movement layer
  (there the logic spans several move kinds).
- **B. Methods** `LegalPosition.load`, `legal.play(move)`,
  `legal.analyze(history)`, as in the model (`Position.create`,
  `board.with`).

**Chosen: B.** Everything here revolves around one type. The methods only
compose small functions that live next to it (legal move filter, material,
repetition), so the class stays small.

## The layer as it will be used

```ts
const loaded = LegalPosition.load(position); // Result<LegalPosition, LoadError>
const start = LegalPosition.initial();

const analysis = start.analyze([]); // history: earlier positions, oldest first
analysis.legalMoves;     // readonly Move[]
analysis.inCheck;        // boolean
analysis.outcome;        // { kind: "ongoing" } | { kind: "checkmate", winner }
                         // | { kind: "draw", reason }
analysis.claimableDraw;  // "threefold-repetition" | "fifty-move-rule" | null

const next = start.play(analysis.legalMoves[0]); // LegalPosition
next.analyze([start]);
```

Draw reasons for `outcome`: `stalemate`, `insufficient-material`,
`fivefold-repetition`, `seventy-five-move-rule`.

## Calls made by the AI (for the user to check)

- `LegalPosition.initial()` exists, so the game can start without handling a
  `Result` for a position known to be legal.
- `LegalPosition` exposes the wrapped position read-only as
  `legal.position`, so the game and the UI can read the board, side to move
  and FEN.
- `LoadError` has one code: `opponent-in-check` (the side not to move is in
  check). Positions that break model invariants never reach `load`:
  `Position.create` already rejects them. A position that is already
  checkmate or stalemate, or has `halfmoveClock >= 150`, loads fine;
  `analyze` reports its outcome.
- `play(move)` with a move that is not among the legal moves is a programmer
  error and throws (model decision 7). It checks membership, it does not
  trust the caller. It does not look at the outcome: after checkmate or
  stalemate there are no legal moves, so any move throws; after an automatic
  draw the legal moves still play. Stopping play is the game layer's job.
- `history` is `readonly LegalPosition[]`: the positions before the current
  one, oldest first. The current position counts as one occurrence on its
  own; it is not in `history`. The rules trust the history (it comes from the
  game layer, which builds it from `play`) and do not validate it; they count
  occurrences by key only.
- Castling rights in the key are the stored flags, not whether castling is
  playable right now (FIDE: the right, not the possibility).
- `winner` in a checkmate is a model `Color`: the side that is not to move.
- `analysis.legalMoves` lists the legal moves also when the outcome is an
  automatic draw (insufficient material, fivefold, seventy-five). Whether
  moves may still be played is the game layer's call: it stops play when the
  outcome is not `ongoing`.
- `claimableDraw` is reported only while the outcome is `ongoing`. If both
  apply, `threefold-repetition` is reported.
- Not modelled: claiming in advance (FIDE lets a player announce a move that
  will make the third repetition or the fiftieth move and claim before
  playing it). A claim refers to the current position only.
- Precedence when several outcomes apply: checkmate, stalemate, insufficient
  material, fivefold repetition, seventy-five-move rule. Only checkmate
  changes the result; among draws the order picks the reported reason.

## Left to the builder

- File layout inside `src/rules/`.
- How the repetition key is represented (for example the first four FEN
  fields with the en passant field adjusted).
- Whether `LegalPosition` caches its legal moves and its repetition key
  internally. Computing a key needs the legal en passant check, so caching
  the key per `LegalPosition` (or checking only when an en passant square is
  set) keeps counting over a history cheap.
- Whether repetition counting looks only at the last `halfmoveClock` entries
  of the history (an optimisation; the result is the same).
