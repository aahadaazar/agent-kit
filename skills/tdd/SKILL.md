---
name: tdd
description: Build behaviour test-first in small red, green, refactor steps, testing through public interfaces. Use for every ticket that changes code, and to reproduce bugs before fixing them.
metadata:
  internal: true
---

# Test-driven development

## The loop

1. **Pick** the smallest behaviour in the ticket that no test covers yet.
2. **Red.** Write one test for it, through the public interface. Run it and see it fail for the right reason, not an import error or a typo.
3. **Green.** Write the least code that passes. Run that test, then the tests around it.
4. **Refactor.** With everything green, fix names, duplication and structure. Run the tests again.
5. Repeat until every acceptance criterion in the ticket has a passing test.

## Good tests

- Test what a caller can observe, not internals. A refactor that keeps behaviour must not break a test.
- One reason to fail. The name states the behaviour: `rejects_expired_coupon`, not `test_coupon_3`.
- Arrange, act, assert, visibly separate. Concrete values, no logic in the test.
- Fast and repeatable. Time, randomness and I/O come in through seams (`module-design`).
- Replace only what sits outside the system: network, clock, third-party services. Never fake the code under test or its collaborators.
- Follow the project's test framework, folders and naming.

## Levels

- **Most:** tests through a module's interface.
- **Some:** integration tests across a real boundary (database, HTTP) for the main path.
- **Few:** end-to-end tests of the critical flow. QA owns these.

## Special cases

- **A bug:** first write a test that fails because of it. Then fix it.
- **Code without tests:** pin its current behaviour with a test at the nearest seam, then change it test-first.

## Stop and report to the lead when

- a test needs a seam the design does not have,
- an acceptance criterion is ambiguous,
- passing a test would change the scope.
