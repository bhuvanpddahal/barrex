import { useEffect, useRef } from "react";

import type { VoidCallback } from "../types";

export function useUnmount(callback: VoidCallback) {
    if (process.env.NODE_ENV === "development" || process.env.NODE_ENV === "test") {
        const didRunStrictCleanupRef = useRef(false);
        useEffect(() => {
            return () => {
                if (didRunStrictCleanupRef.current) {
                    callback();
                } else {
                    didRunStrictCleanupRef.current = true;
                }
            };
        }, []);
    } else {
        useEffect(() => callback, []);
    }
}