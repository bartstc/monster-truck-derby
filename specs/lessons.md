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

---

## Archive

- L003 — Verification runs on demand only → promoted: `CLAUDE.md` Workflow §3
