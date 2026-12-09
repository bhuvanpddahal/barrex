# barrex

> The bare essentials for fine-grained state management in React.

`barrex` is a lightweight, explicit, and fully typed state management library for React, built around a proxy-driven path architecture. With a simple, intuitive `.get()` and `.set()` API, it makes fine-grained state management predictable and easy to work with.

---

## Installation

```bash
npm install barrex
```

_(For core utilities, `react` is not required. Learn more in [Installation & Compatibility](./docs/installation-and-compatibility.md))._

---

## Quick Start

### 1. Create a Notifier

A notifier is the foundation of `barrex`. It holds your state and provides a reactive interface for reading and updating individual state properties.

```ts
import { notifier } from "barrex";

// Define your plain state object type
interface CounterState {
  count: number;
  increment: () => void;
  reset: () => void;
}

// Initialize the notifier
export const counterNotifier = notifier<CounterState>({
  count: 0,
  increment: () => counterNotifier.count.set((c) => c + 1),
  reset: () => counterNotifier.count.set(0),
});
```

Learn more about notifiers in [Core Concepts](./docs/core-concepts.md).

### 2. Use in React Components

The `useListener` hook subscribes the component to the specified notifier and automatically re-renders it when the observed value changes.

```tsx
import { useListener } from "barrex";

import { counterNotifier } from "./counter-notifier";

export function Counter() {
  // Fine-grained subscription: component only re-renders when `count` changes
  const count = useListener(counterNotifier.count);

  return (
    <div>
      <p>Count: {count}</p>
      <button onClick={counterNotifier.increment}>Increment</button>
      <button onClick={counterNotifier.reset}>Reset</button>
    </div>
  );
}
```

---

## Documentation

### Guides

- [Installation & Compatibility](./docs/installation-and-compatibility.md)
- [Core Concepts](./docs/core-concepts.md)
- [Nested Notifiers](./docs/nested-notifiers.md)

### API Reference

- **Utilities**
  - [notifier](./docs/utils/notifier.md)
  - [listener](./docs/utils/listener.md)
  - [multiListener](./docs/utils/multi-listener.md)
  - [batch](./docs/utils/batch.md)

- **Hooks**
  - [useNotifier](./docs/hooks/use-notifier.md)
  - [useListener](./docs/hooks/use-listener.md)
  - [useMultiListener](./docs/hooks/use-multi-listener.md)

- **Components**
  - [Listener](./docs/components/listener.md)
  - [MultiListener](./docs/components/multi-listener.md)
  - [IsolatedContainer](./docs/components/isolated-container.md)

---

## License

[MIT](https://github.com/bhuvanpddahal/barrex/blob/HEAD/LICENSE)
