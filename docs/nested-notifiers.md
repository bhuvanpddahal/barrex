# Nested & Composed Notifiers

You can compose notifiers by passing an existing notifier into `notifier(...)` or `useNotifier(...)`—either directly, nested inside objects, or inside arrays. How updates flow between them depends on **whether you pass the notifier itself or pass a snapshot/method from `.get()`**.

---

## Why Use Nested Notifiers?

In real applications, state often lives in independent slices or shared entities, while views or derived state need a combined view without manual syncing:

- **Combining independent slices into a view model:** Keep `sessionNotifier` and `preferencesNotifier` independent, and compose a `headerNotifier` for the top navigation bar.
- **Sharing a single source of truth across screens or modals:** Let an account settings screen and a profile badge read from the exact same notifier rather than copying values.
- **Modeling dynamic collections:** Build a playlist, cart summary, or dashboard widget list from existing item notifiers so updates in any item stay reflected.
- **Scoping component-level state with `useNotifier`:** Combine global notifiers with local or component-scoped state inside React components without writing boilerplate `useEffect` sync logic.

---

## Passing a Notifier Directly vs. Calling `.get()`

### 1. Passing `notifier.get()` or `notifier.get` Creates an Unlinked Snapshot

If you pass `sourceNotifier.get()` (the resolved value at that moment) or `sourceNotifier.get`, `notifier(...)` creates a **standalone notifier** initialized with that snapshot. Changes to `sourceNotifier` later will **not** update the new notifier.

```ts
import { notifier } from "barrex";

const cartNotifier = notifier({ itemCount: 2, totalCents: 4900 });

// Snapshot at creation time: unlinked from cartNotifier
const checkoutSnapshotNotifier = notifier(cartNotifier.get());

cartNotifier.set({ itemCount: 3, totalCents: 7400 });

console.log(checkoutSnapshotNotifier.get());
// Still { itemCount: 2, totalCents: 4900 }
```

> **Tip:** Use `.get()` snapshots intentionally when you want an isolated copy or frozen initial value—not when you want reactive updates.

### 2. Passing the Notifier Directly Returns the Same Notifier Reference

When you pass a notifier directly as the top-level argument to `notifier(...)`, it returns that **same notifier instance**. Both variables point to the same underlying notifier, so reading or updating through either one reflects immediately.

```ts
import { notifier } from "barrex";

const themeNotifier = notifier<"light" | "dark">("light");
const activeThemeNotifier = notifier(themeNotifier);

// Both point to the same notifier
console.log(activeThemeNotifier === themeNotifier); // true

themeNotifier.set("dark");
console.log(activeThemeNotifier.get()); // "dark"
```

---

## Nesting Notifiers in Objects and Arrays

To create a reactive parent notifier whose fields or items stay linked to other notifiers, **pass the notifiers directly** inside your object or array—not `.get()`.

### Calling `.get()` Inside an Object or Array (Unlinked)

```ts
import { notifier } from "barrex";

const userNotifier = notifier({ name: "Maya Lin", online: true });
const statusBarNotifier = notifier({
  user: userNotifier.get(), // Plain snapshot at creation time
  unreadCount: 4,
});

userNotifier.online.set(false);

console.log(statusBarNotifier.user.online.get());
// Still true — not linked to userNotifier
```

### Passing Notifiers Directly Inside an Object (Linked)

```ts
import { notifier } from "barrex";

const userNotifier = notifier({ name: "Maya Lin", online: true });
const statusBarNotifier = notifier({
  user: userNotifier, // Linked to userNotifier
  unreadCount: 4,
});

userNotifier.online.set(false);

console.log(statusBarNotifier.user.online.get());
// false — updates propagate to statusBarNotifier
```

### Nesting at Any Depth and Inside Arrays

You can place notifiers inside deeply nested objects, arrays, or combinations of both:

```ts
import { notifier } from "barrex";

const firstTaskNotifier = notifier({
  title: "Write release notes",
  done: false,
});
const secondTaskNotifier = notifier({ title: "Publish package", done: false });

const sprintBoardNotifier = notifier({
  sprint: {
    name: "Q4 Launch",
    owner: userNotifier,
    tasks: [firstTaskNotifier, secondTaskNotifier],
  },
});

firstTaskNotifier.done.set(true);

console.log(sprintBoardNotifier.sprint.tasks[0].done.get());
// true — nested array items stay connected
```

---

## Using Nested Notifiers with `useNotifier`

`useNotifier` follows the exact same rules as `notifier`, making it straightforward to compose notifiers inside React components:

```tsx
import { notifier, useListener, useNotifier } from "barrex";

const authNotifier = notifier({ isAuthenticated: true, plan: "pro" });
const notificationCountNotifier = notifier(3);

export function TopBar() {
  // Linked to authNotifier and notificationCountNotifier
  const viewState = useNotifier({
    auth: authNotifier,
    unread: notificationCountNotifier,
  });

  const { auth, unread } = useListener(viewState);

  return (
    <header>
      <span>Plan: {auth.plan}</span>
      <span>Unread: {unread}</span>
    </header>
  );
}
```

Just like with `notifier(...)`:

- Passing `authNotifier` directly keeps `viewState` reactive when `authNotifier` changes.
- Passing `authNotifier.get()` captures a static snapshot when the notifier is initialized instead of subscribing to future updates.

---

## Quick Reference

| Input to `notifier(...)` or `useNotifier(...)` | Linked to source?         | Behavior on source update                                                     |
| ---------------------------------------------- | ------------------------- | ----------------------------------------------------------------------------- |
| `sourceNotifier.get()` / `sourceNotifier.get`  | No                        | Creates a new notifier from the snapshot; no updates propagate                |
| `sourceNotifier` (top-level)                   | Yes (same instance)       | Returns `sourceNotifier` directly; both refer to the same notifier            |
| `{ item: sourceNotifier.get() }`               | No (`item` is a snapshot) | `item` stays frozen at its initial snapshot value                             |
| `{ item: sourceNotifier }`                     | Yes                       | Updates to `sourceNotifier` propagate to the parent notifier                  |
| `[sourceNotifier, ...]` / nested objects       | Yes                       | Nested object and array entries propagate updates from their source notifiers |
