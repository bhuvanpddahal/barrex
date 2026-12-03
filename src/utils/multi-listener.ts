import type {
    InferNotifierStates,
    ListenerCallback,
    Notifier,
    VoidCallback
} from "../types";
import { areStatesEqual } from "./helpers";
import { subscribeSymbol } from "../symbols";

/**
 * Subscribes imperatively to multiple `barrex` notifiers simultaneously outside of React.
 * 
 * @remarks
 * Accepts a tuple array of notifiers, infers their types automatically, executes 
 * the callback immediately with the initial values tuple, and returns a single composite cleanup function.
 * 
 * @see [Barrex Docs](https://github.com/bhuvanpddahal/barrex/blob/main/docs/utils/multi-listener.md)
 * 
 * @param notifiers A readonly tuple array of source notifiers to subscribe to.
 * @param onStateChange A callback function invoked immediately with the values tuple and on subsequent updates.
 * @returns A composite cleanup function to unsubscribe from all provided notifiers.
 * 
 * @example
 * ```ts
 * import { multiListener } from "barrex";
 * 
 * const unsubscribe = multiListener(
 *   [userNotifier.name, settingsNotifier.theme],
 *   ([name, theme]) => {
 *     console.log(`User: ${name}, Theme: ${theme}`);
 *   }
 * );
 * ```
 */
export function multiListener<
    const T extends readonly Notifier<unknown>[]
>(
    notifiers: T,
    onStateChange: ListenerCallback<InferNotifierStates<T>>
): VoidCallback {
    let prevState: any = null;
    const listener = () => {
        const nextState = notifiers.map((notifier) => notifier.get()) as any;
        if (!areStatesEqual(prevState, nextState)) {
            prevState = nextState;
            onStateChange(nextState);
        }
    };
    const unsubscribeFns = notifiers.map((notifier) => {
        return (notifier as any)[subscribeSymbol](listener);
    });
    const unsubscribe = () => unsubscribeFns.forEach((fn) => fn());
    listener();
    return unsubscribe;
}