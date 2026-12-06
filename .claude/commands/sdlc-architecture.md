---
description: "Phase 2 – Produce design_spec.md from problem_spec.md."
argument-hint: "TICKET [optional: codebase path for retroactive mode]"
---

Use the `sdlc-architecture` agent to run the architecture phase for ticket `$1` (default `BOOK-1` if none given).

Inputs:
- Required: `docs/artifacts/$1/problem_spec.md`. If missing, HALT and report the missing artifact.
- Optional codebase path to analyze (blank = pure design): `$2`
- Optional design review feedback: if `docs/artifacts/$1/design_review.md` exists with verdict `reject`, treat it as feedback and address every blocking issue.

Produce `docs/artifacts/$1/design_spec.md`.
- Include a `## Meta` section with `codebase_analyzed` (true/false) and `codebase_location` when applicable, because the design-review agent reads these.
- Cover components (`COMP-###`), data flow, API contracts, technology decisions with rationale, testing strategy, and implementation guidelines.
- Trace every REQ/AC from problem_spec.md to a component.

Do not write implementation code. Stop after the artifact and report.
