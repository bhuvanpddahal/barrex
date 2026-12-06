import {
    batchDepth,
    decrementBatchDepth,
    flushPending,
    incrementBatchDepth
} from "#internal";

/**
 * Groups multiple state updates so listeners flush once after the outermost
 * `batch` block finishes.
 * 
 * @remarks
 * Updates executed inside `batch` mutate state immediately, queue affected
 * listeners, and hold listener execution until the root `batch` block exits.
 * Nested `batch` calls extend the active batch instead of flushing early.
 * 
 * @see [Barrex Docs](https://github.com/bhuvanpddahal/barrex/blob/main/docs/utils/batch.md)
 * 
 * @template T Return type of the `updates` callback.
 * @param updates Function containing grouped state updates to run together.
 * @returns The value returned by `updates`.
 * 
 * @example
 * ```ts
 * import { batch } from "barrex";
 * 
 * const fullName = batch(() => {
 *   firstNameNotifier.set("John");
 *   lastNameNotifier.set("Smith");
 *   return `${firstNameNotifier.get()} ${lastNameNotifier.get()}`;
 * });
 * ```
 */
export function batch<T>(updates: () => T): T {
    incrementBatchDepth();
    try {
        return updates();
    } finally {
        decrementBatchDepth();
        if (batchDepth === 0) {
            flushPending();
        }
    }
}