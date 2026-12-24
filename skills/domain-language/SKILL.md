---
name: domain-language
description: Keep the project's shared vocabulary and its record of decisions in GLOSSARY.md and docs/adr/. Use when a request brings new domain terms, when a term is used two ways, or when a decision should not be argued again.
metadata:
  internal: true
---

# Domain language

Code, specs and conversations should use the same word for the same thing, and a settled decision should stay settled. This skill keeps two records.

Read both before adding to either. If new work conflicts with an accepted decision, raise it with the user instead of working around it.

## Glossary

Use the existing glossary if available. For a new glossary, suggest `GLOSSARY.md` at the project root. Entries are alphabetical:

```markdown
### Term
What it is, in one or two sentences, in the users' words.
- Not to be confused with: <nearby term>, and the difference.
- In code: <type, table or module>, if the name differs.
```

- Record a term when it is specific to this domain, or when people use it in more than one way.
- One meaning per term. If the business really has two meanings, make two terms.
- Prefer the word the users use. When the code uses another word, note it under "In code". A rename becomes a ticket, not a side edit.
- When a spec, ticket or conversation uses a word against the glossary, stop and resolve it: fix the text, or change the entry with the user's agreement.

## Decision records

For file output, use one file per decision in `docs/adr/`, named `NNNN-short-title.md` and numbered in order. Draft one when a decision is hard to reverse, would surprise a newcomer, or keeps coming back, including ideas the user rejected.

```markdown
# NNNN. Title

Status: Accepted | Superseded by NNNN
Date: YYYY-MM-DD

## Context
What forced the decision.

## Decision
What we decided, in one or two sentences.

## Consequences
What gets easier, what gets harder, what we will not do.
```

- Half a page at most. Link the spec or ticket that prompted it.
- Never renumber or delete. A replaced decision gets `Superseded by NNNN`.
