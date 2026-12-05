import type {
    ListenerCallback,
    Notifier,
    UnwrapNotifierState,
    VoidCallback
} from "@/core/types";
import { subscribeSymbol } from "#internal";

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
 * @param onStateChange A callback function invoked immediately and on every state update.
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
    onStateChange: ListenerCallback<UnwrapNotifierState<T>>
): VoidCallback {
    let prevState = notifier.get();
    const unsubscribe = (notifier as any)[subscribeSymbol](() => {
        const nextState = notifier.get();
        if (nextState !== prevState) {
            prevState = nextState;
            onStateChange(nextState);
        }
    });
    onStateChange(prevState);
    return unsubscribe;
}