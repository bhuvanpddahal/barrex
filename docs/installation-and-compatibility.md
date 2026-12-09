# Installation & Compatibility Guide

`barrex` has a zero-dependency reactive core that works in any JavaScript or TypeScript environment, along with dedicated entry points for different versions of React.

| Environment                     | Entry Points                            | Support Level         |
| :------------------------------ | :-------------------------------------- | :-------------------- |
| **Vanilla JS / TS / Non-React** | `barrex/core`                           | Full support          |
| **React `>= 18.0.0`**           | `barrex`, `barrex/core`, `barrex/react` | Full support          |
| **React `16.8.0` – `17.x`**     | `barrex/core`, `barrex/react-compat`    | Compatibility support |
| **React `< 16.8.0`**            | `barrex/core`                           | Core only (no hooks)  |

---

## 1. Non-React Projects (Vanilla JS/TS, Node, etc.)

`barrex/core` has no React dependency and can be used anywhere JavaScript runs.

### Installation

```bash
npm install barrex

```

_(If your package manager warns about an unmet `react` peer dependency, install with `--legacy-peer-deps` or configure your package manager to ignore optional peer warnings.)_

### Usage

Import only from `barrex/core` so React is never loaded:

```ts
import { listener, notifier } from "barrex/core";

const countNotifier = notifier<number>(0);

const unsubscribe = listener(countNotifier, (count) => {
  console.log("Count changed:", count);
});

countNotifier.set(1); // Logs: Count changed: 1
unsubscribe();
```

---

## 2. React `>= 18.0.0` (Recommended)

Modern React versions are supported out of the box using `useSyncExternalStore`.

### Installation

```bash
npm install barrex

```

### Usage

You can import everything directly from the root `barrex` entry point, or from `barrex/core` and `barrex/react`:

```tsx
import { notifier, useListener } from "barrex";

const countNotifier = notifier<number>(0);

function Counter() {
  const count = useListener(countNotifier);

  return (
    <div>
      <p>Count: {count}</p>
      <button onClick={() => countNotifier.set((prev) => prev + 1)}>
        Increment
      </button>
    </div>
  );
}
```

---

## 3. React `16.8.0` to `< 18.0.0` (React 16.8 & 17)

React 16.8 introduced Hooks, so `barrex` provides a compatibility entry point (`barrex/react-compat`) backed by the official `use-sync-external-store` shim package.

> **Important:** Do not import from the root `barrex` or `barrex/react` entry points in React 16.8 or 17, as they rely on `useSyncExternalStore` (introduced in React 18).

### Installation

Install both `barrex` (with `--legacy-peer-deps` to bypass the `react` >= 18.0.0 peer dependency check) and `use-sync-external-store`:

```bash
npm install barrex --legacy-peer-deps
npm install use-sync-external-store

```

### Usage

Import core utilities from `barrex/core` and hooks/components from `barrex/react-compat`:

```tsx
import { notifier } from "barrex/core";
import { useListener } from "barrex/react-compat";

const countNotifier = notifier<number>(0);

function Counter() {
  const count = useListener(countNotifier);

  return (
    <div>
      <p>Count: {count}</p>
      <button onClick={() => countNotifier.set((prev) => prev + 1)}>
        Increment
      </button>
    </div>
  );
}
```

---

## 4. React `< 16.8.0` (Pre-Hooks React)

Versions of React older than `16.8.0` do not support Hooks, so neither `barrex/react` nor `barrex/react-compat` can be used. However, you can still use `barrex/core` inside class components.

### Installation

```bash
npm install barrex --legacy-peer-deps

```

### Usage

Subscribe to a notifier in `componentDidMount` and clean up in `componentWillUnmount`:

```tsx
import React from "react";
import { listener, notifier, type VoidCallback } from "barrex/core";

const countNotifier = notifier<number>(0);

class Counter extends React.Component<{}, { value: number }> {
  private unsubscribe?: VoidCallback;

  state = {
    value: count.get(),
  };

  componentDidMount() {
    this.unsubscribe = listener(countNotifier, (count) => {
      this.setState({ value: count });
    });
  }

  componentWillUnmount() {
    this.unsubscribe?.();
  }

  render() {
    return (
      <div>
        <p>Count: {this.state.value}</p>
        <button onClick={() => counterNotifier.set((prev) => prev + 1)}>
          Increment
        </button>
      </div>
    );
  }
}
```
