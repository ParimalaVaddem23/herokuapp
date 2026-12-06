---
description: "Phase 4 – Build implementation_plan.md from approved artifacts and create the feature branch."
argument-hint: "TICKET"
---

Use the `sdlc-impl-planning` agent to create the implementation plan for ticket `$ARGUMENTS` (default `BOOK-1` if none given).

Read from `docs/artifacts/$ARGUMENTS/` in this order: `design_spec.md`, `design_review.md`, `problem_spec.md`.
- If any is missing, HALT and report it.
- If the design_review.md verdict is `reject`, HALT and route back to `@sdlc-architecture`.

Steps:
1. Build the ordered file list from `design_spec.components[]` and verify paths and patterns against the codebase.
2. Compute dependencies and wave assignments (`inline` for 8 files or fewer, otherwise `waves`).
3. Map every REQ/AC to at least one file and flag unmapped requirements.
4. Assign a runnable verify command to each file and identify the baseline test command.
5. Combine the design review conditions, assumptions and edge cases into the Risks table.
6. Present the draft summary in chat and wait for `approved`.
7. Write `implementation_plan.md` using the agent's template, then validate it (or say validation was skipped).
8. Create the branch `$ARGUMENTS-<short-description>` (lowercase, hyphenated, at most 4 words) and commit only the plan.

Do not write implementation code. Stop after the branch and commit are confirmed.
