/**
 * Turns every kind of dash into "-". Word processors and web pages replace
 * the plain one in castling and results.
 */
export function withPlainDashes(text: string): string {
	return text.replace(/\p{Dash}/gu, "-");
}
