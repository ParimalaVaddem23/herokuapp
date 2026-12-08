# Design Review: BOOK-2 - Retrieve Booking Using Non-Existing Booking ID

## Meta

| Field | Value |
|---|---|
| Ticket | BOOK-2 |
| Artifact reviewed | `docs/artifacts/BOOK-2/design_spec.md` v1.0 (draft) |
| Reference | `docs/artifacts/BOOK-2/problem_spec.md` |
| Reviewer | Design review critic |
| Review date | 2026-12-08 |
| Mode | A (Pure Design). The spec has no `codebase_analyzed` field. |
| Iteration | 1 (no prior review) |

Mode A note: I made one light existence check only. `getBookingRaw`, `getAllBookings` and `PartialBookingInfo` exist in `tests/`, so the design does not rely on ghost components.

## Summary

Verdict: **approve_with_concerns**. The design is small, additive and satisfies R1/AC1/AC2. It uses the existing `getBookingRaw` so a 404 does not throw. It makes no authenticated call and creates no data, so it needs no cleanup. It also answers the problem spec's open item by deriving the ID from observed state, not guessing. Both flags are acceptable with mitigations. FLAG-001 is a low residual risk, but the spec overstates the strength of its basis and should say so plainly. FLAG-002 is a scope-wording tension, not a technical defect. I rule that a read-only precondition call is acceptable. The spec should record that ruling and decide what happens when the precondition fails. There are no blocking issues.

## Findings

### Flag Rulings

**FLAG-001 (never-created ID inferred from sequential assignment): ACCEPT with documentation.**
- Issue: The design cannot prove "never created" through the API. The proof rests on two things. First, the candidate is absent from the current list. Second, the store is assumed to assign IDs sequentially.
- Why it matters: The problem spec says the test "must not assume the ID is absent without a basis". The basis here is real but partial.
- How strong the mitigation is: The candidate is `max + 1,000,000`. A false failure (a 200) would need all of these:
  - IDs are non-sequential.
  - The service has historically issued an ID about a million above today's maximum.
  - That booking is now deleted.
  
  That is not credible for a booking service. The residual risk is negligible. Even if IDs were non-sequential, a never-used ID would still return 404, so the assertion stays valid.
- Flaw in the reasoning: ADR-001 says "a deleted ID is always at or below the historical maximum". The design uses the **current** list maximum, which can be below the historical maximum if the newest bookings were deleted. The 1,000,000 gap is what protects the test, not the sequential-ID argument. ADR-001 should say that. It should not rely on a claim it does not actually use.
- Action:
  - (a) Reword the ADR-001 rationale to credit the gap, not the "historical maximum" argument.
  - (b) State the claim as "not present now, and far beyond any ID plausibly issued". Do not state it as "never created".
  - (c) Optionally confirm sequential assignment from the Confluence "Booking APIs" page. This is not required to proceed.

**FLAG-002 (dependency on `GET /booking`): ACCEPT as a precondition read, with changes.**
- Issue: The problem spec scopes only `GET /booking/{id}`. It also lists the list endpoint as out of scope. The design calls `GET /booking` in setup.
- Ruling: Scope says what behaviour is **tested**. This design asserts nothing about the list. It reads it to satisfy the problem spec's own mandate (a justified ID). The traceability table supports this reading: "out of scope" covers verification, not use. I accept it.
- Residual concerns:
  1. **Failure attribution.** If the list endpoint breaks, BOOK-2 fails with a setup error that has nothing to do with 404 handling. The spec says this is "correct" (section 4). That is defensible, but it makes BOOK-2 depend on a second endpoint that has its own failure modes. The spec should require that the setup failure message names the list call. This keeps the failure from being read as a 404 regression.
  2. **Unauthenticated list assumption.** `getAllBookings` is assumed to work with no token. The spec's own current-architecture section says it does. If that changes, the test breaks for an unrelated reason.
  3. **Paginated or filtered list.** The gap already mitigates this. The mitigation is real and I agree with the spec.
- Action: Add one sentence to the problem/design traceability that the list endpoint is a precondition and is not under test. The problem spec is user-approved, so I am not asking for a change there. A note in the design spec is enough.

### Architectural Review

1. **Diagram and component disagree (medium).** The diagram labels the new step "[new] ID selection helper (pure derivation from the list)". COMP-008 puts a network call (`getAllBookings`) inside `getNonExistingBookingId`. So the method is not pure.
   - Why it matters: a pure function could be reasoned about on its own. A method that mixes I/O and derivation cannot.
   - Action: Either fix the diagram wording, or split the method into the I/O call and a small pure derivation of `max + gap`. A split is optional given the project's lack of a unit framework.
2. **Error propagation is clear and correct.** The setup failure and the assertion failure are separate. The raw response keeps the actual status visible.
3. **Layering is respected.** The design uses the three layers from CLAUDE.md and adds no new layer.

### Assumption Challenges

| Assumption | Valid? | If it breaks | Mitigation in spec |
|---|---|---|---|
| IDs are assigned sequentially | Probably | Candidate could theoretically have existed | 1,000,000 gap (adequate) |
| `GET /booking` is unauthenticated and returns all IDs | Per existing POM, yes | Setup fails, or max is underestimated | Gap covers the under-estimate; setup failure is explicit |
| No concurrent client reaches `max + 1,000,000` between list and GET | Valid | Spurious 200 | Gap (adequate) |
| `GET /booking/{id}` needs no auth | Taken from the problem spec | Test returns 401/403 and fails | Status is asserted exactly, so it fails loudly |
| The service returns 404, not 400 or 500, for a very large but valid integer | Not stated | False failure | Not addressed (see Missing Considerations) |
| An empty list is possible | Handled (max = 0) | n/a | Handled |

### Complexity Concerns

- **ADR-003 is speculative.** The spec places `getNonExistingBookingId` in `BookingAPI` for "reuse by future negative tests", yet nothing in the ticket needs that. A helper in `BOOK-2.spec.ts` would meet the requirement with zero POM change. The POM placement is acceptable because it is additive and matches the project's convention that endpoint logic belongs in page objects. If it is kept, the spec should not present reuse as established fact.
- **ADR-001 versus the simpler alternative.** A hardcoded large constant is rejected for having "no basis". The chosen design adds one HTTP call. In return it gives a stronger basis than a literal. That is a reasonable trade-off and I do not ask to simplify. The extra request and the cross-endpoint coupling are the price. The spec should state that price in one place.
- Five ADRs for a one-test ticket is on the heavy side. This is a documentation cost only. It adds no runtime or code complexity.

### Alternative Approaches

- **Hardcoded large literal (rejected in the spec).** This is simpler and gives almost the same protection as `max + 1,000,000`. The difference is that the derived value has a documented basis, which the problem spec requires. I agree with the rejection.
- **Create then delete, then read a higher ID (rejected).** I agree. The ID would have been created, and the approach needs auth.
- **Max + gap derived inside the spec (not adequately considered).** It was mentioned in ADR-003 and dismissed for reuse reasons only. It is a valid lighter option, but I do not require it.

### Missing Considerations

1. **Candidate-ID overflow or server-side validation.** The spec treats `max + 1,000,000` as a "normal integer range" value. It does not say what happens if the service rejects IDs above some bound with 400 or 500. For restful-booker style services this is unlikely. The cost of a check is low, so the implementer should run the test once and confirm 404. If it does not return 404, the gap should be lowered.
2. **Failure message content.** The spec asks for the candidate ID and actual status in the assertion message. That is good. It should also say that the setup failure message names the list call.
3. **Flakiness on a shared service.** The spec correctly says no retries are configured. It does not say whether a transient 5xx on the list call should fail the test. Failing is acceptable, but the spec should say so.
4. **Observability.** Logging the derived ID in the failure message is enough. No further operational concerns apply to a test-only change.
5. **Minor spec hygiene.**
   - Frontmatter says `components: 7`, but the spec defines COMP-001 through COMP-008.
   - The OWASP mapping of "credential exposure in logs" to A02 (Cryptographic Failures) is loose. This is cosmetic and affects nothing in the design.

## Design Quality Assessment

| Dimension | Score (0-10) | Comment |
|---|---|---|
| Requirement coverage | 9 | R1, AC1 and AC2 are fully covered. |
| Architectural soundness | 8 | Layers are respected. The diagram and COMP-008 disagree. |
| Assumption handling | 7 | Flags are raised honestly. ADR-001's reasoning is partly wrong. |
| Simplicity | 7 | The extra GET and POM method are justified, but the reuse claim is speculative. |
| Failure modes | 7 | Setup and assertion failures are separated. Server-side rejection of large IDs is not covered. |
| Testability and operations | 7 | Fine for the scope. |

## Positive Aspects

- It answers the problem spec's open item directly. It also rejects a hardcoded literal for a stated reason.
- The `getBookingRaw` decision (ADR-004) correctly avoids a throw on the expected 404.
- The change is purely additive. The no-auth choice keeps credentials out of the test and out of logs.
- It is honest about residual risk. The two flags are exactly the right ones to raise.
- It has a code-review checklist and a build order that match the project conventions in CLAUDE.md. It also handles the empty-list case.

## Sign-Off

| Item | Value |
|---|---|
| Verdict | **approve_with_concerns** |
| Overall score | 78/100 |
| Critical findings | 0 |
| Blocking issues | 0 |

### Concerns to address before or during implementation

1. Correct the ADR-001 rationale (the "historical maximum" claim). Credit the gap, and word the claim as "absent now and far above any issued ID".
2. Record the FLAG-002 ruling: the list endpoint is a read-only precondition, not tested behaviour. Make the setup failure message name the list call.
3. Reconcile the diagram's "pure derivation" label with COMP-008's network call.
4. During implementation, run the test once and confirm the service returns 404 (not 400 or 500) for `max + 1,000,000`. If it does not, lower the gap.
5. Optional: soften the ADR-003 reuse claim, and fix the component count in the frontmatter.
