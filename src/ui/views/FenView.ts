import type { Game } from "../../game/Game";
import * as Fen from "../../model/Fen";
import type { LegalPosition } from "../../rules/LegalPosition";
import { loadFen } from "../text/loadFen";
import { LoadForm } from "./LoadForm";
import type { View } from "./View";

/**
 * The FEN field. Shows the current position after every change of the game.
 * Loading (button or Enter) calls `onLoad` with the position, or keeps the
 * text and shows why it was rejected until the next render or attempt.
 */
export class FenView implements View {
	private readonly game: Game;
	private readonly form: LoadForm;

	constructor(game: Game, onLoad: (start: LegalPosition) => void) {
		this.game = game;
		const field = document.createElement("input");
		field.type = "text";
		this.form = new LoadForm("FEN", field, (text) => {
			const loaded = loadFen(text);
			if (!loaded.ok) {
				return loaded.error;
			}
			onLoad(loaded.value);
			return [];
		});
	}

	get element(): HTMLElement {
		return this.form.element;
	}

	render(): void {
		this.form.show(Fen.stringify(this.game.position));
	}
}
