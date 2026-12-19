import { err, ok, type Result } from "../../shared/Result";
import { withPlainDashes } from "../plainDashes";

export const RESULT_MARKERS = ["1-0", "0-1", "1/2-1/2", "*"] as const;
export type ResultMarker = (typeof RESULT_MARKERS)[number];

/** The parts of a PGN text that matter here, still without any chess meaning. */
export interface PgnText {
	/** Header name to value, with `\"` and `\\` already unescaped. */
	readonly headers: ReadonlyMap<string, string>;
	/** The moves of the main line as written, for example "Nf3" or "O-O+!". */
	readonly moves: readonly string[];
	/** The marker that ended the moves, or `null` if the text just ended. */
	readonly result: ResultMarker | null;
}

/**
 * Why a text cannot be cut into parts.
 * - `empty`: nothing but white space.
 * - `invalid-header`: a line starting with "[" that is not a header.
 * - `unclosed-comment`, `unclosed-variation`: the text ends inside one.
 */
export type PgnTextError =
	| { readonly code: "empty" }
	| { readonly code: "invalid-header"; readonly line: string }
	| { readonly code: "unclosed-comment" }
	| { readonly code: "unclosed-variation" };

/**
 * Cuts a PGN text into headers, moves and the result marker. Drops move
 * numbers, comments, variations and annotations. Stops at the first result
 * marker; whatever follows is ignored. Never throws.
 *
 * Knows the shape of PGN but no chess: "hello" is a move here.
 */
export function readPgnText(text: string): Result<PgnText, PgnTextError> {
	const pgn = text.replace(/^\uFEFF/, "");
	if (pgn.replace(/^%.*$/gm, "").trim() === "") {
		return err({ code: "empty" });
	}

	const headers = readHeaders(pgn);
	if (!headers.ok) {
		return headers;
	}
	const mainLine = readMainLine(pgn.slice(headers.value.end));
	return mainLine.ok
		? ok({ headers: headers.value.headers, ...mainLine.value })
		: mainLine;
}

/** What may stand around headers: white space, comments and "%" lines. */
const GAP = /(?:\s|^%.*|;.*|\{[^}]*\})*/my;

/** `[Name "value"]`, where the value may contain `\"` and `\\`. */
const HEADER = /\[\s*(\w+)\s+"((?:[^"\\\n]|\\.)*)"\s*\]/y;

/** Reads the headers and tells where the moves begin (`end`). */
function readHeaders(
	text: string,
): Result<
	{ readonly headers: ReadonlyMap<string, string>; readonly end: number },
	PgnTextError
> {
	const headers = new Map<string, string>();
	let end = skipGap(text, 0);
	while (text[end] === "[") {
		HEADER.lastIndex = end;
		const match = HEADER.exec(text);
		if (match === null) {
			const [line] = text.slice(end).split("\n", 1);
			return err({ code: "invalid-header", line: line.trim() });
		}
		headers.set(match[1], match[2].replace(/\\(.)/g, "$1"));
		end = skipGap(text, HEADER.lastIndex);
	}
	return ok({ headers, end });
}

function skipGap(text: string, from: number): number {
	GAP.lastIndex = from;
	GAP.exec(text);
	return GAP.lastIndex;
}

/**
 * The next piece of the moves: a comment in braces (closed or not), a comment
 * to the end of the line, a "%" line, a parenthesis, "*" or a word. A "%"
 * inside a comment belongs to the comment.
 */
const TOKEN = /\{[^}]*\}?|(?<skipped>;.*|^%.*)|[()*}]|[^\s{};()*]+/gm;

function readMainLine(
	text: string,
): Result<Pick<PgnText, "moves" | "result">, PgnTextError> {
	const moves: string[] = [];
	let variationDepth = 0;

	for (const { 0: token, groups } of text.matchAll(TOKEN)) {
		if (token.startsWith("{")) {
			if (!token.endsWith("}")) {
				return err({ code: "unclosed-comment" });
			}
		} else if (groups?.skipped !== undefined) {
			// A comment or a "%" line: nothing to keep.
		} else if (token === "(") {
			variationDepth++;
		} else if (variationDepth > 0) {
			variationDepth -= token === ")" ? 1 : 0;
		} else {
			const { move, result } = splitResult(withoutNumber(token));
			const played = withoutAnnotation(move);
			if (played !== "") {
				moves.push(played);
			}
			if (result !== null) {
				return ok({ moves, result });
			}
		}
	}
	return variationDepth > 0
		? err({ code: "unclosed-variation" })
		: ok({ moves, result: null });
}

/**
 * The marker `text` stands for, or `null`. Word processors and web pages
 * replace characters, so any dash and the single character for a half count.
 */
export function resultMarker(text: string): ResultMarker | null {
	const plain = withPlainDashes(text).replaceAll("½", "1/2");
	return RESULT_MARKERS.find((marker) => marker === plain) ?? null;
}

/** A move with a result right after it, such as "Qh4#0-1". */
const MOVE_AND_RESULT =
	/^([a-z].*?|0\p{Dash}0(?:\p{Dash}0)?[+#]?)((?:1|0|1\/2|½)\p{Dash}(?:1|0|1\/2|½))$/iu;

/** Cuts a word into a move, "" if there is none, and a result marker. */
function splitResult(word: string): {
	readonly move: string;
	readonly result: ResultMarker | null;
} {
	const alone = resultMarker(word);
	if (alone !== null) {
		return { move: "", result: alone };
	}
	const [, move, end] = MOVE_AND_RESULT.exec(word) ?? [];
	const result = end === undefined ? null : resultMarker(end);
	return result === null ? { move: word, result } : { move, result };
}

/**
 * Drops the number from a word such as "1.e4" or "12...". "0-0" starts with a
 * digit but is a move, so a number counts only before dots or alone.
 */
function withoutNumber(word: string): string {
	return word.replace(/^\d*[.…]+|^\d+$/, "");
}

/** Drops "$14" after a move or alone, and "?!" when it stands alone. */
function withoutAnnotation(word: string): string {
	return word.replace(/(\$\d+)+$/, "").replace(/^[!?]+$/, "");
}
