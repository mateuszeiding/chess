import type { Game } from "../../game/Game";
import { Square } from "../../model/Square";
import { button } from "../button";
import type { MoveInput } from "../input/MoveInput";
import { pieceSymbol } from "./pieceSymbol";
import type { View } from "./View";

/**
 * The board: 64 squares with White at the bottom, pieces, file and rank
 * labels, and highlights: selected square, targets, last move, king in check.
 * Reports clicks to `input` and decides nothing itself. Everything it shows
 * changes only together with a signal from `input`.
 */
export class BoardView implements View {
	readonly element = document.createElement("div");
	private readonly game: Game;
	private readonly input: MoveInput;
	/** Created once, so keyboard focus survives a render. */
	private readonly buttons: ReadonlyMap<Square, HTMLButtonElement>;

	constructor(game: Game, input: MoveInput) {
		this.game = game;
		this.input = input;
		this.buttons = new Map(
			Square.all.map((square) => [
				square,
				button("", () => this.input.click(square)),
			]),
		);
		this.element.className = "board";
		this.element.role = "group";
		this.element.ariaLabel = "Chess board";
		this.element.tabIndex = -1;
		this.element.append(...this.layout());
	}

	render(): void {
		const { state, targets } = this.input;
		const { board, sideToMove } = this.game.position;
		const lastMove = this.game.moves.at(-1);

		for (const [square, element] of this.buttons) {
			const piece = board.get(square);
			const isCheckedKing =
				this.game.inCheck &&
				piece?.type === "king" &&
				piece.color === sideToMove;
			const isSelected = state.kind !== "idle" && state.from === square;
			const isTarget = targets.includes(square);
			const classes = {
				square: true,
				dark: (square.file + square.rank) % 2 === 0,
				selected: isSelected,
				target: isTarget,
				"last-move": lastMove?.from === square || lastMove?.to === square,
				check: isCheckedKing,
				"white-piece": piece?.color === "white",
				"black-piece": piece?.color === "black",
			};
			element.className = Object.entries(classes)
				.filter(([, isOn]) => isOn)
				.map(([name]) => name)
				.join(" ");
			element.textContent = piece === null ? "" : pieceSymbol(piece.type);
			element.ariaLabel = [
				square.name,
				piece === null ? "empty" : `${piece.color} ${piece.type}`,
				...(isSelected ? ["selected"] : []),
				...(isTarget ? ["possible move"] : []),
			].join(", ");
		}
	}

	/** Moves the keyboard here; the next Tab goes to the first square. */
	focus(): void {
		this.element.focus();
	}

	/** Ranks from 8 down to 1, each after its digit, then the file letters. */
	private layout(): HTMLElement[] {
		const ranks = [7, 6, 5, 4, 3, 2, 1, 0].flatMap((rank) => {
			const squares = Square.all.filter((square) => square.rank === rank);
			return [
				edgeLabel(String(rank + 1)),
				...squares.map(
					(square) => this.buttons.get(square) as HTMLButtonElement,
				),
			];
		});
		return [...ranks, edgeLabel(""), ...[..."abcdefgh"].map(edgeLabel)];
	}
}

function edgeLabel(text: string): HTMLElement {
	const label = document.createElement("span");
	label.className = "edge-label";
	label.textContent = text;
	label.ariaHidden = "true";
	return label;
}
