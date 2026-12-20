---
title: Compound Component
category: Component Patterns
layer: ui/
composedWith: pure-component
---

## Compound Component

Parent exposes dot-notation sub-components (slots), consumers compose only the parts they need. Single import, internal structure hidden. For UI where parts must coordinate but consumers need control over layout: a menu panel, a settings list, a results table.

### Constraints

- Composition over configuration. If you're adding boolean props like `showHeader`, `showFooter`, `withHint` — stop. Let the consumer compose the parts they need instead.
- Slots spelled as props are still slots. Props like `leading` or `trailing` that take `ReactNode` mean the component styles content it never chose — make them real sub-components.
- Expose a namespace object (`export const Panel = { Root, Title, Row }`), not static properties assigned to a function. Each part is a named component in the same file.
- Context is optional. Use it only when sub-components genuinely need to coordinate shared state. It never leaves the file.
- Compose upward. When a screen needs an opinionated variant, wrap the primitive into a smaller component — don't re-implement it or add a flag to it.
- Don't over-apply. Single-purpose components with no optional sections stay as single units (`pure-component`).

### Example

```tsx
// ❌ Prop-based configuration — every screen adds a prop
<Panel title="Results" showDivider footer={<RematchButton />} rows={rows} />
```

```tsx
// ✅ Panel.tsx — namespace of slots
const PanelRoot = ({ children }: PropsWithChildren) => (
  <section className={styles.root}>{children}</section>
);
const PanelTitle = ({ children }: PropsWithChildren) => (
  <h2 className={styles.title}>{children}</h2>
);
const PanelRow = ({ children }: PropsWithChildren) => (
  <div className={styles.row}>{children}</div>
);

export const Panel = { Root: PanelRoot, Title: PanelTitle, Row: PanelRow };
```

```tsx
// Consumer composes only what it needs — any arrangement, no new props
<Panel.Root>
  <Panel.Title>Results</Panel.Title>
  <Panel.Row>
    <span>Crushes</span>
    <span>{crushes}</span>
  </Panel.Row>
  <RematchButton />
</Panel.Root>
```
