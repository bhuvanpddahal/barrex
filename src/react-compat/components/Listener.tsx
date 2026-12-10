import { type JSX, memo } from "react";

import type { ListenerProps } from "barrex/react";
import type { UnwrapNotifierState } from "barrex/core";
import { useListener } from "@/react-compat/hooks/useListener";

function ListenerComponent<T, U = UnwrapNotifierState<T>>({
    notifier,
    selector,
    areStatesEqual,
    stableChild,
    children
}: ListenerProps<T, U>): JSX.Element {
    const state = useListener(notifier, selector, areStatesEqual);
    return children(state, stableChild) as JSX.Element;
}

/**
 * A declarative component wrapper that brings fine-grained reactivity 
 * and granular performance optimization directly into your JSX tree.
 * 
 * @remarks
 * Confines updates strictly to its render-prop children without forcing 
 * an entire component function to re-render.
 * 
 * @see [Barrex Docs](https://github.com/bhuvanpddahal/barrex/blob/main/docs/components/listener.md)
 * 
 * @template T The raw type of the source notifier state.
 * @template U The resolved type after applying the selector.
 * @param props The component props.
 * 
 * @example
 * ```tsx
 * import { Listener } from "barrex/react-compat";
 * 
 * <Listener notifier={userNotifier.name}>
 *   {(name) => <h1>Welcome, {name}!</h1>}
 * </Listener>
 * ```
 */
export const Listener = memo(
    ListenerComponent,
    (prevProps, nextProps) => {
        if (nextProps.isolated) return true;
        return (
            prevProps.notifier === nextProps.notifier &&
            prevProps.selector === nextProps.selector &&
            prevProps.areStatesEqual === nextProps.areStatesEqual &&
            prevProps.stableChild === nextProps.stableChild &&
            prevProps.children === nextProps.children
        );
    }
) as typeof ListenerComponent;