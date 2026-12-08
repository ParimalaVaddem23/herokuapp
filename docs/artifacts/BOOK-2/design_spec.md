---
artifact: design_spec
ticket: BOOK-2
title: Retrieve Booking Using Non-Existing Booking ID
version: "1.0"
status: draft
created: 2026-12-08
components: 7
new_dependencies: 0
adrs: 5
breaking_changes: NONE
---

# Design Specification - BOOK-2

## 1. Meta

| Field | Value |
|---|---|
| Ticket | BOOK-2 |
| Version | 1.0 (first pass, no design_review.md) |
| Status | draft |
| New dependencies | 0 |
| Breaking changes | NONE (additive only) |

## 2. Problem Spec Reference

Source: `docs/artifacts/BOOK-2/problem_spec.md` (user-approved).

**Problem.** `GET /booking/{id}` must answer `404 Not Found` for a numeric ID that was never created. No test covers this negative path today.

**Requirements.**
- P0 R1: GET for a non-existing booking ID returns 404.
- P1/P2: none (body assertion, edge cases and performance were excluded by the user).

**Acceptance criteria.**
- AC1: `GET /booking/{id}` is sent with a numeric ID that was never created.
- AC2: The response status is exactly 404.

**Non-goals.** Body/content-type/message assertions; malformed, negative, zero or huge IDs; authenticated access; other methods; performance.

**Scope constraints.** `GET /booking/{id}` only, unauthenticated (no Cookie header), creates no data, so no cleanup. Any POM change must be additive; existing tests unchanged.

**Open item from requirements (resolved here).** How the test picks a never-created numeric ID. See ADR-001 and FLAG-001.

## 3. Current Architecture

- **COMP-001: BookingAPI** (`tests/pom/BookingAPI.ts`). Constructor `(apiRequest, authToken?)`. Methods: `createBooking`, `getBooking` (throws unless 200), `getBookingRaw` (returns raw `APIResponse`, never throws, no auth header), `getAllBookings` (GET `/booking`, throws unless 200, returns `PartialBookingInfo[]`), `updateBooking`, `partialUpdateBooking`, `deleteBooking` (token required), `setAuthToken`.
- **COMP-002: AuthAPI** (`tests/pom/AuthAPI.ts`). Token generation from env credentials. Not needed by BOOK-2.
- **COMP-003: Fixtures** (`tests/fixtures.ts`). `apiRequest` (wraps Playwright `request`, test-scoped) and `authToken` (POST `/auth` per test that requests it). BOOK-2 requests only `apiRequest`, so no auth call is made.
- **COMP-004: Types** (`tests/interfaces/types.ts`). Includes `PartialBookingInfo { bookingid: number; url: string }`, already sufficient for this design. No new types required.
- **COMP-005: Config** (`playwright.config.ts`). `testDir ./tests`, `baseURL` from `BASE_URL`, default header `Accept: application/json`, no retries configured.
- **COMP-006: Reference spec** (`tests/BOOK-1.spec.ts`). Pattern to follow: imports from `./fixtures`, `test.describe('BOOK-n: ...')`, AC references in comments, `expect` with messages.

## 4. Architecture

**Overview.** One new spec file drives `BookingAPI`. The ID is derived from live service state (the booking list) rather than hardcoded, then fed to the existing `getBookingRaw`. The status is asserted in the spec.

```
tests/BOOK-2.spec.ts
   |  (apiRequest fixture only; no authToken)
   v
BookingAPI(apiRequest)            <- constructed WITHOUT token (unauthenticated)
   |-- getAllBookings()  --> GET /booking        --> 200 [{bookingid}, ...]
   |-- [new] ID selection helper (pure derivation from the list)
   '-- getBookingRaw(id) --> GET /booking/{id}   --> expect 404
```

**Data flow.**
1. Spec builds `BookingAPI` with `apiRequest` only.
2. Selection step lists existing IDs and derives a candidate (ADR-001).
3. `getBookingRaw(candidate)` issues the GET.
4. Spec asserts `response.status() === 404` with a descriptive message.
5. No teardown (nothing created).

**Error propagation.** If `getAllBookings` throws (non-200), the test fails at setup with its own message, which is correct: the precondition could not be established. `getBookingRaw` never throws, so a non-404 reaches the assertion and fails there with the actual status.

## 5. Components

- **COMP-007: BOOK-2 spec** (`tests/BOOK-2.spec.ts`) - **NEW**
  - Responsibility: Verify AC1/AC2.
  - Interface: one `test.describe('BOOK-2: Retrieve Booking Using Non-Existing Booking ID')` containing one test, e.g. "should return 404 for a booking ID that was never created". Comments reference AC1 and AC2.
  - Dependencies: `./fixtures` (`test`, `expect`), `./pom/BookingAPI`.
  - Integration: uses `apiRequest` fixture only. Builds `BookingAPI` with no token.

- **COMP-008: BookingAPI** (`tests/pom/BookingAPI.ts`) - **ENHANCE (additive)**
  - Responsibility: Add one method that returns a numeric ID guaranteed absent from the current booking list and above the highest ID currently present (ADR-001).
  - Interface: `getNonExistingBookingId(): Promise<number>`. Internally calls `getAllBookings()`, takes the maximum `bookingid` (treat an empty list as 0), and returns that maximum plus a fixed gap constant (ADR-002). The gap is a named private/static constant on the class, not an inline literal.
  - Error handling: propagates `getAllBookings` throw on non-200. Throws a clear error if the derived value is not a safe positive integer.
  - Existing methods unchanged.

- **COMP-001/003/004/005**: NO_CHANGE.

## 6. API Contracts

```
Endpoint: GET /booking/{id}   (system under test)
|- Request: { id: number }  path param; header Accept: application/json (from config); NO Cookie
|- Response (404): status only is asserted; body is not asserted (non-goal)
|- Response (200): would be a test failure (ID unexpectedly exists)
|- Other responses (400/401/403/500): test failure, status reported in the assertion message
|- Authentication: none
'- Validation: status === 404 exactly

Endpoint: GET /booking   (precondition only)
|- Request: none; unauthenticated
|- Response (200): PartialBookingInfo[]  ({ bookingid: number, url: string })
|- Error: non-200 -> getAllBookings throws, test fails in setup
'- Authentication: none
```

## 7. Data Models

```
Entity: PartialBookingInfo (existing, no change)
|- Type: Response
|- Required: bookingid (number), url (string)
|- Constraints: bookingid is a positive integer
'- Validation: only bookingid is consumed (max computation)

Entity: Candidate ID (internal value, no new type)
|- Type: Internal, number
|- Constraints: safe positive integer, > max(listed ids), not in listed ids
'- Validation: enforced in getNonExistingBookingId
```

No new interfaces are added to `tests/interfaces/types.ts`.

## 8. Decisions (ADRs)

**ADR-001: How to choose a never-created numeric ID**
- Decision: Query `GET /booking`, take the highest listed ID, and use a value above it by a fixed gap. The ID is derived from observed service state.
- Rationale: The problem spec forbids assuming absence without a basis. The list proves the candidate is not currently present, and being above the maximum on an auto-incrementing store makes "never created" overwhelmingly likely (a deleted ID is always at or below the historical maximum, and is not reused above it). Uses only existing endpoints and creates no data.
- Alternatives:
  - A: Hardcoded constant (e.g. a large literal). Rejected: no basis, may exist on a shared service.
  - B: Create then delete a booking, then GET its ID. Rejected: ID was created, violating the definition; also creates data and needs auth and cleanup, contradicting the spec.
  - C: Random large number. Rejected: non-deterministic failures, no basis for absence.
  - D: Max+1. Rejected: the very next ID can be created by a concurrent client between list and GET (see ADR-002).
- Trade-offs: Adds one extra GET; relies on sequential ID assignment (FLAG-001). Gains determinism and a documented basis.
- Status: ACCEPTED

**ADR-002: Gap above the maximum**
- Decision: Use a large fixed gap held in a named constant (recommended 1,000,000) added to the max.
- Rationale: Max+1 races with concurrent creators on a shared remote service. A large gap makes collision effectively impossible while staying well below `Number.MAX_SAFE_INTEGER`, and the value remains a valid numeric ID (unlike negative/zero/huge, which are non-goals).
- Alternatives: gap 1 (race-prone); gap 100 (could be reached on a busy shared service); random gap (non-deterministic).
- Trade-offs: Slightly less "natural" ID. Does not stray into the excluded "very large ID" edge case because it stays within normal integer range.
- Status: ACCEPTED

**ADR-003: Where the selection logic lives**
- Decision: In `BookingAPI` as an additive method (COMP-008).
- Rationale: CLAUDE.md puts endpoint logic in page objects; reusable by future negative tests (update/delete on missing ID).
- Alternatives: helper inside `BOOK-2.spec.ts` (simpler, not reusable, but zero POM change); new utility file (extra layer outside the three-layer architecture).
- Trade-offs: Small POM growth vs. reuse. Additive, so backward compatible.
- Status: ACCEPTED

**ADR-004: Use `getBookingRaw` and assert status in the spec**
- Decision: Call existing `getBookingRaw`; assert `status() === 404` with `expect`.
- Rationale: `getBooking` throws on non-200, which would turn the expected 404 into an exception and hide the actual status checks. Raw response keeps the assertion explicit and the failure message informative.
- Alternatives: `try/catch` around `getBooking` and parse the message (brittle); new `expectNotFound` POM method (needless API surface).
- Trade-offs: Assertion lives in the spec. None significant.
- Status: ACCEPTED

**ADR-005: Unauthenticated call, no `authToken` fixture**
- Decision: Do not request `authToken`; construct `BookingAPI(apiRequest)`.
- Rationale: Spec requires an unauthenticated GET. Not requesting the fixture avoids a needless `/auth` call and keeps credentials out of the test.
- Alternatives: request `authToken` and ignore it (extra call, would require valid creds to run); omit credentials via a separate context (unnecessary, `getBookingRaw` already sends no Cookie).
- Trade-offs: None.
- Status: ACCEPTED

## 9. Implementation Guidelines

**Build order.**
1. Add `getNonExistingBookingId` and its gap constant to `tests/pom/BookingAPI.ts` (additive, placed after `getAllBookings`, with a JSDoc block stating the basis from ADR-001).
2. Create `tests/BOOK-2.spec.ts`.
3. Run `npx playwright test tests/BOOK-2.spec.ts`, then `npx tsc --noEmit`. Re-run `tests/BOOK-1.spec.ts` as a regression check.

**File structure.**
```
tests/
  pom/BookingAPI.ts      (ENHANCE: one additive method)
  BOOK-2.spec.ts         (NEW)
  (all other files unchanged)
```

**Naming.** Spec `BOOK-2.spec.ts`; describe title prefixed `BOOK-2:`; method `getNonExistingBookingId` camelCase; constant in UPPER_SNAKE_CASE.

**Spec rules.** Import `test`, `expect` from `./fixtures` (hook blocks `@playwright/test`). Use an `expect` message that includes the candidate ID and actual status. Do not log whole error objects. No `createBooking`, so no `finally` required (the cleanup hook only flags specs calling `createBooking`). Do not log tokens (none exist here).

**Error handling.** POM throws on non-200 from the list and on an invalid derived ID. The spec does not swallow errors.

**Code review checkpoints.**
- Test uses a derived ID, no hardcoded literal ID in the spec.
- Only `status()` is asserted (body assertions are a non-goal).
- No token or Cookie sent; `authToken` fixture not requested.
- Change to `BookingAPI` is additive; existing signatures untouched.
- No data created; no cleanup code.
- `npx tsc --noEmit` clean.

## 10. Test Strategy

- **Unit targets:** None (no unit framework; the project is API-only). The selection logic is a simple derivation exercised by the E2E test.
- **Integration targets:** `getAllBookings` -> `getNonExistingBookingId` -> `getBookingRaw` against the real service.
- **E2E scenario:** As an API consumer, when I request a booking whose ID was never created, I receive 404 Not Found.
- **Mocking:** None; tests target the real service per project convention.
- **Coverage:** R1/AC1/AC2 fully covered by one test (100% of in-scope requirements). The project has no code-coverage tooling, so the >=80% business-logic target is met by requirement coverage.
- **Regression:** BOOK-1 and `createbooking.spec.ts` must still pass.
- **Flakiness:** Fully deterministic except for the race and sequential-ID assumptions in FLAG-001.

## 11. Security Considerations

```
Concern: Credential exposure in logs/artifacts
|- Mitigation: Unauthenticated test; authToken fixture not requested; no Cookie sent
|- OWASP Category: A02:2021 - Cryptographic Failures (sensitive data exposure)
'- Status: MITIGATED

Concern: Unauthenticated access to booking data
|- Mitigation: Test asserts the service denies retrieval of a missing resource (404); it does not test access control (out of scope)
|- OWASP Category: A01:2021 - Broken Access Control
'- Status: MITIGATED (scope-limited)

Concern: Handling of external input (ID in URL path)
|- Mitigation: ID is a service-derived safe integer, never user-supplied or string-built from input
|- OWASP Category: A03:2021 - Injection
'- Status: MITIGATED

Concern: PII in test data
|- Mitigation: No bookings are created; the list response is read only for numeric IDs, and nothing from it (names, URLs) is logged
|- OWASP Category: A04:2021 - Insecure Design (data minimization)
'- Status: MITIGATED

Concern: Rate limiting / load on the shared service
|- Mitigation: Two lightweight GETs per run; no loops or retries
|- OWASP Category: A04:2021 - Insecure Design
'- Status: MITIGATED
```

## 12. Flags

```
FLAG-001: Sequential-ID assumption
|- Type: ambiguity
|- Description: "Never created" cannot be proven from the API alone. The design infers it from the booking list plus the assumption that IDs are auto-incremented. The Confluence "Booking APIs" page was not available to this design.
|- Impact: If the service assigns non-sequential IDs, the candidate could theoretically have existed historically. A 200 result would then be a false failure.
|- Resolution: Accept the residual risk (documented), or confirm sequential ID assignment from the Booking APIs page.

FLAG-002: GET /booking list availability
|- Type: missing_requirement
|- Description: The design depends on `GET /booking` being unauthenticated and returning all IDs; the problem spec lists only `GET /booking/{id}` in scope.
|- Impact: This is a precondition read, not a tested behaviour. If the list is filtered/paginated, max may be underestimated, but the 1,000,000 gap mitigates this.
|- Resolution: Reviewer to confirm that using the list endpoint as a precondition is acceptable under "In scope: GET /booking/{id} only".
```

## 13. Backward Compatibility

Verdict: Compatible. Changes are one additive method in `BookingAPI` and one new spec. No signature, fixture, type, or config changes. Blast radius: none for BOOK-1 and `createbooking.spec.ts`.

## 14. Requirement Traceability

| Req | Design element |
|---|---|
| R1 / AC1 | COMP-008 ID derivation (ADR-001/002), COMP-007 request |
| R1 / AC2 | COMP-007 status assertion via `getBookingRaw` (ADR-004) |
| Unauthenticated (Sec. 8) | ADR-005 |
| No cleanup (Sec. 10) | No creation, no `finally` |
