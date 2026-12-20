---
title: Named Effect
category: Component Patterns
layer: app/, ui/
composedWith: pure-component
---

## Named Effect

Pass named function expressions to `useEffect` instead of anonymous arrows. Intent is visible at a glance: `useEffect(function runGame() { ... }, [])`. Reveals over-responsibility and unnecessary effects during review — if you can't name it clearly, you probably shouldn't have it.

### Constraints

- The name **is** the documentation. `runGame` tells reviewers what the effect does without reading the body.
- If naming the effect is hard, the effect is doing too much. Split it or question whether it's needed at all.
- Each effect that starts something returns a cleanup function. StrictMode mounts each component two times in development, so the cleanup must be complete and you must be able to call it more than once.
- Never use an effect for work that occurs each frame. That work belongs to the loop in `src/game/`.

### Example

```tsx
export const GameCanvas = () => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(function runGame() {
    if (!containerRef.current) return;

    const game = new Game(containerRef.current);
    game.start();

    return () => game.dispose();
  }, []);

  return <div ref={containerRef} className="game-canvas" />;
};
```
