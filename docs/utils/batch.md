# batch

The `batch` function groups multiple state mutations into a single notification pass, preventing redundant listener runs and intermediate state reads during multi-notifier updates.

---

## Overview

When updating multiple related notifiers in sequence—or driving a `multiListener`—firing listeners after every individual `.set()` call can cause duplicate work or expose partial state transitions.

The `batch` function holds listener execution while its callback runs, applies state updates immediately so reads stay current, and flushes queued listeners once synchronously when the outermost `batch` block exits.

---

## API Reference

### Import

```tsx
import { batch } from "barrex";
```

### Signature

```ts
function batch<T>(updates: () => T): T;
```

### Parameters

| Parameter | Type      | Default      | Description                                                                 |
| --------- | --------- | ------------ | --------------------------------------------------------------------------- |
| `updates` | `() => T` | **Required** | A callback function containing grouped state mutations to execute together. |

### Return Value

- Returns the value `T` produced by `updates` (or `undefined` if `updates` does not return a value).

---

## Deep Dive: Core Features & Mechanics

### 1. Synchronous Flush at Batch Exit

State updates inside `batch` mutate notifier state right away, while listener notifications are queued. Once `updates` finishes, all deduplicated listeners run synchronously on the very next line without waiting for a microtask.

### 2. Automatic Listener Deduplication

If multiple notifiers updated inside `batch` share a listener (such as `multiListener`), that listener is queued once in a `Set` and executes a single time when the batch flushes.

### 3. Nested Batch Coalescing

Calling `batch` inside another `batch` increments the active batch depth rather than flushing early. Inner batches defer to the outermost `batch` so complex multi-step workflows commit as one cohesive update.

---

## Usage Examples

### Example 1: Updating Multiple Notifiers Without Duplicate Notifications

```tsx
import { batch, multiListener } from "barrex";

import { sessionNotifier } from "./session-notifier";
import { filterNotifier } from "./filter-notifier";

const unsubscribe = multiListener(
  [sessionNotifier.isAuthenticated, filterNotifier.activeTab],
  ([isAuthenticated, activeTab]) => {
    console.log("View state:", { isAuthenticated, activeTab });
  },
);

// Runs the multiListener callback once after both updates finish
batch(() => {
  sessionNotifier.isAuthenticated.set(true);
  filterNotifier.activeTab.set("recent");
});
```

### Example 2: Resetting Checkout State & Returning a Summary

```tsx
import { batch } from "barrex";

import { promoCodeNotifier } from "./promo-notifier";
import { shippingSpeedNotifier } from "./shipping-notifier";
import { noteNotifier } from "./note-notifier";

function resetCheckout() {
  return batch(() => {
    promoCodeNotifier.set(null);
    shippingSpeedNotifier.set("standard");
    noteNotifier.set("");

    return {
      shipping: shippingSpeedNotifier.get(),
    };
  });
}

const result = resetCheckout();
console.log("Checkout reset:", result);
```

### Example 3: Composing Helpers with Nested `batch` Calls

```tsx
import { batch } from "barrex";

import { authNotifier } from "./auth-notifier";
import { preferencesNotifier } from "./preferences-notifier";
import { draftNotifier } from "./draft-notifier";

function clearUserSessionData() {
  // Useful when a reusable helper already batches its own updates,
  // and a caller combines it with more updates without flushing mid-way
  batch(() => {
    authNotifier.isAuthenticated.set(false);
    preferencesNotifier.compactMode.set(false);
  });
}

function signOutAndResetEditor() {
  batch(() => {
    clearUserSessionData();
    draftNotifier.content.set("");
  });
}

signOutAndResetEditor();
```
