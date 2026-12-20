## Hook and Component Test

_Subject: a component or a hook in `ui/` or `app/` · File: co-located `<source>.test.tsx`_

Runs in jsdom with React Testing Library. Test a hook through the component that uses it. Use `renderHook` only when
the hook has a contract of its own — several consumers, or a scenario that is difficult to make through the UI.

### Constraints

- Find elements by role and accessible name first, then label, then text. `getByTestId` is last. A role query that you
  cannot write is an accessibility defect in the component.
- Assert what the player sees, then the arguments that a callback received. No class names, no render counts, no
  internal state.
- Set real store state with `useXStore.setState(...)`. Reset it in `afterEach`: stores are module singletons and leak
  between tests.
- jsdom has no WebGL and no audio. In a test of `App` or `GameCanvas`, mock `@/game/game`. Do not mock anything else.
- Wrap a store change after the first render in `act`.
- The look of a screen belongs to `visual-test`. The connection to a real match belongs to E2E.

### Example

```tsx
import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { Hud } from "./Hud";
import { useHudStore } from "./stores/hud-store";

describe("Hud", () => {
  afterEach(() => {
    useHudStore.setState(useHudStore.getInitialState());
  });

  it("shows the new HP after a hit", () => {
    useHudStore.setState({ hp: 1000 });
    render(<Hud />);

    act(() => useHudStore.setState({ hp: 640 }));

    expect(screen.getByRole("meter", { name: "HP" })).toHaveAttribute(
      "aria-valuenow",
      "640"
    );
  });
});
```

### Anti-patterns

❌ `vi.mock` of a store — use `setState`.

❌ A mock of Three.js to render `GameCanvas` — mock `@/game/game`, or write an E2E test.

❌ A test that only proves that React renders a prop.

### References

- `rules/visual-test.md` — the look of a screen
