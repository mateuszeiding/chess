import type { Game } from "../../game/Game";
import * as Fen from "../../model/Fen";
import type { LegalPosition } from "../../rules/LegalPosition";
import { loadFen } from "../text/loadFen";
import type { View } from "./View";

/**
 * The FEN field. Shows the current position after every change of the game.
 * Loading (button or Enter) calls `onLoad` with the position, or keeps the
 * text and shows why it was rejected until the next render or attempt.
 */
export class FenView implements View {
	readonly element = document.createElement("form");
	private readonly game: Game;
	private readonly onLoad: (start: LegalPosition) => void;
	private readonly field = document.createElement("input");
	private readonly errors = document.createElement("ul");

	constructor(game: Game, onLoad: (start: LegalPosition) => void) {
		this.game = game;
		this.onLoad = onLoad;

		this.field.type = "text";
		this.field.spellcheck = false;
		this.field.autocomplete = "off";
		const label = document.createElement("label");
		label.append("FEN", this.field);
		const submit = document.createElement("button");
		submit.textContent = "Load";
		this.errors.setAttribute("role", "alert");

		this.element.className = "fen";
		this.element.append(label, submit, this.errors);
		this.element.addEventListener("submit", (event) => {
			event.preventDefault();
			this.load();
		});
	}

	render(): void {
		this.field.value = Fen.stringify(this.game.position);
		this.showErrors([]);
	}

	private load(): void {
		const loaded = loadFen(this.field.value);
		if (loaded.ok) {
			this.onLoad(loaded.value);
		} else {
			this.showErrors(loaded.error);
		}
	}

	private showErrors(messages: readonly string[]): void {
		this.errors.replaceChildren(
			...messages.map((message) => {
				const item = document.createElement("li");
				item.textContent = message;
				return item;
			}),
		);
	}
}
