---
name: architecture-audit
description: Audit an existing codebase for structure that makes change slow or risky - tangled modules, shallow layers, missing test seams - and rank the findings. Report only, no code changes. Use for brownfield audits and before major releases.
metadata:
  internal: true
---

# Architecture audit

Find where the structure makes change expensive, and say what to do about it. You report. You do not refactor.

## Read first

- `.kit/state.md`, the README and docs, `GLOSSARY.md`, and every ADR in `docs/adr/` (`domain-language`). Accepted ADRs and ideas the user already rejected are off the table.
- `work/00-audit/baseline.md`, if it exists: the checks that already fail.
- `module-design`: the principles and smells this audit uses.

## Map the code

- Entry points (main, routes, handlers, jobs, commands) and the main flows from them.
- Modules and their dependencies. Note cycles, and modules that many others reach into.
- Where the domain terms live in code, and where code names disagree with the glossary.
- Files that change most: `git log --since=1.year --format= --name-only | sort | uniq -c | sort -rn | head -30`. Also the largest files.

## Look for

- **Shallow layers:** interfaces about as complex as what they hide, pass-through code.
- **Leaky boundaries:** callers that need a module's internals, data shapes threaded through many layers, one rule written in several places.
- **Tangles:** cycles, modules that do everything, transport or UI code mixed with business rules.
- **Hard to test:** logic reachable only through the network, the database or the UI.
- **Change amplification:** recent small features that edited many files.
- **Naming drift:** code names that do not match the domain.
- **Dead code, duplicates, unused dependencies.**

## Rank

Keep the top 10 by impact: how much each one slows or endangers the work ahead.

```markdown
### N. Title
- Where: paths, with file:line where it helps
- Problem: what it is, and the evidence
- Cost: what it makes slow, risky or impossible
- Proposal: the change, sized S, M or L, and what it unlocks
- Suggested verdict: KEEP | FIX | REWRITE | DON'T TOUCH
```

## Output

`work/00-audit/architecture.md`: a one-paragraph summary, a dependency sketch (a list or a mermaid diagram), the ranked findings, then a short backlog of everything else.

Do not change code. Approved fixes become tickets.
