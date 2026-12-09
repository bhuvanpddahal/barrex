import { useSyncExternalStoreWithSelector } from "use-sync-external-store/shim/with-selector";

import type {
    Notifier,
    StatesComparer,
    StateSelector,
    UnwrapNotifierState
} from "barrex/core";
import { subscribeSymbol } from "#internal";
import { identity } from "@/react-compat/utils/helpers";

/**
 * Subscribes a React component to a `barrex` notifier, enabling precise, 
 * fine-grained reactivity.
 * 
 * @remarks
 * Components re-render only when the exact state slice or computed selector 
 * value updates, preventing unnecessary re-renders across the tree.
 * 
 * @see [Barrex Docs](https://github.com/bhuvanpddahal/barrex/blob/main/docs/hooks/use-listener.md)
 * 
 * @template T The raw type of the source notifier state.
 * @template U The resolved type after applying the selector.
 * 
 * @param notifier The source notifier instance to subscribe to.
 * @param selector Optional function to transform or compute a specific slice from the notifier state.
 * @param areStatesEqual Optional custom comparer. Returns true to reuse the previous state reference and skip re-renders.
 * @returns The current resolved state (raw or selected).
 * 
 * @example
 * ```tsx
 * import { useListener } from "barrex/react-compat";
 * 
 * function Counter() {
 *   const count = useListener(counterNotifier.count);
 *   return <span>Count: {count}</span>;
 * }
 * ```
 */
export function useListener<T, U = UnwrapNotifierState<T>>(
    notifier: Notifier<T>,
    selector?: StateSelector<UnwrapNotifierState<T>, U>,
    areStatesEqual?: StatesComparer<U>
): U {
    return useSyncExternalStoreWithSelector(
        (notifier as any)[subscribeSymbol],
        notifier.get,
        notifier.get,
        (selector ?? identity) as StateSelector<UnwrapNotifierState<T>, U>,
        areStatesEqual
    );
}