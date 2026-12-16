---
name: write-tickets
description: Slice an approved spec and its design into small tickets, each delivering a working, tested slice, in build order. Use at the plan stage.
metadata:
  internal: true
---

# Write tickets

Inputs: the approved spec, the feature's design documents (if any), and the code.

## Where they go

Read `issue_destination` in `.kit/state.md`.

- **Local** (the default): one file per ticket, `work/04-plan/<feature-slug>/NN-<slug>.md`, numbered in build order.
- **An issue tracker:** one issue per ticket with the same body, linked to the spec. Report the links to the lead.
- **Not recorded:** ask the user.

## Slicing

- **Vertical.** Each ticket crosses every layer it needs (data, logic, interface) and leaves the product working. Never one ticket for the back end and another for the front end of the same behaviour.
- **Small.** One focused session, usually under a day. Split anything bigger.
- **Thinnest path first.** Ticket 01 is the simplest end-to-end version. Later tickets add cases.
- **Refactors first.** A refactor a slice needs is its own ticket, with no change in behaviour.
- **Parallel where possible.** Record real dependencies, and avoid long chains.
- **Complete.** Every acceptance criterion in the spec belongs to at least one ticket.

## Template

```markdown
# NN. <Verb phrase, e.g. "Show order history">

Spec: <link> · Depends on: <NN, or none> · Status: open

## Why
One or two sentences, tied to the spec.

## Do
The behaviour to build. Point to the design for structure.

## Acceptance
The spec criteria this ticket satisfies, plus any of its own.

## Tests
What proves it, and at which level.

## Notes
Files likely touched, risks, open questions.
```

## Before handing over

- Every spec criterion maps to a ticket.
- No ticket depends on a later one.
- Each ticket can be checked on its own.
