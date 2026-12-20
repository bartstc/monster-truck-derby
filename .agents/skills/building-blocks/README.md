# Building Blocks

A structured catalog of typed building blocks for the game, optimized for AI agents.

## Structure

- `rules/` — Individual building block files (one per block)
- `metadata.json` — Catalog metadata (version, categories)
- **`SKILL.md`** — Skill definition with progressive disclosure index

## Building Block Categories

| Category           | Blocks | Description                                                           |
| ------------------ | ------ | --------------------------------------------------------------------- |
| Simulation         | 4      | Sim systems, sim events, bot behaviors, value objects                 |
| Presentation       | 1      | Render passes                                                         |
| Data               | 1      | Data files                                                            |
| State Management   | 2      | Zustand stores, React Context providers                               |
| Component Patterns | 4      | Pure components, compound components, error boundaries, named effects |

## How It Works

1. Agent reads `SKILL.md` — gets the catalog index with short summaries
2. When implementing a specific block, agent reads `rules/{block-name}.md`

## Creating a New Building Block

1. Create `rules/{block-name}.md`
2. Add frontmatter with `title`, `category`, `layer`, `composedWith`
3. Include: description, constraints, and a canonical code example
4. Update the catalog table in `SKILL.md`

## Block File Structure

```markdown
---
title: Block Display Name
category: Simulation | Presentation | Data | State Management | Component Patterns
layer: sim/ | render/ | data/ | ui/ | app/
composedWith: other-block-1, other-block-2
---

## Block Display Name

Description of what this block does, when to use it, and why.

### Constraints

- Hard rules for this block type

### Example

\`\`\`tsx
// Canonical implementation example
\`\`\`
```
