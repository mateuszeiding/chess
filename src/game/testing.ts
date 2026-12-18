import { position } from "../movement/testing";
import { LegalPosition } from "../rules/LegalPosition";
import { Game } from "./Game";

/** Test helper: a game starting from `fen`; throws if it is rejected. */
export function gameFrom(fen: string): Game {
	const loaded = LegalPosition.load(position(fen));
	if (!loaded.ok) {
		throw new Error(`Rejected test FEN "${fen}"`);
	}
	return new Game(loaded.value);
}
