# Problem Specification: BOOK-2 - Retrieve Booking Using Non-Existing Booking ID

Source: `docs/artifacts/BOOK-2/requirements.md` (local requirements file) plus user clarification answers.
Approval status: User-approved ("approved" on redrafted plan).
Interrogation rounds used: see the completion report.

## 1. Problem Statement

The booking service exposes `GET /booking/{id}`. The suite must verify that the API handles an unknown booking ID correctly, meaning it answers `404 Not Found` and does not return a booking. Today no test covers this negative path.

## 2. Scope

- In scope: `GET /booking/{id}` only.
- A "non-existing ID" is a numeric ID that was never created.
- Out of scope: every other endpoint (`/auth`, create, update, patch, delete, list).

## 3. Requirements

### P0

**R1. A GET for a non-existing booking ID returns 404.**
- AC1: A `GET /booking/{id}` is sent, where `{id}` is a numeric ID that was never created.
- AC2: The response status code is exactly `404`.

### P1 / P2

None. The following were considered and explicitly excluded by the user:
- Body assertion for "Appropriate error response is returned" (see Error Handling).
- Edge-case coverage (see Edge Cases).
- Performance checks (see Performance).

## 4. Non-Goals

- Asserting the error response body, its content type or its message.
- Asserting that no booking details are returned beyond the 404 status.
- Testing malformed, non-numeric, negative, zero or very large IDs.
- Testing authenticated access or any other HTTP method.
- Performance, load or response-time testing.

## 5. Assumptions

Only the following, taken from the requirements and the user's answers:
- `GET /booking/{id}` does not require authentication in the existing suite, so the test sends no token.
- The Jira step links to Confluence page "Booking APIs" for the endpoint definition. The endpoint is taken to be `GET /booking/{id}` per the user's answer.
- The 404 status code is the only observable pass/fail criterion.

## 6. Edge Cases

Out of scope per the user. No edge cases are specified or required.

## 7. Error Handling

- The test checks the status code only (`404`).
- No body assertion is made for "appropriate error response".
- The "No booking details are displayed" expected result is satisfied by the 404 status check alone, per the user's decision.

## 8. Security

- `GET /booking/{id}` is called unauthenticated, with no `Cookie: token=...` header.
- No new security requirements were identified.
- No credentials are added to the test or the artifacts.

## 9. Performance

No performance goals.

## 10. Test Data and Cleanup

- The test creates no data, so no cleanup is needed.
- Open item for design: how the test picks a never-created numeric ID is not specified in the requirements. The user's definition is "a numeric ID that was never created". The design phase must choose a selection approach that satisfies this definition and document it. It must not assume the ID is absent without a basis.

## 11. Backward Compatibility

Verdict: Compatible. The change adds a test only. It adds no application code and changes no existing endpoint, fixture or contract. Any new page-object method must be additive. `getBookingRaw` already returns the raw response without throwing, and existing tests must not change.

## 12. Traceability

| Jira expected result | Spec treatment |
|---|---|
| Status Code = 404 Not Found | R1 / AC2 (verified) |
| Appropriate error response is returned | Not verified beyond 404 status (user decision) |
| No booking details are displayed | Covered by the 404 status check only (user decision) |

## 13. Mandatory Category Coverage

| Category | Status |
|---|---|
| Scopes and products | Validated: `GET /booking/{id}` only |
| Security requirements | Validated: unauthenticated |
| Edge cases | Validated: out of scope |
| Error handling | Validated: status code 404 only |
| Performance constraints | Validated: none |
