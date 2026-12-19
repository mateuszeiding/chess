import { LegalPosition } from "../rules/LegalPosition";
import { position } from "./position";

/** Test helper: the legal position described by `fen`; throws if it is rejected. */
export function legalPosition(fen: string): LegalPosition {
	const loaded = LegalPosition.load(position(fen));
	if (!loaded.ok) {
		throw new Error(`Rejected test FEN "${fen}"`);
	}
	return loaded.value;
}
