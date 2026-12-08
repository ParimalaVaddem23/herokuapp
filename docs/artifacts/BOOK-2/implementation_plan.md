# Implementation Plan: BOOK-2

## Pipeline Context

- **Ticket:** BOOK-2
- **Mode:** gated (standard Claude Code SDLC)
- **Pipeline state:** .vscode/sdlc-checkpoints/BOOK-2/pipeline_state.json
- **Artifacts:** docs/artifacts/BOOK-2/ (problem_spec.md, design_spec.md, design_review.md)
- **Branch:** BOOK-2-non-existing-booking-id (based on claude-hooks-setup)

## Problem Summary

`GET /booking/{id}` must answer `404 Not Found` for a numeric ID that was never created. No test covers this negative path today. The suite gains one unauthenticated test that derives a non-existing ID from live service state and asserts the status is exactly 404.

## Key Requirements & Constraints

| ID | Priority | Description |
|---|---|---|
| REQ-R1 | P0 | A GET for a non-existing booking ID returns 404 |
| AC1 | P0 | `GET /booking/{id}` is sent with a numeric ID that was never created |
| AC2 | P0 | The response status code is exactly 404 |

**Constraints:**
- Scope is `GET /booking/{id}` only, called unauthenticated (no `Cookie: token=...`, `authToken` fixture not requested).
- The test creates no data, so it has no cleanup and no `finally` block.
- The ID must have a documented basis. It must not be hardcoded or assumed absent.
- Any `BookingAPI` change must be additive. Existing signatures and tests stay unchanged.
- Import `test` and `expect` from `./fixtures`, not `@playwright/test`. Do not log whole error objects or tokens.
- TypeScript strict mode. `npx tsc --noEmit` must be clean.

**Non-Goals:** body, content-type or message assertions; malformed, non-numeric, negative, zero or huge IDs; authenticated access; other HTTP methods; performance or load testing.

## Architecture Summary

- One new spec drives `BookingAPI`, built with `apiRequest` only (no token).
- ADR-001/002: the ID comes from `GET /booking`. Take the highest `bookingid` (0 for an empty list) and add `ID_GAP = 1_000_000`, a named constant on the class. This is the gap-based approach, not max+1, which races with concurrent creators.
- ADR-003: the derivation lives in `BookingAPI` as an additive method (COMP-008).
- ADR-004: use `getBookingRaw`, which never throws, so a non-404 reaches the assertion with its actual status.
- ADR-005: no `authToken` fixture, so no `/auth` call.

Data flow: spec -> `BookingAPI(apiRequest)` -> `getNonExistingBookingId()` (calls `getAllBookings()` -> `GET /booking`) -> `getBookingRaw(id)` -> `GET /booking/{id}` -> `expect(status).toBe(404)`.

Note: `getNonExistingBookingId()` performs I/O. It is not a pure derivation, despite the diagram label in design_spec.md.

## Design Review Conditions

Verdict: approve_with_concerns (score 78/100, 0 blocking). How the plan addresses each concern:

| # | Concern | Handling in this plan |
|---|---|---|
| 1 | ADR-001 wrongly credits a "historical maximum" argument | JSDoc on the new method credits the 1,000,000 gap. It words the claim as "absent now and far above any ID plausibly issued", not "never created". Do not edit design_spec.md. |
| 2 | FLAG-002: list endpoint is a precondition, and a setup failure must be attributable | `GET /booking` is a read-only precondition, not tested behaviour (ruling recorded here and in the JSDoc). A failed list call throws an error that names `GET /booking`. |
| 3 | Diagram says "pure derivation" but COMP-008 makes a network call | The method JSDoc states it performs I/O. No code split is required. |
| 4 | Confirm the service returns 404, not 400 or 500, for max + gap | Run the new spec once. If the status is not 404, lower `ID_GAP` to 100000, then to 10000, and re-run. |
| 5 | Optional: soften the ADR-003 reuse claim; fix the frontmatter component count | See the spec discrepancy below. Reuse by future tests is not claimed as fact. |

**design_spec.md discrepancy (recorded, not edited):** the frontmatter says `components: 7`, but the body defines 8 components (COMP-001 to COMP-008). This plan follows the body. design_spec.md is not modified.

Also accepted: a transient 5xx on the list call fails the test (no retries are configured). FLAG-001 (sequential-ID assumption) is a documented residual risk of negligible likelihood.

## Pre-Implementation Baseline

Run before any change and record pass/fail counts:

- `npx playwright test tests/BOOK-1.spec.ts tests/createbooking.spec.ts`
- `npx tsc --noEmit`

## Implementation Steps

### Execution Mode: inline

2 files, 2 waves. The count is under the 8-file threshold, so the work runs inline in dependency order. The spec depends on the page-object method.

### Step 1: tests/pom/BookingAPI.ts (modify) [COMP-008]

- **Purpose:** Add `getNonExistingBookingId(): Promise<number>` and a named gap constant.
- **Dependencies:** none (uses the existing `getAllBookings` and `PartialBookingInfo`).
- **Key notes:**
  - Add `ID_GAP = 1_000_000` as a named private static constant on the class (UPPER_SNAKE_CASE), not an inline literal.
  - Place the method after `getAllBookings`, with a JSDoc block stating the ADR-001 basis, that it does I/O, and that `GET /booking` is a read-only precondition.
  - Call `getAllBookings()`. Take the max `bookingid` (0 if the list is empty) and return max + `ID_GAP`.
  - If the list call fails, throw an error whose message names `GET /booking` (wrap the `getAllBookings` failure so attribution is clear). Log or include only the first line of the original error message, never the whole error object.
  - Throw a clear error if the result is not a safe positive integer (`Number.isSafeInteger(id) && id > 0`).
  - Additive only: do not change existing method signatures or behaviour. No new types are needed.
  - If the first run is not 404, lower `ID_GAP` to 100000, then 10000.
- **Acceptance criteria:** REQ-R1, AC1 (a justified, never-created ID).
- **Verify:** `npx tsc --noEmit`, then `npx playwright test tests/BOOK-1.spec.ts` (regression: the existing POM still works).

### Step 2: tests/BOOK-2.spec.ts (new) [COMP-007]

- **Purpose:** One test verifying that a non-existing booking ID returns 404.
- **Dependencies:** COMP-008 (Step 1), `./fixtures`.
- **Key notes:**
  - `import { test, expect } from './fixtures'` and `import { BookingAPI } from './pom/BookingAPI'`.
  - `test.describe('BOOK-2: Retrieve Booking Using Non-Existing Booking ID', ...)` with one test, for example "should return 404 for a booking ID that was never created". Reference AC1 and AC2 in comments.
  - Request only the `apiRequest` fixture. Build `new BookingAPI(apiRequest)` without a token.
  - `const id = await bookingApi.getNonExistingBookingId()`, then `const response = await bookingApi.getBookingRaw(id)`.
  - Assert `expect(response.status(), \`GET /booking/${id} returned ${response.status()}, expected 404\`).toBe(404)`. The message includes the ID and the actual status.
  - No hardcoded ID, no `createBooking`, no `finally`, no body assertion, no logging of response bodies or errors.
- **Acceptance criteria:** REQ-R1, AC1, AC2.
- **Verify:** `npx playwright test tests/BOOK-2.spec.ts`

## Wave Plan

| Wave | Files | Deps satisfied | Test command |
|---|---|---|---|
| 1 | tests/pom/BookingAPI.ts | none | `npx tsc --noEmit` |
| 2 | tests/BOOK-2.spec.ts | Wave 1 | `npx playwright test tests/BOOK-2.spec.ts` |

Final verification after both waves:
1. `npx playwright test tests/BOOK-2.spec.ts` (confirm 404 for max + gap)
2. `npx tsc --noEmit`
3. `npx playwright test tests/BOOK-1.spec.ts tests/createbooking.spec.ts` (regression against baseline)

## Requirement-to-File Mapping

| Requirement | Files |
|---|---|
| REQ-R1 / AC1 (non-existing ID is sent) | tests/pom/BookingAPI.ts, tests/BOOK-2.spec.ts |
| REQ-R1 / AC2 (status exactly 404) | tests/BOOK-2.spec.ts |

No requirement is unmapped.

## Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Service returns 400 or 500, not 404, for max + 1,000,000 | False failure | Run once. If not 404, lower `ID_GAP` to 100000, then 10000. |
| IDs are not sequential (FLAG-001), so the candidate once existed | Spurious 200 | The gap makes this negligible. The claim is worded "absent now and far above any ID plausibly issued". |
| `GET /booking` is filtered, paginated or needs auth (FLAG-002) | Setup failure, or max underestimated | The gap covers an underestimate. The setup error names `GET /booking` so it is not read as a 404 regression. |
| Concurrent client reaches max + gap between list and GET | Spurious 200 | The gap makes this effectively impossible. |
| Transient 5xx on the list call | Test fails in setup | Accepted. No retries are configured. The failure message names the list call. |
| Shared fixtures or POM regression | Breaks BOOK-1 or createbooking | The change is additive. The regression run compares against the baseline. |
| Credential leakage in logs | Token exposure | No token is used. The error handling logs the first line only. |
| design_spec.md frontmatter says 7 components, body defines 8 | Documentation inconsistency | Recorded here. design_spec.md is not edited. |

## Edge Cases (from problem_spec)

| ID | Scenario | Expected behavior |
|---|---|---|
| EC-001 | Edge cases (malformed, non-numeric, negative, zero or huge IDs) | Out of scope per the user. Not tested. |
| EC-002 | Empty booking list (design handling) | Max is treated as 0, so the candidate is `ID_GAP`. |

## Non-Functional Hardening Tasks

### Controller / API Boundary
- [ ] N/A at implementation time: test-only project with no controllers (mark with justification)
- [ ] All new response fields: null fallback defined (N/A: no new response fields)
- [ ] API documentation annotations (N/A: no application code)

### Service Layer
- [ ] Every map lookup: explicit null handling (N/A: no maps)
- [ ] Every data-anomaly handler: WARN-level log with context (N/A: none)
- [ ] Derived ID validated as a safe positive integer, with a descriptive error (applies)

### Data Access / Query Layer
- [ ] N/A: no queries or SQL. The list call is an HTTP GET.

### Exception Handling
- [ ] The list-call failure names `GET /booking`, and the invalid-ID error includes the triggering value (applies)
- [ ] Custom exceptions in a centralized handler (N/A: none added)

### Logging / Observability
- [ ] No INFO+ logs emit names, emails or other PII. Nothing from the list response is logged except numeric IDs (applies)
- [ ] Any swallowed or wrapped error keeps its first line only, never the whole error object (applies)

### API Contract Documentation
- [ ] N/A: no application API docs. The JSDoc on `getNonExistingBookingId` documents the contract (applies).

## Post-Implementation Checklist

- [ ] New spec passes and the service returned 404 (ID_GAP lowered only if needed)
- [ ] `npx tsc --noEmit` is clean
- [ ] BOOK-1 and createbooking specs pass with no regression from baseline
- [ ] No hardcoded ID, no data created, no token or Cookie sent
- [ ] `impl_manifest.md` written with accurate file lists
- [ ] Health-check endpoints verified (N/A: test-only project)
- [ ] All Non-Functional Hardening Tasks completed or marked N/A with a one-line justification

## Pipeline Continuation

After implementation completes, the `@sdlc` orchestrator continues through:

- Phase 5: Implementation
- Phase 6: Code Review (`@code-review`); findings loop to `@sdlc-review-fix`, then re-review
- Phase 7: PR Creation (`@pr-creation`)

**Do not skip phases 6-7.**

Resume: `@sdlc resume BOOK-2`
