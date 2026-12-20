---
title: Provider
category: State Management
layer: ui/
composedWith: store, compound-component
---

## Provider

React Context provider as dependency injection for a part of the component tree. Rare in this project: there are only a few screens, so first use props, then a `store`. Use a provider when a tree needs its own instance of a value, for example the active tab of a settings panel.

### Constraints

- Two files per provider: one for the context (with `createContext` + the consumer hook), one for the provider component (accepts `PropsWithChildren`). Consumers import the hook, not the provider.
- Never put business logic in providers. They deliver state, they don't manage it.
- Never put a value that changes each frame in a context.
- Default context value: use `null` and throw in the consumer hook. This catches missing providers at runtime instead of silently returning garbage.

### Example

```tsx
// key-bindings-context.ts — context + consumer hook
import { createContext, use } from "react";

import { type KeyBindings } from "./types";

export const KeyBindingsContext = createContext<KeyBindings | null>(null);

export const useKeyBindings = (): KeyBindings => {
  const bindings = use(KeyBindingsContext);
  if (!bindings) {
    throw new Error("useKeyBindings must be used within KeyBindingsProvider");
  }
  return bindings;
};
```

```tsx
// KeyBindingsProvider.tsx — thin wrapper, no logic
import { type PropsWithChildren } from "react";

import { KeyBindingsContext } from "./key-bindings-context";
import { useSettingsStore } from "./stores/settings-store";

export const KeyBindingsProvider = ({ children }: PropsWithChildren) => {
  const bindings = useSettingsStore((state) => state.bindings);

  return <KeyBindingsContext value={bindings}>{children}</KeyBindingsContext>;
};
```
