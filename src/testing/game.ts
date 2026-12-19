import { Game } from "../game/Game";
import { legalPosition } from "./legalPosition";

/** Test helper: a game starting from `fen`; throws if it is rejected. */
export function gameFrom(fen: string): Game {
	return new Game(legalPosition(fen));
}
