import { Game } from "../game/Game";
import type { PromotionType } from "../movement/Move";
import { type Answer, Dialog } from "./Dialog";
import { MoveInput } from "./input/MoveInput";
import { BoardView } from "./views/BoardView";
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

/**
 * The Composition Root (UI spec, decision 3): the only place that knows all
 * parts. Creates them, places them in `root` and subscribes each view's
 * `render` to what it shows:
 * - `BoardView` to `MoveInput`, which also signals when the game changes;
 * - all other views to `Game`.
 *
 * A new game builds everything in `root` again; the old parts go away with
 * the old `Game`. Also asks for the piece when `MoveInput` waits for a
 * promotion.
 */
export function startApp(root: HTMLElement): void {
	startGame(root, new Game());
}

function startGame(root: HTMLElement, game: Game): void {
	const replaceWith = (next: Game) => startGame(root, next);

	const input = new MoveInput(game);
	const dialog = new Dialog();
	const board = new BoardView(game, input);
	const status = new StatusView(game);
	const moveList = new MoveListView(game);
	const controls = new ControlsView(game, dialog, () =>
		replaceWith(new Game()),
	);
	const fen = new FenView(game, (start) => replaceWith(new Game(start)));
	const pgn = new PgnView(game, replaceWith);

	input.subscribe(() => board.render());
	input.subscribe(() => askForPromotion(input, dialog));
	const gameViews = [status, moveList, controls, fen, pgn];
	for (const view of gameViews) {
		game.subscribe(() => view.render());
	}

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
}

async function askForPromotion(
	input: MoveInput,
	dialog: Dialog,
): Promise<void> {
	if (input.state.kind !== "promoting") {
		return;
	}
	const piece = await dialog.ask("Promote to", PROMOTION_ANSWERS);
	if (piece === null) {
		input.cancelPromotion();
	} else {
		input.promote(piece);
	}
}
