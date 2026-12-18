# Subsystem 4: Game

Part of [the roadmap](2026-12-16-chess-roadmap-design.md). Builds on
[the rules](2026-12-17-rules-design.md). The rules judge one position; the
game remembers the whole play: which moves were made, where we are now, and
whether the game is still on.

## Goals

- Playing moves, undo and redo.
- The result of the game: endings the rules find in the position, and endings
  decided by a player (resignation, draw by agreement, claimed draw).
- Telling any number of views that something changed, without knowing them.
- One object the UI talks to.

Non-goals: the chess clock and time loss, PGN/SAN (subsystem 6); drawing,
input and the question "do you accept a draw?" (subsystem 5); saving games.

Anti-goals: the game importing the UI; a stored copy of anything that can be
computed from the position (checkmate, whose turn it is); a separate turn or
player object (`sideToMove` already says whose turn it is).

## Constraints

- Same as the earlier subsystems: `erasableSyntaxOnly`, new code next to the
  old code, immutable values below this layer.
- New code lives in `src/game/`.
- The game talks to the rules layer (`LegalPosition`) and never calls
  `applyMove` or `generateMoves`. It may use types of the lower layers
  (`Move`, `Color`, `Position`). Nothing below imports the game.

## Chess rules this layer implements

Confirmed with the user:

- **Resignation**: a player may resign at any time, also when the other side
  is to move. The opponent wins.
- **Draw by agreement**: both players agree; the game is a draw.
- **Claimed draw**: the side to move may claim a draw when the rules report
  one (`claimableDraw`: threefold repetition or fifty moves). The opponent's
  consent is not needed.

## Decisions

### 1. Undo and redo: a list of positions and a cursor

Options considered:

- **A. Command**: every move is an object with `do` and `undo`. Pays off when
  state is changed in place; here reversing a move would mean restoring
  captured pieces, castling rights, en passant and counters by hand.
- **B. A list of positions and a cursor** (a simple Memento): undo and redo
  move the cursor.
- **C. Only the list of moves**; undo replays the game from the start. Least
  memory, needless work, and the rules need the earlier positions anyway.

**Chosen: B.** Positions are immutable, so the earlier one still exists. The
positions left of the cursor are the history that `analyze` needs. Playing a
move after undo drops the undone moves.

### 2. Change notification: Observer with one signal

Options considered:

- **A. Observer**: `Game` is one mutable object; views subscribe.
- **B. Immutable `Game`**: `play` returns a new game. Someone still has to
  hold the current one and tell every view, so the Observer moves to the UI.
- **C. Mutable `Game` without notification**: whoever makes a move refreshes
  every view, so the click handler knows all views.

**Chosen: A.** A position is a value; a game is one thing that lasts and
changes, so "now" lives in exactly one place. There is a single "something
changed" signal without data; views read the current state from the game.
Separate events can be added when something needs them.

### 3. The result is computed; only players' decisions are stored

Options considered:

- **A. A `result` field** updated after every move. The same fact in two
  places; undo must remember to clear it.
- **B. Store only the decision a player made**; everything else comes from
  `analyze`: `result = decision ?? analysis.outcome`.
- **C. State pattern** (`OngoingGame` / `FinishedGame`). Two states that
  differ in one condition, and undo must switch the state back.

**Chosen: B.**

### 4. Draw by agreement: the game knows only the agreement

Options considered:

- **A. One `agreeDraw()`**; the question to the opponent is a UI dialog.
- **B. The offer lives in the game** (`offerDraw`, `acceptDraw`,
  `declineDraw`, a move declines). Extra state that only matters when the
  answer comes later, as in online play, which is out of scope.

**Chosen: A.**

### 5. Undo after a decision withdraws the decision

Options considered:

- **A. Undo withdraws the decision only**; the last move stays. The decision
  cannot be redone.
- **B. The decision is a step in the history.** Every reader of the history
  has to filter it out.
- **C. The decision is final.** One wrong click ends the game for good.

**Chosen: A.** A decision drops undone moves, just like a new move does.
While a decision stands, nothing can be played or redone, so it always
belongs to the current position and `undo` is the only place that clears it.

### 6. `Game` is composed of small parts

Options considered:

- **A. One class** doing everything.
- **B. Composition**: `History` (moves, positions, cursor) and `Signal`
  (listeners) as private parts of `Game`, which adds the rules of play.
- **C. `class Game extends EventEmitter`**. Inherits a public `emit`, so
  anyone could announce a change that did not happen.

**Chosen: B.** `Game` is a small Facade: the outside sees only `Game`.
`History` knows nothing about results or views; `Signal` knows nothing about
chess.

## The layer as it will be used

```ts
const game = new Game();          // or new Game(loadedLegalPosition)

const stop = game.subscribe(() => boardView.render(game));
stop();                           // unsubscribe

game.position;       // Position: board, sideToMove, ...
game.legalMoves;     // readonly Move[]; empty when the game is over
game.inCheck;        // boolean
game.claimableDraw;  // ClaimableDraw | null
game.result;         // GameResult
game.moves;          // readonly Move[]: played moves up to the cursor
game.canUndo;        // boolean
game.canRedo;        // boolean

game.play(move);
game.undo();
game.redo();
game.resign("white");
game.agreeDraw();
game.claimDraw();
```

```ts
type Decision =
  | { kind: "resignation"; winner: Color }
  | { kind: "draw"; reason: "agreement" | ClaimableDraw };

type GameResult = Outcome | Decision;
```

The game is over when `result.kind` is not `ongoing`.

## Calls made by the AI (for the user to check)

- **Not allowed calls throw** (programmer error, model decision 7) and
  change nothing:
  - `play`, `resign`, `agreeDraw`, `claimDraw` when the game is over, by
    position or by decision;
  - `play` with an illegal move (`IllegalMoveError` from the rules);
  - `claimDraw` when `claimableDraw` is `null`;
  - `undo` / `redo` when `canUndo` / `canRedo` is `false`.
- `canUndo` is `true` when there is a decision to withdraw or a move to take
  back. `canRedo` is `false` while a decision stands.
- Undo works after checkmate and automatic draws too: it takes back the last
  move and play goes on.
- A resignation always gives the opponent the win. FIDE makes it a draw if
  the opponent could not mate by any means; that needs the dead-position
  analysis rejected in rules decision 5.
- A claimed draw records which claim was made (`claimableDraw` at that
  moment).
- After a decision `claimableDraw` is `null` and `legalMoves` is empty;
  `inCheck` still describes the position.
- Every successful change signals exactly once, after the state is fully
  updated. A failed call does not signal. Subscribing does not call the
  listener.
- Listeners are called in subscription order. Unsubscribing twice is
  harmless. A listener added or removed during a notification takes effect
  from the next one. An error thrown by a listener is not caught; the change
  itself has already happened.
- Listeners only read. Changing the game from inside a listener is not
  supported; this is documented, not enforced.
- `moves` holds the move objects passed to `play`. Callers pass one taken
  from `legalMoves`; the rules compare kind, squares and promotion piece
  only, and the game does not add its own check.
- A new game is a new `Game` object; there is no `reset`. The UI subscribes
  its views again.
- A game started from a loaded position has no earlier history: repetitions
  count from that position. The start position may already be over; then only
  reading works.

## Left to the builder

- File layout inside `src/game/`, and whether `Signal` lives in
  `src/shared/`, since it knows nothing about chess.
- Names and shape of the error classes.
- How `History` stores its entries (for example the start position plus a
  list of move and resulting position).
- Whether `Game` caches the analysis between changes.
