---
schema_version: 1
id: NNN-feature-name
artifact: requirements
status: draft # draft / review / approved / implementing / done / archived
author:
created: YYYY-MM-DD
last_updated: YYYY-MM-DD
---

# [Feature Name] — Requirements

<!-- Replace [Feature Name] with a short, descriptive title. This file is the INTENT layer: what the feature must do, not how. -->

## 1. Goal & Context

<!-- REQUIRED. 2-5 sentences. What problem does this solve and why now? Link to any prior art, issues, or conversations that motivated this work. This section constrains INTENT — not approach. -->

## 2. Requirements

<!-- REQUIRED. Behavioral requirements using EARS notation: "WHEN [condition] THE SYSTEM SHALL [behavior]." Each requirement gets a stable ID (R1, R2, …) for traceability in tasks.md. Focus on observable behavior, not implementation. -->

<!-- Example:
- **R1**: WHEN the HP of a truck is less than 10% of its maximum, THE SYSTEM SHALL decrease the HP by 5 each second.
- **R2**: WHEN a burning truck reaches 0 HP, THE SYSTEM SHALL eliminate it and emit one `eliminated` event.
-->

## 3. Non-Goals / Out of Scope

<!-- REQUIRED. Explicitly list what this feature will NOT do. Prevents scope creep and stops the agent from "helpfully" adding unrequested capabilities. -->
