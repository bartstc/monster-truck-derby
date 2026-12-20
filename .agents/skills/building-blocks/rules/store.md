---
title: Store
category: State Management
layer: ui/stores/
composedWith: pure-component
---

## Store

Lightweight global state via Zustand — lives outside the React tree. Use it for the active screen, the settings, the match result and the HUD snapshot. It is the only connection from the game loop to React.

### Constraints

- Always use selectors when subscribing: `useStore((s) => s.field)`, never `useStore()`. Prevents unnecessary re-renders.
- The game writes the HUD snapshot at 10 Hz maximum, with `useHudStore.setState`. Never write to a store each frame.
- The HUD snapshot contains only what the HUD shows, as primitives. Never put a sim object, a Rapier body or a Three.js object in a store.
- A store is never the source of truth for the match. The sim is. The sim does not read a store.
- Actions live inside the store, not in components. Components read state and call actions.
- Keep stores small and focused — one store per concern.

### Example

```ts
// src/ui/stores/hud-store.ts
import { create } from "zustand";

interface HudStore {
  hp: number;
  boost: number;
  trucksLeft: number;
}

export const useHudStore = create<HudStore>(() => ({
  hp: 0,
  boost: 0,
  trucksLeft: 0,
}));
```

```ts
// src/game/ — writes at most one time for each 6 ticks
if (sim.curr.tick % HUD_INTERVAL_TICKS === 0) {
  useHudStore.setState({ hp, boost, trucksLeft });
}
```

```tsx
// Component — always subscribe via selector
const hp = useHudStore((state) => state.hp);
```
