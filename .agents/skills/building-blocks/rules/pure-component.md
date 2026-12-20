---
title: Pure Component
category: Component Patterns
layer: ui/
composedWith: compound-component, store
---

## Pure Component

Props in, JSX out. No side effects, no internal state, no hooks beyond maybe `useMemo` for derived values. Maximally testable, maximally reusable — the default component type until you need something more.

### Constraints

- A component gets its data through props. Only a screen or a HUD root reads a store, with narrow selectors.
- If it has complex `useState`s or/and `useEffect`s, extract them into a hook and keep the component pure.
- Pure doesn't mean simple. A pure component can have complex rendering logic — conditionals, loops, computed styles — as long as it's all derived from props.
- Style with a CSS module next to the component. Colors are the palette variables (`var(--rust-2)`), never literals.
- Things that move with the game world (name tags, damage numbers, arrows) are not React components. The render layer draws them on the overlay canvas.

### Example

```tsx
import styles from "./HealthBar.module.css";

const SEGMENTS = 10;

interface HealthBarProps {
  hp: number;
  maxHp: number;
}

export const HealthBar = ({ hp, maxHp }: HealthBarProps) => {
  const filled = Math.ceil((hp / maxHp) * SEGMENTS);

  return (
    <div
      role="meter"
      aria-label="HP"
      aria-valuenow={hp}
      aria-valuemin={0}
      aria-valuemax={maxHp}
      className={styles.bar}
    >
      {Array.from({ length: SEGMENTS }, (_, index) => (
        <span key={index} data-filled={index < filled} />
      ))}
    </div>
  );
};
```
