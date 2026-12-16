# Subsystem 1: Model

Part of [the roadmap](2026-12-16-chess-roadmap-design.md). The model is the
lowest layer: it describes a chess position and knows nothing about how pieces
move, rules, the game flow or the UI.

## Goals

- Square, piece, board and full position state as immutable values.
- FEN import and export.
- Invariants checked once, when a position is created, so the rest of the code
  can rely on them.

Non-goals: move generation and making moves (subsystem 2), check
detection and other rules (subsystem 3), position equality for repetition
(subsystem 3).

Anti-goals: anything in the model importing from moves, rules, game or UI;
any public way to change a value after it is created.

## Constraints

- `tsconfig.json` has `erasableSyntaxOnly`: no `enum`, no constructor
  parameter properties. Use `as const` objects or string unions.
- New code lives in `src/model/`, next to the old code, which stays untouched
  and running.

## Decisions

### 1. Position state is immutable

Options considered:

- **A. Mutable board with make/unmake** (Command with undo). The standard in
  chess engines and libraries (Stockfish, python-chess, chess.js), driven by
  speed. Each move must store what it destroyed (captured piece, castling
  rights, en passant square, halfmove clock) to undo it; every forgotten piece
  is a late-surfacing bug, and every holder of a board reference sees it
  change.
- **B. Immutable position** (Value Object). Making a move returns a new
  position. Legality checks need no cleanup, undo is a list of past positions
  (Memento for free), repetition is a comparison of positions. Costs an
  allocation per move, which does not matter without a computer opponent.
- **C. Mutable board plus cloning** (Prototype; the current code). Combines
  the bugs of A with the cost of B.

**Chosen: B.** We optimise for correctness and clarity, not nodes per second.
B is also the reversible choice: an `apply(move): Position` interface can be
backed by a faster implementation later; code written against a mutable board
cannot be moved to B without rewriting it. With B, undo needs no Command
pattern.

### 2. A piece is a value; movement lives elsewhere

A piece does not know its square: placement lives only in the board.

Options considered:

- **A. A class per piece type** (inheritance, `Rook extends Piece`). The piece
  needs a position to compute moves, so the model depends on move generation
  and the dependency cycle returns; castling and en passant cannot be computed
  from one piece anyway.
- **B. Piece is data `{ type, color }`; move generation keeps a registry
  `type -> MoveGenerator`** (Value Object + Strategy). The model knows nothing
  about movement.
- **C. Piece holds a reference to its movement strategy** (composition). Better
  than A, but the model still depends on the moves layer. Only right when
  pieces of the same type can move differently.

**Chosen: B.** Pieces differ only in behaviour, not in data or identity, and
the behaviour belongs to the type. The main reason is the dependency
direction; sharing instances (Flyweight) is a bonus of immutability.

### 3. A square is a class with exactly 64 instances

Options considered:

- **A. `Square` class, one instance per square** (Value Object + Flyweight).
  `===` works, `offset()` returns `Square | null` so leaving the board shows in
  the type.
- **B. Number 0-63** (branded). Fastest, unreadable in tests and logs,
  behaviour ends up in loose helper functions.
- **C. String union `"a1" | ... | "h8"`**. Readable and type-safe, but every
  offset parses and rebuilds the string.

**Chosen: A.** Fixes the current problems at once: manual `x/y` comparison,
`isValid` scattered around, and colour-dependent direction in `getOffset`
(the pawn's direction belongs to the pawn's move generator).

### 4. An empty square is `null`

Options considered:

- **A. `Piece | null`** - the compiler (`strictNullChecks`) forces every caller
  to handle the empty square.
- **B. Null Object `EmptyPiece`** (the current code) - adds a fake colour and
  type `"none"` that every condition must remember to exclude.
- **C. `Option<Piece>`** - the same as A with more code.

**Chosen: A.** Null Object fits when "nothing" has a neutral behaviour every
caller would otherwise repeat (a `NullLogger`). Here callers treat an empty
square differently from an occupied one (move vs capture), so a Null Object
would hide a real difference.

How the board stores pieces is not a design decision; it is hidden behind the
board's interface.

### 5. FEN is a separate module

Options considered:

- **A. On the position: `Position.fromFen()`, `toFen()`** - simple, but every
  new format (PGN, debug output) grows `Position` with non-chess concerns.
- **B. `Fen.parse(text)`, `Fen.stringify(position)`** (Mapper / Serializer at
  the edge). `Fen` knows `Position`, not the other way round.
- **C. B plus a `PositionBuilder`** - not needed: tests set up a position with
  one FEN line.

**Chosen: B.**

### 6. Invariants of a position

Every `Position` that exists guarantees:

1. Each side has exactly one king.
2. No pawn stands on rank 1 or rank 8.
3. If there is an en passant square, it is one a pawn's double step could have
   just left: on rank 6 when White is to move (rank 3 when Black is to move),
   with the square itself and the pawn's start square empty, and a pawn of the
   side that just moved on the square it landed on (for e6: e7 and e6 empty,
   a black pawn on e5).
4. Each castling right implies the king and that rook on their start squares
   (White: king e1, rooks a1/h1; Black: king e8, rooks a8/h8).
5. `halfmoveClock` is a safe integer >= 0, `fullmoveNumber` a safe integer
   >= 1 (`Number.isSafeInteger`), so FEN round trips stay exact.

Owned by the rules layer, because the model cannot see attacks: the side not to
move is not in check.

Deliberately not checked: whether the position is reachable from the start
(for example nine queens).

### 7. Errors

Options considered:

- **A. Exceptions everywhere** - the signature hides that parsing can fail.
- **B. `Result` everywhere** - honest types, but impossible failures must be
  unwrapped too.
- **C. By kind of error.** Expected failure from outside (text from the user):
  `Fen.parse` returns `Result<Position, FenError>`. Programmer error (code
  builds a position that breaks an invariant): creating the `Position` throws.

**Chosen: C.** Exceptions mean a bug; values mean a normal outcome.

## The model as it will be used

```ts
Square.from("e4");               // the one e4 instance
Square.at(4, 3);                 // file index 0-7 (a-h), rank index 0-7 (1-8)
square.offset(1, 2);             // Square | null

Piece.of("white", "rook");       // one of 12 shared instances

board.get(square);               // Piece | null
board.with(square, piece);       // new Board
board.without(square);           // new Board
board.pieces();                  // Iterable<[Square, Piece]>

position.board; position.sideToMove; position.castlingRights;
position.enPassantSquare; position.halfmoveClock; position.fullmoveNumber;
position.kingOf("white");        // Square, guaranteed by invariant 1

Fen.parse(text);                 // Result<Position, FenError>
Fen.stringify(position);         // string
```

Castling rights: an immutable value with four flags (white/black x
kingside/queenside), matching FEN.

## Calls made by the builder

- File index 0-7 maps to a-h, rank index 0-7 maps to ranks 1-8 (rank 1 is
  White's side). The old code had row 0 at rank 8; the new model does not
  follow it.
- Pieces are interned (`Piece.of`) so `===` works, like squares.
- Invariant checks live in one place that can report violations as values;
  the `Position` factory throws on them, `Fen.parse` turns them into a
  `FenError`. This way an invalid FEN from the user is an expected failure,
  not an exception.
- The board stores pieces in a `Map<Square, Piece>`.
- A position is created with `Position.create({ board, sideToMove,
  castlingRights, enPassantSquare, halfmoveClock, fullmoveNumber })` (one
  options object, throws on a broken invariant). `Position.initial()` returns
  the standard start position and is part of this subsystem; it is built in
  code, not by parsing FEN, so the model does not depend on `Fen`.
- `Fen.parse` is strict: all six fields are required, separated by single
  spaces; leading and trailing whitespace is ignored; letters are
  case-sensitive as in the FEN standard. Four-field FENs are rejected.
- `FenError` is a discriminated union with a stable `code`: syntax errors
  (wrong field count, bad rank, unknown piece letter, ...) and invariant
  violations (one code per invariant above) are distinguishable, so the UI
  can show a specific message. The invariant checker returns all violations,
  not only the first.
- `Square.at` throws on an index outside 0-7 (programmer error, see decision
  7). `Square.from` takes a typed `SquareName` (`"a1"`...`"h8"`), so an
  invalid name does not compile. `Square.parse(text)` returns `Square | null`
  for untrusted text, used by `Fen.parse`, which never throws.
- Immutability is enforced with `readonly` types and private state; no
  `Object.freeze`.

## Left to the builder

File layout inside `src/model/`, names of private helpers, the exact shape of
`Result` and of error messages.

## Resolved in subsystem 2

Making a move is `applyMove(position, move)` in the movement layer, not
`Position.apply(move)`; `Move` lives there too, so the model stays unaware of
moves. See [the movement spec](2026-12-16-moves-design.md), decision 1.
