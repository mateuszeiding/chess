import type { Game } from "../../game/Game";
import { opposite } from "../../model/Piece";
import { button } from "../button";
import type { Dialog } from "../Dialog";
import { colorName } from "../text/colorName";
import type { View } from "./View";

/**
 * The buttons: Undo, Redo, Draw, Resign, New game.
 * - Undo and Redo are disabled when the game does not allow them; Draw and
 *   Resign when the game is over.
 * - Draw is "Claim draw" when `claimableDraw` is set and ends the game at
 *   once; otherwise "Offer draw", and the side not to move is asked.
 * - Resign is for the side to move, after a confirmation.
 * - New game asks first when the game is ongoing and has moves, then calls
 *   `onNewGame`.
 */
export class ControlsView implements View {
	readonly element = document.createElement("div");
	private readonly game: Game;
	private readonly dialog: Dialog;
	private readonly onNewGame: () => void;

	private readonly undo = button("Undo", () => this.game.undo());
	private readonly redo = button("Redo", () => this.game.redo());
	private readonly draw = button("Offer draw", () => this.requestDraw());
	private readonly resign = button("Resign", () => this.requestResign());
	private readonly newGame = button("New game", () => this.requestNewGame());

	constructor(game: Game, dialog: Dialog, onNewGame: () => void) {
		this.game = game;
		this.dialog = dialog;
		this.onNewGame = onNewGame;
		this.element.className = "buttons";
		this.element.append(
			this.undo,
			this.redo,
			this.draw,
			this.resign,
			this.newGame,
		);
	}

	render(): void {
		const isOver = this.game.result.kind !== "ongoing";
		this.undo.disabled = !this.game.canUndo;
		this.redo.disabled = !this.game.canRedo;
		this.draw.disabled = isOver;
		this.draw.textContent =
			this.game.claimableDraw === null ? "Offer draw" : "Claim draw";
		this.resign.disabled = isOver;
	}

	private async requestDraw(): Promise<void> {
		if (this.game.claimableDraw !== null) {
			this.game.claimDraw();
			return;
		}
		const opponent = colorName(opposite(this.game.position.sideToMove));
		const accepted = await this.dialog.ask(
			`${opponent}, do you accept a draw?`,
			[
				{ label: "Accept", value: true },
				{ label: "Decline", value: false },
			],
		);
		if (accepted) {
			this.game.agreeDraw();
		}
	}

	private async requestResign(): Promise<void> {
		const { sideToMove } = this.game.position;
		const confirmed = await this.dialog.ask(
			`${colorName(sideToMove)}, do you want to resign?`,
			[
				{ label: "Resign", value: true },
				{ label: "Cancel", value: false },
			],
		);
		if (confirmed) {
			this.game.resign(sideToMove);
		}
	}

	private async requestNewGame(): Promise<void> {
		const losesGame =
			this.game.result.kind === "ongoing" && this.game.moves.length > 0;
		if (
			!losesGame ||
			(await this.dialog.ask(
				"Start a new game? The current one will be lost.",
				[
					{ label: "New game", value: true },
					{ label: "Cancel", value: false },
				],
			))
		) {
			this.onNewGame();
		}
	}
}
