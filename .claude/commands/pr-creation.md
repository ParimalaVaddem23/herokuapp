---
description: "Phase 7 – Stage, commit, push and open/update the PR after review approval."
argument-hint: "TICKET"
---

Use the `pr-creation` agent to raise the pull request for ticket `$ARGUMENTS` (default `BOOK-1` if none given).

Preflight (stop and report if any fail):
1. Current branch is not main/master/develop.
2. `docs/artifacts/$ARGUMENTS/code_review.md` has no unresolved Critical or Major findings.
3. `git status --short` lists every modified, staged and untracked file.
4. Test results exist and passed. If there is no evidence, ask me before running `npx playwright test`. Never claim tests passed without evidence.
5. GitHub MCP tools are available. Fall back to `gh` only if they are absent.

Security scope: check only the files being staged and the current diff for real secrets. Exclude only an offending file, report it, and continue. Do not scan history or block on past exposures.

Steps:
1. Summarize changes by area and flag oversized or mixed-concern changes.
2. Draft a Conventional Commits title (under 72 chars, `[$ARGUMENTS]`) and fill the PR description template.
3. Show the preflight table, proposed PR, and staged/excluded files with commit messages. Ask once: `yes / edit / cancel`.
4. On `yes`, stage (no `git add -f`), commit with the Co-authored-by trailer, and `git push -u origin <branch>` (never force). Then create or update a ready-for-review (non-draft) PR via GitHub MCP (or `gh` if MCP is absent), without asking again.
5. Report `pull_request_title`, `pr_link`, branch, review rounds, test results, and next step.

Never edit source, merge, approve, or invent ticket IDs, results or reviewers.
