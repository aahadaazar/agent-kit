---
name: scope-review
description: Challenge a clarified ask before it becomes a spec - is the problem real, what already exists, and which size of the idea is worth building. Use after intake and before writing the spec.
metadata:
  internal: true
---

# Scope review

A spec locks in scope. Before that happens, test the ask from the business side and agree the size with the user.

Input: the clarified ask (`work/01-intake/<feature-slug>/ask.md`) and the project as it is.
Output: `work/01-intake/<feature-slug>/scope-review.md`.

Back every claim about the project with the file, doc or command you checked.

## 1. Test the premise

- What problem does this solve, for whom, and what is the evidence that it is real?
- What happens if we do not build it?
- Could a setting, a doc, a manual step or an existing feature get the same outcome?

## 2. Find what exists

Search the code and docs for anything that already does part of this. List it with paths. Reuse beats rebuild.

## 3. Choose the size

Describe three versions in two or three lines each, with effort (S, M or L):

- **Smallest useful:** the least that delivers the outcome.
- **As asked.**
- **Better:** what would make it clearly better for the users, if anything. Often this removes steps rather than adding features.

Recommend one and say why. Default to the smallest version that fully solves the problem. Grow it only when the extra value is clear and cheap.

## 4. Find the risks

- What would make this fail after launch: adoption, data, performance, security, cost, support load?
- What cannot be undone: data migrations, public interfaces, pricing, promises to customers?
- What must be true for it to work that nobody has checked?

## 5. Decide with the user

Put each open choice to the user, one at a time, with your recommendation (the `interview` method). Record the answers.

## Result

```markdown
# Scope review: <feature>

Premise: holds | weak | wrong, because ...

## Existing pieces
## Options
## Chosen scope
## Out of scope
## Risks
- <risk>: <mitigation or owner>
## Success measure
## Decisions
```

The spec is written from the chosen scope, not from the original ask.
