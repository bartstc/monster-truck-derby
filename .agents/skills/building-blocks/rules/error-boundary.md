---
title: Error Boundary
category: Component Patterns
layer: app/
composedWith: pure-component
---

## Error Boundary

Shows a fallback when the game or a screen throws, instead of an empty page. Use `ErrorBoundary` from `react-error-boundary`.

### Constraints

- `App` has one boundary around all screens. Add a second boundary only when the remaining part of the page is useful without the failed part.
- A boundary catches errors from a render and from an effect, for example "WebGL is not available" in the `Game` constructor.
- A boundary does not catch errors from the frame loop, from event handlers or from promises. Send those to the boundary with `showBoundary` from `useErrorBoundary`.
- A fallback has `role="alert"` and tells the player what to do.

### Example

```tsx
// src/app/App.tsx
import { ErrorBoundary } from "react-error-boundary";

<ErrorBoundary fallback={<p role="alert">The game stopped. Reload it.</p>}>
  <GameCanvas />
</ErrorBoundary>;
```
