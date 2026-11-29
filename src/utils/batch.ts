import { VoidCallback } from "../types";

const pendingCallbacks = new Set<VoidCallback>();
export let batchDepth = 0;

export function flushPending() {
    if (pendingCallbacks.size === 0) return;

    const callbacks = Array.from(pendingCallbacks);
    pendingCallbacks.clear();
    for (const callback of callbacks) {
        try {
            callback();
        } catch (error) {
            console.error("[barrex]: Error while flushing listener:", error);
        }
    }
}

export function enqueueCallbacks(callbacks: Iterable<VoidCallback>) {
    for (const callback of callbacks) {
        pendingCallbacks.add(callback);
    }
}

export function batch<T>(updates: () => T): T {
    batchDepth++;
    try {
        return updates();
    } finally {
        batchDepth--;
        if (batchDepth === 0) {
            flushPending();
        }
    }
}