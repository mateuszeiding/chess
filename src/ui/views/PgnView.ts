import type { Game } from "../../game/Game";
import * as Pgn from "../../notation/Pgn";
import { loadPgn } from "../text/loadPgn";
import { LoadForm } from "./LoadForm";
import type { View } from "./View";

/**
 * The PGN area: several lines of text showing the current game after every
 * change. The "Load" button calls `onLoad` with the loaded game, or keeps the
 * text and shows why it was rejected until the next render or attempt.
 */
export class PgnView implements View {
	private readonly game: Game;
	private readonly form: LoadForm;

	constructor(game: Game, onLoad: (game: Game) => void) {
		this.game = game;
		const field = document.createElement("textarea");
		field.rows = 10;
		this.form = new LoadForm("PGN", field, (text) => {
			const loaded = loadPgn(text);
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
		this.form.show(Pgn.stringify(this.game));
	}
}
