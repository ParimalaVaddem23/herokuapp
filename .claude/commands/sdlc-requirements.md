---
description: "Phase 1 – Analyze a Jira story or local requirements file, clarify gaps (max 3 rounds), and produce problem_spec.md."
argument-hint: "TICKET [optional: path to local requirements .md]"
---

Use the `sdlc-requirements` agent to run the requirements phase for ticket `$1` (default `BOOK-1` if none given).

Source:
- Local file (blank = fetch from Jira/Confluence): `$2`
- If a local file path is given, read it and do NOT call Jira/Confluence.
- Otherwise fetch the Jira story and linked Confluence pages via the fetch-jira-confluence skill (REST only, no MCP).

Steps:
1. Materialize `docs/artifacts/$1/requirements.md`. If it already exists, show it and ask whether to overwrite.
2. Silently assess the five mandatory categories: scopes/products, security, edge cases, error handling, performance.
3. Ask clarification questions only for the gaps (max 3 rounds). Do not assume or invent details.
4. Present the draft plan: Problem Statement, Requirements (P0/P1/P2 with verifiable AC), Non-Goals, Assumptions, Edge Cases, Error Handling, Security, Performance, Backward Compatibility.
5. Wait for an explicit `approved` before writing `docs/artifacts/$1/problem_spec.md`.

Stop after writing problem_spec.md and print the completion report. Do not start architecture.
