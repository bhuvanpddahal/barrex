import { useEffect, useRef } from "react";

import type { VoidCallback } from "barrex/core";

export function useUnmount(cleanup: VoidCallback) {
    if (process.env.NODE_ENV === "development" || process.env.NODE_ENV === "test") {
        const didRunStrictCleanupRef = useRef(false);
        useEffect(() => {
            return () => {
                if (didRunStrictCleanupRef.current) {
                    cleanup();
                } else {
                    didRunStrictCleanupRef.current = true;
                }
            };
        }, []);
    } else {
        useEffect(() => cleanup, []);
    }
}