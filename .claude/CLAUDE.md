# Project Instructions

Playwright (TypeScript) **API test suite** for a restful-booker style booking service (`/auth`, `/booking`). There is no application code and no browser UI testing: tests call the HTTP API through Playwright's `APIRequestContext`. Tickets are tracked in Jira with `BOOK-<n>` keys.

## Prerequisites

- Node.js (LTS) and npm
- Access to the target booking service and a valid username/password for `/auth`

## Setup

```
npm install
cp .env.example .env     # on Windows PowerShell: Copy-Item .env.example .env
```

Fill in `.env` (it is gitignored, never commit it):

| Variable        | Purpose                                  |
| --------------- | ---------------------------------------- |
| `BASE_URL`      | Root URL of the booking service          |
| `AUTH_USERNAME` | Credentials used by the `authToken` fixture |
| `AUTH_PASSWORD` | Credentials used by the `authToken` fixture |
| `ENV`           | Environment label                        |

`playwright.config.ts` loads `.env` through `dotenv`, sets `baseURL` from `BASE_URL` and adds the default header `Accept: application/json`. Tests therefore use relative paths such as `/booking`.

## Running tests

`package.json` defines no scripts; use `npx` directly.

```
npx playwright test                               # all tests (list + html reporters)
npx playwright test tests/BOOK-1.spec.ts          # one file
npx playwright test -g "should retrieve booking"  # one test by title
npx playwright show-report                        # open the HTML report
npx tsc --noEmit                                  # type-check (strict mode; the only "lint")
```

No linter or formatter is configured. Run the type-check before committing.

> Tests hit a real remote service, so they create real data. Every test must clean up after itself.

## Project layout

```
tests/
  fixtures.ts          Extended `test` with `apiRequest` and `authToken` fixtures
  pom/                 API page objects: BookingAPI, AuthAPI
  interfaces/types.ts  Request/response types shared by fixtures and page objects
  BOOK-<n>.spec.ts     Specs, one per ticket
playwright.config.ts   Playwright + dotenv configuration
.env.example           Template for local environment variables
docs/artifacts/<TICKET>/   SDLC pipeline artifacts (specs, plans, reviews)
.claude/               Agents, commands and skills for the SDLC pipeline
```

## Test architecture

Keep new tests within these three layers:

1. **Fixtures** (`tests/fixtures.ts`): `apiRequest` is the base request context. `authToken` POSTs `/auth` with the env credentials before each test that requests it and throws if that fails.
2. **Page objects** (`tests/pom/`): classes that wrap endpoints and take `APIRequestContext` in the constructor.
3. **Types** (`tests/interfaces/types.ts`): request/response types used by both of the layers above.

## Conventions

- Import `test` and `expect` from `./fixtures`, **not** from `@playwright/test`.
- `BookingAPI` methods **throw on an unexpected status** (200 for create/get/update/patch, 201 for delete), so a resolved call is itself an assertion.
- For negative cases (for example 404) use `getBookingRaw`, which returns the raw `APIResponse` without throwing.
- Authenticated calls (`updateBooking`, `partialUpdateBooking`, `deleteBooking`) send the token as `Cookie: token=<authToken>` and throw if no token was supplied. Use `new BookingAPI(apiRequest, authToken)` or call `setAuthToken`.
- Tests that create bookings delete them in a `finally` block. Downgrade cleanup failures to `console.warn` and log **only the first line** of the error, because Playwright's call log includes the Cookie token.
- Name spec files after the ticket (`BOOK-1.spec.ts`), prefix `test.describe` titles with the ticket key and reference acceptance criteria in comments (AC2, AC3, ...).
- TypeScript runs in strict mode. Don't commit `.env` or any credentials.

## Adding a new test

1. Read the ticket's acceptance criteria (or `docs/artifacts/<TICKET>/problem_spec.md` if it exists).
2. Add any missing endpoint wrapper to a page object in `tests/pom/` and any new types to `tests/interfaces/types.ts`.
3. Create `tests/<TICKET>.spec.ts` importing from `./fixtures`, with a `test.describe('<TICKET> ...')` block.
4. Create bookings through `BookingAPI`, assert on the responses, and delete them in `finally`.
5. Run the spec, then `npx tsc --noEmit`.

## Git workflow

- Work on a feature branch named `<TICKET>-<short-description>`; never commit or raise a PR from `main`, `master` or `develop`.
- Use Conventional Commits: `<type>(<scope>): <summary> [<TICKET>]`, title under 72 characters, e.g. `docs(BOOK-1): add SDLC artifacts and agent updates`. Use separate commits for unrelated concerns (`test:`, `docs:`, `chore:`).
- Never stage files excluded by `.gitignore` (no `git add -f`) and never commit secrets.
- Open the pull request after code review is approved. Staging, committing and pushing need explicit human approval (the `pr-creation` agent asks for it).

## Hooks

Claude Code hooks are configured in `.claude/settings.json` and implemented as Node scripts in `.claude/hooks/` (shared helpers in `_lib.mjs`). Personal overrides go in `.claude/settings.local.json` (gitignored).

| Event | Script | What it does |
| ----- | ------ | ------------ |
| `SessionStart` | `session-start.mjs` | Reports the git branch (warns on `main`/`master`/`develop`) and whether `.env` has the required variables (names only, never values) |
| `PreToolUse` | `secret-guard.mjs` | Blocks Claude from reading or editing `.env*` (except `.env.example`) and `.vscode/atlassian-api.local.json`. Does not affect running tests: `dotenv` reads `.env` inside the Node process |
| `PreToolUse` | `git-guard.mjs` | Blocks commit/push on `main`/`master`/`develop`, `--no-verify`, force-push and `git add -f`. Warns when a commit title is not `<type>(<scope>): <summary> [BOOK-n]` or is 72+ characters |
| `PreToolUse` | `spec-conventions.mjs` | In `tests/*.spec.ts`, blocks imports from `@playwright/test` and logging a whole error object |
| `PostToolUse` | `typecheck.mjs` | Runs `npx tsc --noEmit` after edits to `tests/**/*.ts` or `playwright.config.ts` and reports errors |
| `PostToolUse` | `cleanup-check.mjs` | Flags a `tests/BOOK-*.spec.ts` that calls `createBooking` without a `finally` that calls `deleteBooking` |
| `Stop` | `stop-typecheck.mjs` | If TypeScript changed this session, re-runs `tsc` and keeps Claude working until it passes (once per turn, to avoid loops) |

The type-check hooks call `node_modules/typescript/bin/tsc` directly and silently skip if `typescript` is not installed (`npx tsc` would otherwise fetch an unrelated stub package).

The full Playwright suite is deliberately not run from a hook: it hits a real remote service and creates real data.

## SDLC agent pipeline (optional)

Most work arrives through a Jira-ticket pipeline defined in `.claude/agents/*.agent.md`, with matching slash commands in `.claude/commands/` and skills in `.claude/skills/`. `@sdlc <TICKET>` runs seven phases, each handled by one specialist agent:

1. Requirements → `problem_spec.md`
2. Architecture → `design_spec.md`
3. Design review → `design_review.md`
4. Implementation planning → `implementation_plan.md`
5. Implementation → code, tests and `impl_manifest.md`
6. Code review → `code_review.md` (loops with review-fix, max 3 rounds)
7. PR creation

Notes:

- Artifacts live in `docs/artifacts/<TICKET>/`. Orchestrator progress is checkpointed in `.vscode/sdlc-checkpoints/<TICKET>/pipeline_state.json`.
- The orchestrator never writes code or runs git; each specialist agent does its own phase.
- Phases 1, 4, 6 and PR staging each need a human approval; the orchestrator relays these to you and never answers for you.
- Implementation commits locally on the feature branch. Only `pr-creation` pushes.
- Jira and Confluence content is fetched by the `fetch-jira-story` and `fetch-jira-confluence` skills. Copy `.vscode/atlassian-api.local.example.json` to `atlassian-api.local.json` (gitignored) and add your Atlassian credentials.
