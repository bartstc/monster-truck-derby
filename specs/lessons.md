# Lessons

Inbox of corrections waiting for triage. Not loaded at session start — promoted lessons live in the harness
(sensors, playbooks, principles, workflow rules). See `docs/coding-harness.md` → Learning loop.

- **Agent:** after a correction, append an entry with `Status: new`. Never edit rules, skills or docs from a lesson.
- **Dev:** run `/triage-lessons` to promote or discard. Promoted entries collapse to one line in the archive.

## Template

```markdown
## L<NNN> — <short title>

**Status:** new

**Rule:** <the rule to follow going forward>

**Why it failed:** <what caused the mistake>

**Evidence:** <file, diff, PR or correction date>
```

---

## Inbox

## L004 — No checks without a request, also when a plan names tests

**Status:** new

**Rule:** Do not run typecheck, lint, unit or E2E tests unless the dev asks in that turn. A test in a plan check is not a
request to run it.

**Why it failed:** The milestone check named tests, so I ran all checks after each change during polishing. L003 already
gave this rule.

**Evidence:** Correction on 2026-12-20, during the wreck explosion of Phase 3 milestone 1.

---

## L005 — No checks without a request, also to confirm a fix

**Status:** new

**Rule:** Do not run typecheck, lint or tests to confirm a change. Run them only when the dev asks in that turn. A
bug report allows a check that finds the cause, not checks after the fix.

**Why it failed:** After the start bug, I ran typecheck and lint after each change, as a habit. L003 and L004 already
gave this rule.

**Evidence:** Correction on 2026-12-20, during the Cyberpunk and Frost looks of Phase 5.

---

## L006 — No checks without a request, also after a golden hash approval

**Status:** new

**Rule:** Do not run typecheck, lint, prettier or tests after a change. Run them only when the dev asks in that turn.
An approval to change the golden hash is not a request to run the tests. Tell the dev that the hash needs an update.

**Why it failed:** During the Venom Strike work and the `?dummies` test match, I ran typecheck, lint and tests after
each step as a habit. L003, L004 and L005 already gave this rule.

**Evidence:** Correction on 2026-12-21, during the Toxic Venom Strike task.

---

## L007 — No checks without a request, also in long audio work

**Status:** new

**Rule:** Do not run typecheck or lint after an edit, also when a task has many small steps. Run them only when the
dev asks for full verification. A browser check of a feature is not a reason to run typecheck or lint first.

**Why it failed:** During the crash sound work, I ran `pnpm typecheck` and `eslint` after each edit as a habit. L003 to
L006 already gave this rule. The rule in CLAUDE.md §3 did not stop the habit.

**Evidence:** Correction on 2026-12-22, during the crash bench and contact scrape task.

---

## Archive

- L003 — Verification runs on demand only → promoted: `CLAUDE.md` Workflow §3
