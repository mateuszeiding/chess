import { Clock } from "../clock/Clock";
import type { TimeControl } from "../clock/TimeControl";
import { Game } from "../game/Game";
import type { PromotionType } from "../movement/Move";
import { type Answer, Dialog } from "./Dialog";
import { MoveInput } from "./input/MoveInput";
import { BoardView } from "./views/BoardView";
import { ClockView } from "./views/ClockView";
import { ControlsView } from "./views/ControlsView";
import { FenView } from "./views/FenView";
import { MoveListView } from "./views/MoveListView";
import { PgnView } from "./views/PgnView";
import { StatusView } from "./views/StatusView";

const PROMOTION_ANSWERS: readonly Answer<PromotionType>[] = [
	{ label: "Queen", value: "queen" },
	{ label: "Rook", value: "rook" },
	{ label: "Bishop", value: "bishop" },
	{ label: "Knight", value: "knight" },
];

const TICK_MS = 100;

/** Replaces the current game; `null` is a game without a clock. */
type StartGame = (game: Game, time: TimeControl | null) => void;

/**
 * The Composition Root (UI spec, decision 3): the only place that knows all
 * parts. Creates them, places them in `root` and subscribes each view's
 * `render` to what it shows:
 * - `BoardView` to `MoveInput`, which also signals when the game changes;
 * - `ClockView` to `Clock`, only in a game with a clock;
 * - all other views to `Game`.
 *
 * A new game builds everything in `root` again; the old parts go away with
 * the old `Game`. The keyboard focus moves to the new board, because the
 * button that had it is gone. Also asks for the piece when `MoveInput` waits for a
 * promotion.
 *
 * Calls `tick` of the current clock about ten times a second with one timer
 * for the whole app, so nothing keeps running for a replaced game. Closes an
 * open question when the game ends. A loaded game has no clock.
 */
export function startApp(root: HTMLElement): void {
	let clock: Clock | null = null;
	const show = (game: Game): BoardView => showGame(root, game, clock, start);
	const start: StartGame = (game, time) => {
		clock = time && new Clock(game, time, () => performance.now());
		show(game).focus();
	};
	show(new Game());
	setInterval(() => clock?.tick(), TICK_MS);
}

function showGame(
	root: HTMLElement,
	game: Game,
	clock: Clock | null,
	start: StartGame,
): BoardView {
	const input = new MoveInput(game);
	const dialog = new Dialog();
	const board = new BoardView(game, input);
	const status = new StatusView(game);
	const moveList = new MoveListView(game);
	const controls = new ControlsView(game, dialog, (time) =>
		start(new Game(), time),
	);
	const fen = new FenView(game, (position) => start(new Game(position), null));
	const pgn = new PgnView(game, (loaded) => start(loaded, null));

	input.subscribe(() => board.render());
	input.subscribe(() => askForPromotion(input, dialog));
	const gameViews = [status, moveList, controls, fen, pgn];
	for (const view of gameViews) {
		game.subscribe(() => view.render());
	}

	game.subscribe(() => {
		if (game.result.kind !== "ongoing") {
			dialog.dismiss();
		}
	});

	const panel = document.createElement("div");
	panel.className = "panel";
	panel.append(status.element, moveList.element, controls.element);
	root.className = "app";
	root.replaceChildren(
		board.element,
		panel,
		fen.element,
		pgn.element,
		dialog.element,
	);
	for (const view of [board, ...gameViews]) {
		view.render();
	}
	if (clock !== null) {
		const clockView = new ClockView(clock);
		panel.prepend(clockView.element);
		clock.subscribe(() => clockView.render());
		clockView.render();
	}
	return board;
}

async function askForPromotion(
	input: MoveInput,
	dialog: Dialog,
): Promise<void> {
	if (input.state.kind !== "promoting") {
		return;
	}
	const piece = await dialog.ask("Promote to", PROMOTION_ANSWERS);
	if (piece !== null) {
		input.promote(piece);
	} else if (input.state.kind === "promoting") {
		input.cancelPromotion();
	}
}
