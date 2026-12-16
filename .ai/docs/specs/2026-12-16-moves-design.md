# Subsystem 2: Move generation

Part of [the roadmap](2026-12-16-chess-roadmap-design.md). Builds on
[the model](2026-12-16-model-design.md). The moves layer answers "what moves
follow from how the pieces move?" and "what position does a move lead to?".

## Goals

- `Move` as an immutable value that fully describes one move.
- Pseudo-legal move generation for the side to move: every move that follows
  piece movement, castling and en passant rules, without checking whether the
  mover's own king is left in check.
- Attack detection: "is this square attacked by that colour?".
- Making a move: `applyMove(position, move)` returns the next `Position`.

Non-goals: filtering out moves that leave the own king in check, check, mate,
stalemate, draws (all subsystem 3); notation (subsystem 6); game flow and undo
(subsystem 4).

Anti-goals: the model importing anything from this layer; a generic condition
system that pawn or castling rules have to be squeezed into (the failure mode
of the old code); a move that needs extra information from outside to be
understood.

## Constraints

- Same as the model: `erasableSyntaxOnly` (no `enum`, no parameter
  properties), immutable values, new code next to the old code.
- New code lives in `src/movement/`. (`src/moves/` is taken by the old code,
  which stays untouched until the UI subsystem removes it.)
- Depends only on `src/model/` and `src/shared/`.

## Decisions

### 1. A move is a discriminated union of move kinds

Options considered:

- **A. Minimal, like UCI: `{ from, to, promotion? }`.** Everything else is
  derived from the position when the move is made; every consumer that needs
  to know what the move *is* (notation, UI, fifty-move rule) derives it again.
- **B. A union of kinds**, each with its own shape; making a move is one
  function with an exhaustive `switch`.
- **C. A move that applies itself** (Command): `interface Move { apply(p) }`
  with one class per kind.

**Chosen: B.** This is the expression problem: C makes new kinds cheap and new
operations expensive, B the reverse. Chess move kinds are fixed forever while
operations keep growing (apply, SAN, PGN, UI highlighting), so B fits.

Consequence: making a move is a function in this layer,
`applyMove(position, move)`, not a method on `Position`. This replaces
`Position.apply(move)` from the model spec; `Position` keeps knowing nothing
about moves.

### 2. Generators: two reusable parts for regular pieces, dedicated ones for the exceptions

Every generator implements one interface (Strategy), kept in a registry keyed
by `PieceType` (model spec, decision 2).

Options considered:

- **A. One hand-written generator per piece type** - simple, but bishop, rook
  and queen (and knight and king) duplicate each other.
- **B. Everything composed from patterns and conditions** (Composite +
  Specification, like the old code) - elegant for regular pieces, but pawn and
  castling rules depend on history and the whole position, so conditions end
  up needing everything and the abstraction leaks.
- **C. `StepMoves(offsets)` and `SlideMoves(directions)` for regular pieces;
  `PawnMoves` and castling written directly.**

**Chosen: C.** Use a pattern where the variation is regular; do not force the
exceptions into it. Two parts cover five piece types.

The `MoveGenerator` interface is the seam that keeps the design open: any
generator can be rewritten without touching the rest (Open/Closed).

### 3. Attack detection lives in this layer; castling is generated here completely

Options considered:

- **A. In the moves layer.** "Is the square attacked by Black?" is geometry:
  could a black piece capture there. The castling generator checks everything
  itself; the rules layer uses the same function for check.
- **B. In the rules layer.** The generator proposes castling from rights and
  empty squares, the rules filter out the attacked cases; the castling rule is
  split across two layers.

**Chosen: A.** One place for the castling rule; attack geometry sits next to
the move geometry it comes from. The rules layer stands above and uses it.

Castling is generated when all hold: the right is still there, every square
between king and rook is empty, the king is not attacked, and the square the
king passes over and the square it lands on are not attacked.

### 4. Promotion yields four separate moves

Options considered:

- **A. Four moves per promotion** (to queen, rook, bishop, knight); the UI
  shows a choice among the moves that match the dragged pawn.
- **B. One promotion move; the piece is chosen when it is made** - the move no
  longer describes the change completely.

**Chosen: A.** A move is a complete description of a change, without
exceptions. A promotion that captures is still a `Promotion`, with
`captured` set.

### 5. What `applyMove` updates

Chess rules, confirmed with the user:

- Side to move: always the other side.
- Fullmove number: +1 after Black's move.
- Halfmove clock: 0 after a pawn move or any capture, otherwise +1.
- Castling rights: a king move removes both of that colour's rights; a rook
  move from its corner removes that side's right; any move that lands on a
  corner (a1, h1, a8, h8) removes the opponent's right on that side, because
  its rook was just captured.
- En passant square: set after a double step only if a pawn of the opponent
  stands next to the landing square and could capture en passant; otherwise
  `null`.

The en passant choice, options considered:

- **A. Always set after a double step** (original FEN standard) - positions
  that are the same by the rules can look different, so repetition detection
  would have to work out whether en passant was possible.
- **B. Set only when an opposing pawn stands next to the landing square**
  (what modern tools such as Stockfish write).

**Chosen: B.** Computed once per move instead of on every comparison. Known
gap left to subsystem 3: an adjacent pawn that cannot capture because it is
pinned to its king still sets the square.

## The layer as it will be used

```ts
type Move =
  | { kind: "quiet";       from: Square; to: Square; piece: Piece }
  | { kind: "capture";     from: Square; to: Square; piece: Piece; captured: Piece }
  | { kind: "double-step"; from: Square; to: Square; piece: Piece }
  | { kind: "en-passant";  from: Square; to: Square; piece: Piece; capturedOn: Square }
  | { kind: "castling";    from: Square; to: Square; color: Color; side: CastlingSide }
  | { kind: "promotion";   from: Square; to: Square; piece: Piece;
                           promoteTo: PromotionType; captured: Piece | null };
// PromotionType = "queen" | "rook" | "bishop" | "knight"

interface MoveGenerator {
  generate(position: Position, from: Square): readonly Move[];
}

generateMoves(position);                  // readonly Move[]: pseudo-legal, side to move
isAttacked(position, square, byColor);    // boolean
applyMove(position, move);                // Position
```

## Calls made by the builder

- Every move kind has `from` and `to`, so the UI can match a click or drag to
  moves without knowing kinds. For castling they are the king's squares (e1 to
  g1 for White kingside); the rook's squares follow from `color` and `side`.
- Moves carry the moving `piece` and the `captured` piece. Both can be derived
  from the position, but carrying them makes a move understandable on its own
  (anti-goal: no outside information needed).
- The registry is a module-level constant, not an injected object. There are
  no variants in scope, so injection would be unused flexibility (YAGNI); the
  `MoveGenerator` interface keeps that door open.
- Castling is produced by the king's generator, which composes
  `StepMoves(ALL_DIRECTIONS)` with a castling generator.
- `applyMove` trusts its input: it assumes `move` was generated for
  `position`. Passing a foreign move is a programmer error; the resulting
  `Position.create` may throw.
- Precondition of `generateMoves` and `applyMove` (decided with the user after
  the final review): the side not to move is not in check. The model allows
  such positions (that invariant belongs to the rules layer), and in them a
  king capture would be generated, which `applyMove` rejects by throwing. The
  rules layer (subsystem 3) rejects such positions when they are loaded;
  generators are not changed to hide the symptom.

- On a `promotion`, `piece` is the pawn; `promoteTo` is what it becomes.
- `isAttacked` asks whether a piece of `byColor` could capture on the square
  if an enemy stood there, regardless of who occupies it now (so a defended
  piece's square counts as attacked).
- `generate` on an empty square, or on a square holding a piece of the side
  not to move, returns an empty array.
- Correctness is checked with perft: tests filter the pseudo-legal moves
  themselves (`applyMove`, then `isAttacked` on the mover's king) and compare
  node counts with published values for well-known positions. Pseudo-legal
  counts alone have no reference values.

## Left to the builder

File layout inside `src/movement/`, private helper names, the order of
moves in the returned array, how `isAttacked` is computed (reverse lookup from
the square or scanning enemy pieces).
