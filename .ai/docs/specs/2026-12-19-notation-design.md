# Subsystem 6a: Notation

Part of [the roadmap](2026-12-16-chess-roadmap-design.md). Builds on
[the game](2026-12-18-game-design.md) and [the UI](2026-12-18-ui-design.md).
Writes moves the way chess players do (SAN) and turns a whole game into text
and back (PGN).

## Goals

- The move list shows SAN: `Nf3`, `exd5`, `O-O`, `e8=Q+`, `Qh4#`.
- The current game as PGN text, ready to copy.
- Starting from a PGN text: the moves are played, the cursor is at the end,
  undo works move by move.
- A wrong PGN says which move is wrong and leaves the current game untouched.

Non-goals: keeping comments, variations, annotations or headers of a loaded
file (they are skipped and lost); files on disk; several games in one text;
notation in other languages; the clock and the `Termination` header
(subsystem 6b).

Anti-goals: the game or the rules knowing about notation; notation stored with
the moves; a second, separate description of SAN used only for reading.

## Constraints

- Same as the earlier subsystems: `erasableSyntaxOnly`, no new packages.
- New code lives in `src/notation/`, between the UI and the game:
  `UI -> Notation -> Game -> Rules -> Movement -> Model`. Nothing below
  imports it. FEN stays in the model.

## SAN rules

- A piece move: the piece letter (`K Q R B N`), then `x` if it captures, then
  the target square. A pawn has no letter; a capturing pawn starts with its
  file: `exd5`. En passant is written like any pawn capture.
- When another piece of the same type and colour could **legally** move to
  the same square, the origin is added after the letter: the file if that is
  enough (`Nbd2`), otherwise the rank (`R1e2`), otherwise both (`Qh4e1`).
- Castling: `O-O` (kingside), `O-O-O` (queenside), with the letter O.
- Promotion: `=` and the piece letter: `e8=Q`, `exd8=N`.
- `+` at the end for check, `#` for checkmate.

## Decisions

### 1. Notation is a separate module

Options considered:

- **A. The game stores the text** with every move. A second copy of something
  that can be computed, and the game has to know SAN.
- **B. A module** that takes the position before the move and the move, and
  returns text; a Mapper, as `Fen` is for `Position`.
- **C. A method on `Move`.** A move knows neither the position before it nor
  whether it gives mate.

**Chosen: B.** Cost: `Game` has to show its positions, not only its moves.

### 2. PGN is saved and loaded, main line only

Options considered:

- **A. Saving only.**
- **B. Saving and loading the main line**; comments and variations are
  skipped.
- **C. Full PGN.** The history would become a tree.

**Chosen: B.** A SAN text is read by comparing it with the spellings of the
legal moves, so writing and reading share one description.

### 3. A result the board does not show becomes a player's decision

Options considered:

- **A. Ignore it**; the result is lost.
- **B. Turn it into a decision**: `1-0` is Black resigning, `0-1` White
  resigning, `1/2-1/2` a draw by agreement.
- **C. A new kind of ending** "result from a file".

**Chosen: B.** The result is always right, the reason may not be (the player
could have lost on time). If the game has already ended on the board, the
board counts and the result in the text is ignored.

### 4. A text area on the screen, like the FEN field

Options considered: **A. a text area** with "Load", **B. "Save" and "Open"
file buttons**, **C. one field for FEN and PGN**.

**Chosen: A.**

## The layer as it will be used

```ts
San.stringify(before, move);        // "Nbd2#"; before: LegalPosition
San.stringify(before, move, after); // same, when the next position is known
San.parse(before, "Nbd2");          // Result<Move, SanError>

Pgn.stringify(game);                // string
Pgn.parse(text);                    // Result<Game, PgnError>
```

New in `Game`, both read-only and following the cursor:

```ts
game.start;  // LegalPosition the game started from
game.steps;  // readonly { move, position }[]: played moves and the
             // positions they led to, without undone ones
```

## Writing PGN

```
[Event "?"]
[Site "?"]
[Date "????.??.??"]
[Round "?"]
[White "?"]
[Black "?"]
[Result "1-0"]

1. e4 e5 2. Nf3 Nc6 3. Bb5 1-0
```

- The seven standard headers, in this order. All but `Result` are unknown,
  because the game does not ask for them.
- A game that did not start from the initial position also has
  `[SetUp "1"]` and `[FEN "..."]`.
- `Result` and the end of the moves show the same: `1-0`, `0-1`, `1/2-1/2`,
  or `*` while the game is ongoing.
- Moves are numbered from the start position. When Black moves first:
  `12... e5 13. Ke2`.
- Lines of moves are at most 80 characters, broken at spaces.

## Reading PGN

- Headers come first; only `FEN` and `Result` are used, the others are
  skipped. A text without headers is fine.
- Skipped among the moves: comments `{...}` and `; ...` to the end of the
  line, lines starting with `%`, variations `(...)` also nested, annotations
  (`$1`, `!`, `?`, `!?`, ...), move numbers with any number of dots, also
  glued to the move (`1.e4`). Move numbers are not checked.
- Accepted spellings besides the exact SAN: missing or superfluous `+` / `#`;
  zeros in castling (`0-0`); promotion without `=` (`e8Q`); more origin than
  needed (`Ngf3`, `Ng1f3`), which other programs write, for example, when the
  second knight is pinned.
- Characters that word processors and web pages put in: any dash in castling
  and results (`1–0`), `½` for `1/2`, `…` after a move number. A result may
  stand right after a move (`Qh4#0-1`).
- A spelling that fits several legal moves is an error, not a guess.
- Anything else that is not listed here (`--`, `e.p.`, `nf3`, `Pe4`) is
  reported as `illegal-move` with its text, not skipped.
- Reading stops at the first result marker; whatever follows (a second game)
  is ignored. Without a marker the `Result` header is used; without both the
  game is ongoing. When marker and header disagree, the marker counts, also
  when it is `*`.
- Windows line ends and a byte order mark at the start are accepted.

Errors (`PgnError`), each with its own English message on the screen:

| Code | When | Carries |
|---|---|---|
| `empty` | nothing but white space | |
| `invalid-header` | a header line that cannot be read | the line |
| `unclosed-comment`, `unclosed-variation` | the text ends inside one | |
| `invalid-fen` | the `FEN` header is rejected | the FEN or load error |
| `illegal-move` | no legal move has this spelling | number, colour, text |
| `ambiguous-move` | several legal moves have it | number, colour, text |
| `move-after-end` | a move after the game ended on the board | number, colour, text |

The move number in an error is the real one, counted from the start position
(its `fullmoveNumber` and side to move), not the one written in the text.
`invalid-fen` carries the `FenError` or `LoadError`, so the UI shows the same
messages as for the FEN field. All message texts live in the UI.

## On the screen

- The move list shows SAN in the same numbered pairs as before. `moveRows`
  takes the start position and the steps instead of counting back from the
  current position.
- Below the FEN field: a multi-line text area with the PGN of the current
  game, updated on every change of the game, and its own "Load" button. Enter
  makes a new line. Everything else works as for the FEN field: loading does
  not ask, a rejected text stays with the reason next to it until the next
  change of the game or the next attempt, and selecting a piece does not touch
  typed text.

## Calls made by the AI (for the user to check)

- Piece letters are English, also on the screen.
- `Pgn.parse` returns a ready `Game`: checking the moves means playing them
  anyway, and it mirrors `Pgn.stringify(game)`.
- `stringify` followed by `parse` gives the same start, moves and winner. The
  reason of a claimed draw is not kept: it comes back as a draw by agreement.
- A file whose moves go on after the rules of this game ended it is rejected
  with `move-after-end`: fifth repetition, 75 moves, or insufficient material.
  This happens in some old or casual games; accepting them would need a way
  around the rules.
- `game.moves` stays next to `game.steps`: many callers need only the moves.

## Left to the builder

- File layout inside `src/notation/` (helpers that serve only PGN are grouped
  with it) and how the text is cut into tokens.
- What the FEN field and the PGN area share, by composition, without a base
  class.
- Exact wording of the messages.
