---
title: Value Object
category: Simulation
layer: sim/
composedWith: sim-system
---

## Value Object

Classes with static methods encapsulating domain logic and correlated utilities for a single concept. Type guards, conversions, domain operations — give functions a home instead of homeless exports. One class = one concept + all its operations.

### Constraints

- All methods are static — value objects are namespaces with type safety, not instances with state.
- Group by concept, not by operation type. `Health.share()`, `Health.stage()`, `Health.repair()` — not a `helpers.ts` file with functions for different concepts.
- The value object belongs to the layer that owns the result. Health is in `sim/`. The text of a match timer is in `ui/`.
- In `sim/`, the methods obey the rules of `sim-system`: deterministic, and no allocation for each tick.

### Example

```ts
// src/sim/combat/health.ts
interface HasHealth {
  hp: number;
  maxHp: number;
}

export type DamageStage = "ok" | "smoke" | "black-smoke" | "fire";

export class Health {
  static share(truck: HasHealth): number {
    return truck.hp / truck.maxHp;
  }

  static stage(truck: HasHealth): DamageStage {
    const share = Health.share(truck);
    if (share <= 0.1) return "fire";
    if (share <= 0.25) return "black-smoke";
    return share <= 0.5 ? "smoke" : "ok";
  }

  static isAlive(truck: HasHealth): boolean {
    return truck.hp > 0;
  }
}
```

```ts
// Usage — all health-related logic in one place
Health.stage(truck); // "smoke"
Health.isAlive(truck); // true
```
