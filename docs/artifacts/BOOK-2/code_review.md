# Code Review: BOOK-2

## Summary
BOOK-2 adds one unauthenticated test that requests `GET /booking/{id}` with an ID derived as (highest listed ID + 1,000,000) and asserts a 404, plus an additive `BookingAPI.getNonExistingBookingId()` helper. The change meets R1 / AC1 and AC2, follows the project conventions (import from `./fixtures`, ticket-prefixed describe, AC comments, no data created so no cleanup needed), and exposes no secrets. Two Minor observations are recorded and deferred.

## Review Round
1 (initial)

## Scope
| File | Lines reviewed |
|---|---|
| tests/BOOK-2.spec.ts | 1-21 |
| tests/pom/BookingAPI.ts | 68-108 (`getAllBookings`, `getNonExistingBookingId`) |

Completeness check: all checklist rows applied to all files; sensitive-value paths traced (no token is sent or logged in either file; error text is first-line only).

## Verdict
approve — Critical: 0, Major: 0, Minor: 2

## Critical
None

## Major
None

## Minor

### m-001: No guard that `GET /booking` returned an array
- Location: tests/pom/BookingAPI.ts:100 (source of the value: tests/pom/BookingAPI.ts:75)
- Severity: Minor
- Category: Error Handling
- Issue: `getAllBookings` casts `response.json()` to `PartialBookingInfo[]` without checking. If the service returns a 200 with a non-array body, `bookings.reduce` throws a raw `TypeError` that is not wrapped by the "Precondition failed" message, so the failure is harder to attribute.
- Required change: Optional. In `getNonExistingBookingId`, check `Array.isArray(bookings)` after the try/catch and throw `Precondition failed: GET /booking did not return a list`.
- Files to change: tests/pom/BookingAPI.ts
- Verify by: `npx tsc --noEmit` is clean and `npx playwright test tests/BOOK-2.spec.ts` passes.
- User action: none

### m-002: A bare 404 cannot distinguish "booking not found" from "route not found"
- Location: tests/BOOK-2.spec.ts:19
- Severity: Minor
- Category: Test Coverage
- Issue: The test asserts only `status === 404`, as the user decided in `problem_spec.md` (sections 4 and 7). A wrong route or base URL that also returns 404 would pass. The precondition `GET /booking` succeeding reduces this risk but does not remove it. This is an accepted limitation, recorded here for visibility.
- Required change: None required. Optionally add a comment at the assertion noting the limitation, or add a body assertion if the scope decision is later revisited.
- Files to change: tests/BOOK-2.spec.ts (only if the comment is added)
- Verify by: not applicable (deferred)
- User action: none

## Prior Findings Status (re-review only)
Not applicable (round 1).

## Fix Worklist for @sdlc-review-fix
None. No Critical or Major findings are open, and both Minor findings are deferred.

| # | ID | Severity | File:Line | Required change | Files to change | Verify by | User action |
|---|---|---|---|---|---|---|---|
| - | - | - | - | None | - | - | - |

### Fix Instructions
- Order: not applicable.
- Verification to run: `npx tsc --noEmit`; `npx playwright test tests/BOOK-2.spec.ts`. Expected result: clean type-check and 1 passed.
- Out of scope: all files other than those listed under Scope.
- User-only actions to report back: None
- Carried over from earlier rounds (still open): None

## Plan / AC Conformance
| REQ / AC | Covered by | Status |
|---|---|---|
| REQ-R1 / AC1 | tests/BOOK-2.spec.ts:11-16 (ID from `getNonExistingBookingId()` sent via `getBookingRaw`) | Met |
| REQ-R1 / AC2 | tests/BOOK-2.spec.ts:19 (`toBe(404)`) | Met |

## Human Approval
- Approved by: user (reply "approved" at the gate; user confirmed 0 Critical, 0 Major, 2 Minor)
- Adjustments: none. m-001 and m-002 deferred.
