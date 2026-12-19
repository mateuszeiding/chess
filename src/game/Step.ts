import type { Move } from "../movement/Move";
import type { LegalPosition } from "../rules/LegalPosition";

/** A played move and the position it led to. */
export interface Step {
	readonly move: Move;
	readonly position: LegalPosition;
}
