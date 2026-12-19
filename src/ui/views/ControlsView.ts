import type { TimeControl } from "../../clock/TimeControl";
import type { Game } from "../../game/Game";
import { opposite } from "../../model/Piece";
import { button } from "../button";
import type { Dialog } from "../Dialog";
import { colorName } from "../text/colorName";
import { TIME_ANSWERS } from "../timeControls";
import type { View } from "./View";

/**
 * The buttons: Undo, Redo, Draw, Resign, New game.
 * - Undo and Redo are disabled when the game does not allow them; Draw and
 *   Resign when the game is over.
 * - Draw is "Claim draw" when `claimableDraw` is set and ends the game at
 *   once; otherwise "Offer draw", and the side not to move is asked.
 * - Resign is for the side to move, after a confirmation.
 * - New game always asks for the time (`TIME_ANSWERS` and "Cancel"), with a
 *   warning when the game is ongoing and has moves, then calls `onNewGame`;
 *   `null` is a game without a clock.
 * - A question closed because the game ended changes nothing.
 */
export class ControlsView implements View {
	readonly element = document.createElement("div");
	private readonly game: Game;
	private readonly dialog: Dialog;
	private readonly onNewGame: (time: TimeControl | null) => void;

	private readonly undo = button("Undo", () => this.game.undo());
	private readonly redo = button("Redo", () => this.game.redo());
	private readonly draw = button("Offer draw", () => this.requestDraw());
	private readonly resign = button("Resign", () => this.requestResign());
	private readonly newGame = button("New game", () => this.requestNewGame());

	constructor(
		game: Game,
		dialog: Dialog,
		onNewGame: (time: TimeControl | null) => void,
	) {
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
		const choice = await this.dialog.ask(
			`Start a new game?${losesGame ? " The current one will be lost." : ""} Choose the time: minutes + seconds per move.`,
			[...TIME_ANSWERS, { label: "Cancel", value: null }],
		);
		if (choice !== null) {
			this.onNewGame(choice.time);
		}
	}
}
