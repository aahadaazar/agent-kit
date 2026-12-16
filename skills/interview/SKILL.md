---
name: interview
description: Question the user about a request until every decision it depends on is settled, one question at a time with a recommended answer. Use at intake, before a spec, or whenever an ask is vague.
metadata:
  internal: true
---

# Interview

Turn a rough ask into one the team can build without guessing.

## Before the first question

- Read what already exists: `.kit/state.md`, the project's docs, `GLOSSARY.md`, `docs/adr/`, and the code the ask touches. Never ask what the files already answer.
- Sketch the decisions the ask depends on as a tree. Each answer can open new branches.

## How to ask

- One question per message. Wait for the answer.
- Give your recommended answer and the reason with every question, so the user can reply "yes".
- When the options are known, offer two to four of them. Ask open questions only when they are not.
- Settle one branch before starting the next.
- When an answer contradicts an earlier answer, the code or a doc, say so and resolve it before moving on.
- Use the project's terms. When a word could mean two things, pin it down.
- Stop when every branch is settled, or when the user says stop. Whatever is unsettled becomes an open question.

## What to cover

Only what the ask needs:

- who has the problem, and how they handle it today
- what changes for them when this ships, and how we will know it worked
- what is in scope, and what is explicitly out
- edge cases, errors, permissions, existing data
- constraints: dates, platforms, performance, compliance, cost
- dependencies on other systems, teams or decisions

## Result

Write the clarified ask where the caller asked. In the kit: `work/01-intake/<feature-slug>/ask.md`.

```markdown
# <Feature>

## Problem
One paragraph.

## Users

## Outcome
What success looks like, measurable where possible.

## Scope
In:
Out:

## Decisions
- <question>: <answer>, because <reason>

## Open questions
- <question> (who can answer it)

## Terms
New or sharpened terms, for the glossary.
```
