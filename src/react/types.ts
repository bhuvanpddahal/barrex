import type { JSX, ReactNode } from "react";

import type {
    InferNotifierStates,
    Notifier,
    StatesComparer,
    StateSelector,
    UnwrapNotifierState
} from "barrex/core";

/**
 * Shared base props for declarative listener components.
 */
interface BaseListenerProps {
    /** A pre-rendered element passed to the render function that is insulated from state updates. */
    stableChild?: JSX.Element;

    /**
     * When true, prevents the component from re-rendering when its parent component re-renders.
     * @default false
    */
    isolated?: boolean;
}

/**
 * Props for the single `Listener` component wrapper.
 */
export interface ListenerProps<T, U = UnwrapNotifierState<T>> extends BaseListenerProps {
    /** The source notifier instance to listen to. */
    notifier: Notifier<T>;

    /** Optional function to transform or compute a specific slice from the notifier state. */
    selector?: StateSelector<UnwrapNotifierState<T>, U>;

    /** Optional custom comparer. Returns true to skip re-rendering when states are equal. */
    areStatesEqual?: StatesComparer<U>;

    /** A render-prop function receiving the reactive state and optional stableChild. */
    children: ChildrenRenderer<U>;
}

/**
 * Props for the `MultiListener` component.
 */
export type MultiListenerProps<
    T extends readonly Notifier<unknown>[], U = InferNotifierStates<T>
> = MultiListenerWithSelectorProps<T, U> | MultiListenerWithoutSelectorProps<T>;

/**
 * Props for the `MultiListener` component when utilizing a selector transformation.
 */
export interface MultiListenerWithSelectorProps<
    T extends readonly Notifier<unknown>[],
    U
> extends BaseListenerProps {
    /** A readonly tuple array of source notifiers to listen to. */
    notifiers: T;

    /** Function to transform or combine the tuple values into a custom shape U. */
    selector: StateSelector<InferNotifierStates<T>, U>;

    /**
     * Optional custom comparer. Returns true to skip re-rendering when states are equal.
     * Defaults to a smart tuple-aware shallow equality checker.
    */
    areStatesEqual?: StatesComparer<U>;

    /** A render-prop function receiving the resolved selector state and optional stableChild. */
    children: ChildrenRenderer<U>;
}

/**
 * Props for the `MultiListener` component without a selector (supplies raw values tuple).
 */
export interface MultiListenerWithoutSelectorProps<
    T extends readonly Notifier<unknown>[]
> extends BaseListenerProps {
    /** A readonly tuple array of source notifiers to listen to. */
    notifiers: T;

    selector?: undefined;

    /** Optional custom comparer for the state tuple. Defaults to a smart tuple-aware shallow equality checker. */
    areStatesEqual?: StatesComparer<InferNotifierStates<T>>;

    /** A render-prop function receiving the resolved state tuple and optional stableChild. */
    children: ChildrenRenderer<InferNotifierStates<T>>;
}

/**
 * Overloaded component interface for `MultiListener` supporting both tuple and selector patterns.
 */
export interface MultiListenerComponent {
    <const T extends readonly Notifier<unknown>[], const U>(
        props: MultiListenerWithSelectorProps<T, U>
    ): JSX.Element;
    <const T extends readonly Notifier<unknown>[]>(
        props: MultiListenerWithoutSelectorProps<T>
    ): JSX.Element;
}

/**
 * Props for the `IsolatedContainer` performance boundary component.
 */
export interface IsolatedContainerProps {
    children: ReactNode;
}

/** A render-prop function signature for rendering reactive components. */
export type ChildrenRenderer<T> = (state: T, stableChild?: JSX.Element) => ReactNode;