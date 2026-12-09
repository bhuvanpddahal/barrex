import { useMemo } from "react";
import { useSyncExternalStoreWithSelector } from "use-sync-external-store/shim/with-selector";

import {
    areStatesEqual as areStatesEqualFn,
    subscribeSymbol
} from "#internal";
import type {
    InferNotifierStates,
    Notifier,
    StatesComparer,
    StateSelector,
    VoidCallback
} from "barrex/core";
import { identity } from "@/react-compat/utils/helpers";

/**
 * Subscribes a React component to multiple notifiers simultaneously, 
 * offering complete type safety and optimized derivations.
 * 
 * @remarks
 * Bundles multiple notifier subscriptions into a single unified cleanup routine 
 * and includes smart array/tuple shallow comparison by default.
 * 
 * @see [Barrex Docs](https://github.com/bhuvanpddahal/barrex/blob/main/docs/hooks/use-multi-listener.md)
 * 
 * @template T The type of the array of source notifiers.
 * @template U The resolved type after applying the selector.
 * 
 * @param notifiers A readonly tuple array of source notifiers to subscribe to.
 * @param selector Optional function to transform or combine the tuple values into a custom shape.
 * @param areStatesEqual Optional custom comparator. Defaults to a smart tuple-aware shallow equality checker.
 * @returns The resolved state tuple or the computed selector output.
 * 
 * @example
 * ```tsx
 * import { useMultiListener } from "barrex/react-compat";
 * 
 * function Header() {
 *   const [name, theme] = useMultiListener([userNotifier.name, themeNotifier]);
 *   return <header className={theme}>Welcome, {name}</header>;
 * }
 * ```
 */
export function useMultiListener<
    const T extends readonly Notifier<unknown>[],
    const U
>(
    notifiers: T,
    selector: StateSelector<InferNotifierStates<T>, U>,
    areStatesEqual?: StatesComparer<U>
): U;

export function useMultiListener<
    const T extends readonly Notifier<unknown>[]
>(
    notifiers: T,
    selector?: undefined,
    areStatesEqual?: StatesComparer<InferNotifierStates<T>>
): InferNotifierStates<T>;

export function useMultiListener(
    notifiers: Notifier<unknown>[],
    selector?: StateSelector<any, any>,
    areStatesEqual: StatesComparer<any> = areStatesEqualFn
): unknown {
    const { subscribe, getSnapshot } = useMemo(() => {
        const subscribe = (callback: VoidCallback) => {
            const unsubscribeFns = notifiers.map((notifier) => {
                return (notifier as any)[subscribeSymbol](callback);
            });
            return () => unsubscribeFns.forEach((fn) => fn());
        };
        const getSnapshot = () => notifiers.map((notifier) => notifier.get());
        return { subscribe, getSnapshot };
    }, notifiers);

    return useSyncExternalStoreWithSelector(
        subscribe,
        getSnapshot,
        getSnapshot,
        selector ?? identity,
        areStatesEqual
    );
}