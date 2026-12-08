# Implementation Manifest: BOOK-2

## Summary
Added one unauthenticated test that sends `GET /booking/{id}` with an ID derived as (highest listed ID + 1,000,000) and asserts the status is exactly 404. The ID derivation is an additive `BookingAPI.getNonExistingBookingId()` method.

## Branch
BOOK-2-non-existing-booking-id (base: claude-hooks-setup)

## Files
| File | Action (new/modify) | Component | Step |
|---|---|---|---|
| tests/pom/BookingAPI.ts | modify | COMP-008 | 1 |
| tests/BOOK-2.spec.ts | new | COMP-007 | 2 |
| docs/artifacts/BOOK-2/implementation_plan.md | modify (checkboxes only) | n/a | hardening |

## Commits
| SHA | Message |
|---|---|
| dea757c | feat(pom): add getNonExistingBookingId to BookingAPI [BOOK-2] |
| 89de02e | test(BOOK-2): verify 404 for a non-existing booking ID [BOOK-2] |
| 6162ece | docs(BOOK-2): tick hardening and post-implementation checklist [BOOK-2] |
| (this commit) | docs(BOOK-2): add implementation manifest [BOOK-2] |

## Acceptance Criteria Coverage
| REQ / AC | Test / assertion | Result |
|---|---|---|
| REQ-R1 / AC1 | BOOK-2.spec.ts: ID from `getNonExistingBookingId()` (max + ID_GAP) is sent via `getBookingRaw` | Pass |
| REQ-R1 / AC2 | `expect(response.status(), ...).toBe(404)` | Pass |

## Design Review Conditions
| Condition | Resolution |
|---|---|
| 1. ADR-001 rationale | JSDoc credits the gap and words the claim "absent now and far above any ID plausibly issued". design_spec.md not edited. |
| 2. FLAG-002 precondition | JSDoc states `GET /booking` is a read-only precondition. A list failure throws "Precondition failed: GET /booking ..." (first line only). The spec wraps the call in `test.step` so it is attributable in reports. |
| 3. "Pure derivation" label | JSDoc states the method performs I/O. |
| 4. Confirm 404 for max + gap | Observed 404 on the first run with `ID_GAP = 1_000_000`. No lowering needed. |
| 5. Optional items | Reuse by future tests not claimed. design_spec.md `components: 7` vs 8 in body left unedited. |

## Test Results
- Baseline: `BOOK-1.spec.ts` + `createbooking.spec.ts`: 1 passed / 0 failed (createbooking.spec.ts is an empty file, 0 tests). `tsc --noEmit`: clean.
- Final: BOOK-1 + createbooking + BOOK-2: 2 passed / 0 failed. `tsc --noEmit`: clean.
- Commands run: `npx playwright test tests/BOOK-1.spec.ts tests/createbooking.spec.ts`; `npx playwright test tests/BOOK-2.spec.ts`; combined run of all three; `node_modules/typescript/bin/tsc --noEmit`.

## Hardening Tasks
All items ticked in implementation_plan.md. Controller, null-fallback, API-doc, map, data-access and centralized-exception items are N/A (test-only project, no such code). Applied: safe-positive-integer validation of the derived ID, error naming `GET /booking`, first-line-only error text, no PII logged.

## Deviations from Plan
None. Notes: the sequential-ID assumption is recorded in a comment in the spec and in the method JSDoc. The one-line hook type-check error seen mid-edit was transient (constant added in the following edit).
