import { ChildNode } from "../nodes";
import { notifierSymbol } from "../symbols";
import type { Notifier, Primitive } from "../types";

export function isObject(value: unknown): value is object {
    return typeof value === "object" && value !== null;
}

export function isArray(value: unknown): value is Array<unknown> {
    return Array.isArray(value);
}

export function isFunction(value: unknown): value is Function {
    return typeof value === "function";
}

export function isDate(value: unknown): value is Date {
    return value instanceof Date;
}

export function isTemporal(value: unknown): boolean {
    return (
        !!value &&
        (typeof value === "object" || typeof value === "function") &&
        typeof (value as { [Symbol.toStringTag]?: unknown })[Symbol.toStringTag] === "string" &&
        (value as { [Symbol.toStringTag]: string })[Symbol.toStringTag].startsWith("Temporal.")
    );
}

export function isPrimitive(value: unknown): value is Primitive {
    return (!isObject(value) || isDate(value) || isTemporal(value)) && !isFunction(value);
}

export function isNotifier(value: unknown): value is Notifier<unknown> {
    return isObject(value) && (value as any)[notifierSymbol] === true;
}

export function isChildNode(value: unknown): value is ChildNode {
    return value instanceof ChildNode;
}

export function areStatesEqual<T>(prevState: T, nextState: T) {
    if (
        isArray(prevState) &&
        isArray(nextState) &&
        prevState.length === nextState.length
    ) {
        return prevState.every((prevValue, index) => {
            const nextValue = nextState[index];
            return prevValue === nextValue;
        });
    }
    return prevState === nextState;
};

export function shallowCopy<T extends object>(value: T) {
    return Object.assign(isArray(value) ? [] : {}, value);
}