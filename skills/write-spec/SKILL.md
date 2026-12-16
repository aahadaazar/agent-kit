---
name: write-spec
description: Write a feature's spec from the clarified ask and the agreed scope - the problem, the behaviour and acceptance criteria a tester can check. Use at the spec stage, after intake and scope review.
metadata:
  internal: true
---

# Write spec

Inputs: the clarified ask, the scope review, `GLOSSARY.md`, and the code the feature touches.

## Where it goes

Read `prd_destination` in `.kit/state.md`.

- **Local** (the default): `work/02-prd/<feature-slug>/spec.md`.
- **An issue tracker:** one issue with the spec as its body. Report its link to the lead.
- **Not recorded:** ask the user.

## Template

```markdown
# <Feature>

## Problem
Who has it and what it costs them today. One paragraph.

## Outcome
What changes for the users, and the success measure.

## Scope
In:
Out:

## Behaviour
Numbered stories: "As a <role>, I can <action>, so that <benefit>."
The main path first, then edge cases, errors, empty states and permissions.

## Acceptance criteria
Numbered. Each one checkable by someone who did not write the code:
Given <state>, when <action>, then <result>, with concrete values.
Every story has at least one.

## Constraints
Performance, security, privacy, compatibility, dates.

## Open questions
Each with who can answer it.
```

## Rules

- Use the glossary's terms. New terms go to the glossary (`domain-language`).
- Describe behaviour, not implementation. Leave out files, classes and schemas unless an existing contract forces them; the architect decides those.
- Be concrete: numbers, limits, formats, exact messages.
- Cut anything a builder or tester would not use.
- Read it back as the tester: can every criterion be answered yes or no?
- A spec with open questions that block building is not ready for approval.

The user approves the spec. Later changes go through the lead.
