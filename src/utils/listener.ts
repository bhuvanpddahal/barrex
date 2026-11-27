import type {
    ListenerCallback,
    Notifier,
    UnwrapNotifierState,
    VoidCallback
} from "../types";
import { subscribeSymbol } from "../symbols";

/**
 * Subscribes imperatively to a `barrex` notifier outside of React component trees.
 * 
 * @remarks
 * Executes the callback immediately upon registration with the current state value, 
 * and subsequently every time the notifier updates. Returns a cleanup function to unsubscribe.
 * 
 * @see [Barrex Docs](https://github.com/bhuvanpddahal/barrex/blob/main/docs/utils/listener.md)
 * 
 * @param notifier The source notifier instance to subscribe to.
 * @param callback A callback function invoked immediately and on every state update.
 * @returns A cleanup function to remove the subscription.
 * 
 * @example
 * ```ts
 * import { listener } from "barrex";
 * 
 * const unsubscribe = listener(themeNotifier, (theme) => {
 *   localStorage.setItem("theme", theme);
 * });
 * ```
 */
export function listener<T>(
    notifier: Notifier<T>,
    callback: ListenerCallback<UnwrapNotifierState<T>>
): VoidCallback {
    const unsubscribe = (notifier as any)[subscribeSymbol](() => {
        const nextState = notifier.get();
        callback(nextState);
    });
    callback(notifier.get());
    return unsubscribe;
}