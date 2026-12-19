# Chess clock

Subsystem 6b of the [roadmap](2026-12-16-chess-roadmap-design.md).

## Intent

Two people at one screen can play with a chess clock: each side has its own
time, only the side to move spends it, and running out of time ends the game.

Goals: a clock that measures correctly even when the browser is slow; a game
that does not know the clock exists; tests that never wait.

Non-goals: typing in your own time; a different time for each side; delay
instead of increment, several time periods; a pause button; keeping the clock when a
game is loaded; the time control or the time of each move in PGN; sound.

Anti-goals: `Game` depending on the passing of time; a clock that starts
something running in the background; time counted by adding up ticks.

## Chess rules

- Each side starts with the same time. After each move the player gets the
  **increment**: "5+3" is 5 minutes and 3 seconds per move.
- A player whose time runs out loses, unless the opponent cannot win any
  more; then the game is a draw.

## Decisions

### 1. A separate `Clock` beside `Game`

Options considered:

- **A. A part of `Game`**, like `History`. Exact to the millisecond, but
  `play`, `undo`, `redo` and every ending depend on time, and a game without
  a clock is an exception everywhere.
- **B. A separate object that observes the game** and tells it when the time
  ran out.
- **C. A `TimedGame` around `Game`** (Decorator). Exact, but has to repeat
  the whole interface of `Game`.

**Chosen: B.** The clock knows the game, the game does not know the clock; a
game without a clock simply has none. Cost: a move made a fraction of a
second too late, before the clock noticed, still counts.

### 2. The time comes from outside

Options considered:

- **A. The clock reads the browser's time and sets its own timer.** A hidden
  dependency, and somebody has to stop the timer of an old game.
- **B. The clock is given `now()`, and somebody calls `tick()`** (Dependency
  Injection).
- **C. Each tick takes 100 ms off.** Wrong by design: browsers slow timers
  down, so the clock would run late.

**Chosen: B.** `tick()` subtracts nothing: the clock remembers when the turn
began and computes "now minus then". A late tick only notices the end later.

### 3. Undo takes the time back too

Options considered: **A. the time goes back with the move**, **B. the time
stays spent**, **C. no undo with a clock**.

**Chosen: A.** After every undo and redo, both sides have the time they had
when the turn now on the board began, and the clock runs. With B, withdrawing
a loss on time would lose again at once.

Withdrawing a decision (resignation, draw, loss on time) keeps the last move
and gives the turn its time back too, but then the clock **waits** until the
next move, undo or redo. Most losses on time happen in a turn that began with
almost nothing; a clock running at once would end the game again before the
players could take a move back. Cost: that one turn is free. Rejected: undo
of a loss on time also takes the last move back (one button, two meanings),
and leaving it as a known limitation.

### 4. Out of time is a draw against a lone king

Options considered:

- **A. Always a loss.**
- **B. A draw when the opponent has only the king.**
- **C. The full FIDE rule**: a draw when no sequence of legal moves could
  give mate. In general a search through possible games.

**Chosen: B.** A deliberate simplification: a few rare cases that FIDE calls a
draw are a loss here (for example king and knight against king and queen).

### 5. Ready-made times in the "New game" question

Options considered: **A. buttons with ready-made times**, **B. two number
fields**, **C. one fixed time**.

**Chosen: A.** No clock, 3+2, 5+0, 10+0, 15+10. The clock itself takes any
time; the list is a few constants in the UI.

## The layers as they will be used

New module `src/clock/`, beside notation: `UI -> Clock -> Game`. Clock and
notation do not know each other.

```ts
const clock = new Clock(game, { initialSeconds: 300, incrementSeconds: 3 }, now);
clock.remaining("white"); // milliseconds left right now, never below 0
clock.running;            // Color | null: whose time is running
clock.tick();             // ends the game if the time is out
clock.subscribe(listener);
```

New in `Game`:

```ts
game.loseOnTime(); // the side to move is out of time
```

It takes no colour, because only the side to move can run out. It ends the
game with one of two new decisions, drops the undone moves and throws
`game-over` after the end, like the other endings:

- `{ kind: "timeout", winner }`;
- `{ kind: "draw", reason: "timeout-against-lone-king" }`.

New in `LegalPosition`: a method telling whether a side can still win, that
is, has anything besides its king; the check itself is a function in
`laws/material.ts`.

## How the clock behaves

- It runs from the moment it is created, for the side to move, also before
  the first move.
- A move: the player's time goes down by what the turn took, not below 0, and
  then up by the increment. The other side's time starts to run. A player
  whose late move still counted (decision 1) therefore goes on with just the
  increment; without one, they lose as soon as their next turn begins.
- The end of the game, for any reason: both times stand still, as they are at
  that moment.
- Undo and redo: decision 3. The times of undone moves are kept until a new
  move replaces them, as in `History`.
- `tick()` after the end, or while there is time left, does not touch the
  game.
- `running` is `null` after the end and while the clock waits.
- Listeners are called after every change of the game and on every `tick()`
  while the clock runs, after the state is updated.
- A time control with a non-finite number, no initial time or a negative
  increment is a programmer error and throws.

## On the screen

- **New game** always opens one question with the buttons "No clock", "3+2",
  "5+0", "10+0", "15+10" and "Cancel". It explains the numbers (minutes +
  seconds per move) and, as before, warns when a game with moves would be
  lost. It replaces the old confirmation.
- A game opened with the page, or loaded from FEN or PGN, has no clock, and
  then nothing about a clock is shown.
- With a clock, the top of the panel shows both times with the colours'
  names; the running one stands out, not only by colour. `4:20` from 20
  seconds up, `0:09.3` below. Rounded up, so `0:00.0` means out of time.
- Time keeps running while a question is open. If it runs out then, the
  question closes as if cancelled, and the result is shown. This is new: until
  now nothing could change the game behind an open question. By then
  `MoveInput` has already dropped a waiting promotion, so cancelling it again
  (`cancelPromotion` would throw) has to be avoided.
- Status: "White lost on time – Black wins", "Draw – White ran out of time,
  Black has only a king".
- `tick()` is called about ten times a second; nothing keeps running for a
  game that has been replaced.

## PGN

- Both new decisions write the standard header `[Termination "time forfeit"]`
  after `Result`. Other games do not write `Termination`.
- Reading: with that header (upper or lower case), a result that fits the
  loss on time of the side to move (decision 4 included) becomes that
  decision. In every other case the result is read as before.

## Calls made by the AI (for the user to check)

- Withdrawing a resignation gives back the whole time of that turn, not the
  time at the moment of resigning: one rule for every undo.
- There is no pause button.
- The clock runs while the players answer a question, also "do you accept a
  draw?".
- Both the header in PGN and its value come from the PGN standard, so other
  programs understand them. The time control itself is not written.

## Left to the builder

- How the clock tells a new move from redo (a `LegalPosition` is a new object
  for every played move, and redo brings the old one back).
- File layout inside `src/clock/`, the look of the clock, how the question is
  closed from outside, and where the timer lives in the Composition Root.
- Exact wording of the question.
