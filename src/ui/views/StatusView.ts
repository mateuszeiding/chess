import type { Game } from "../../game/Game";
import { statusText } from "../text/statusText";
import type { View } from "./View";

/**
 * Whose turn it is and check, or how the game ended (`statusText`).
 */
export class StatusView implements View {
	readonly element = document.createElement("p");
	private readonly game: Game;

	constructor(game: Game) {
		this.game = game;
		this.element.className = "status";
		this.element.setAttribute("role", "status");
	}

	render(): void {
		const { result, position, inCheck } = this.game;
		this.element.textContent = statusText(result, position.sideToMove, inCheck);
	}
}
