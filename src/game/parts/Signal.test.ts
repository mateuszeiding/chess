import { beforeEach, describe, expect, it } from "vitest";
import { Signal, type Unsubscribe } from "./Signal";

describe("Signal", () => {
	let signal: Signal;
	let calls: string[];
	const record = (name: string) => () => {
		calls.push(name);
	};

	beforeEach(() => {
		signal = new Signal();
		calls = [];
	});

	it("calls listeners once each, in subscription order", () => {
		signal.subscribe(record("a"));
		signal.subscribe(record("b"));
		expect(calls).toEqual([]);

		signal.emit();
		expect(calls).toEqual(["a", "b"]);
	});

	it("stops calling after unsubscribe, which may be repeated", () => {
		const stop = signal.subscribe(record("a"));
		signal.subscribe(record("b"));
		stop();
		stop();

		signal.emit();
		expect(calls).toEqual(["b"]);
	});

	it("treats the same function subscribed twice as two subscriptions", () => {
		const a = record("a");
		const stop = signal.subscribe(a);
		signal.subscribe(a);
		stop();
		stop();

		signal.emit();
		expect(calls).toEqual(["a"]);
	});

	it("still calls the others when a listener unsubscribes itself", () => {
		const stop: Unsubscribe = signal.subscribe(() => {
			calls.push("a");
			stop();
		});
		signal.subscribe(record("b"));

		signal.emit();
		signal.emit();
		expect(calls).toEqual(["a", "b", "b"]);
	});

	it("does not call a listener added during emit until the next one", () => {
		let added = false;
		signal.subscribe(() => {
			calls.push("a");
			if (!added) {
				added = true;
				signal.subscribe(record("b"));
			}
		});

		signal.emit();
		expect(calls).toEqual(["a"]);
		signal.emit();
		expect(calls).toEqual(["a", "a", "b"]);
	});

	it("still calls a listener removed during emit, until the next one", () => {
		let stopB: Unsubscribe = () => {};
		signal.subscribe(() => {
			calls.push("a");
			stopB();
		});
		stopB = signal.subscribe(record("b"));

		signal.emit();
		signal.emit();
		expect(calls).toEqual(["a", "b", "a"]);
	});

	it("lets a listener's error through", () => {
		signal.subscribe(() => {
			throw new Error("boom");
		});
		expect(() => signal.emit()).toThrow("boom");
	});
});
