export type Listener = () => void;

/** Ends a subscription. Calling it again does nothing. */
export type Unsubscribe = () => void;

/**
 * A list of listeners that are told "something changed" (Observer, game
 * spec, decision 2). Carries no data and knows nothing about chess.
 */
export class Signal {
	/** Replaced, never mutated, so `emit` can walk the list it started with. */
	private subscriptions: readonly { readonly listener: Listener }[] = [];

	/** Does not call `listener` right away. */
	subscribe(listener: Listener): Unsubscribe {
		const subscription = { listener };
		this.subscriptions = [...this.subscriptions, subscription];
		return () => {
			this.subscriptions = this.subscriptions.filter(
				(other) => other !== subscription,
			);
		};
	}

	/**
	 * Calls every listener once, in subscription order. A listener added or
	 * removed meanwhile takes effect from the next call. An error thrown by a
	 * listener is not caught.
	 */
	emit(): void {
		for (const { listener } of this.subscriptions) {
			listener();
		}
	}
}
