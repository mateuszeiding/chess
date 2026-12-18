import type { Game } from "../../game/Game";
import { type MoveRow, moveRows } from "../text/moveRows";
import type { View } from "./View";

/**
 * The played moves in numbered pairs (`moveRows`).
 */
export class MoveListView implements View {
	readonly element = document.createElement("div");
	private readonly game: Game;

	constructor(game: Game) {
		this.game = game;
		this.element.className = "move-list";
	}

	render(): void {
		const table = document.createElement("table");
		for (const row of moveRows(this.game.moves, this.game.position)) {
			fillRow(table.insertRow(), row);
		}
		this.element.replaceChildren(table);
		this.element.scrollTop = this.element.scrollHeight;
	}
}

function fillRow(line: HTMLTableRowElement, row: MoveRow): void {
	line.insertCell().textContent = `${row.number}.`;
	line.insertCell().textContent = row.white ?? "...";
	line.insertCell().textContent = row.black ?? "";
}
