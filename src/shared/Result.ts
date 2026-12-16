/**
 * The outcome of an operation that can fail for an expected reason, such as
 * text typed by the user. Programmer errors throw instead (see the model spec,
 * decision 7).
 */
export type Result<T, E> =
	| { readonly ok: true; readonly value: T }
	| { readonly ok: false; readonly error: E };

export function ok<T>(value: T): Result<T, never> {
	return { ok: true, value };
}

export function err<E>(error: E): Result<never, E> {
	return { ok: false, error };
}
