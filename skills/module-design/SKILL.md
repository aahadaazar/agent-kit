---
name: module-design
description: Design module boundaries and interfaces so code stays easy to change and to test - deep modules, small interfaces, dependencies that point one way. Use for a feature's engineering design, and as the vocabulary for architecture audits and test seams.
metadata:
  internal: true
---

# Module design

## Principles

1. **Deep modules.** An interface should be much simpler than the work behind it. Hide decisions (formats, storage, protocols, algorithms) inside. A layer that only passes calls through adds cost and nothing else.
2. **Small interfaces.** Few entry points and parameters, with sensible defaults. The common case is one call.
3. **Hide what will change.** Each decision likely to change lives in one module, so changing it touches one place.
4. **Dependencies point inward.** Business rules do not depend on frameworks, transport, storage or UI. Those depend on the rules. Cross boundaries with plain data.
5. **Seams for tests.** Anything slow or outside the process (network, clock, disk, randomness, third-party services) comes in through a parameter or an interface, so a test can replace it.
6. **Domain names.** Modules, types and functions use the glossary's words.
7. **Errors are part of the interface.** Decide what a caller can recover from. Where possible, design the error away (idempotent operations, safe defaults) instead of throwing it.
8. **One place per rule.** A business rule lives in one function. Everything else calls it.

## Smells

- The interface exposes every option the implementation has.
- Callers do the module's work (formatting, validation, retries) before calling it.
- One rule change edits several files.
- Checking a calculation needs a real database or network.
- Types named Manager, Helper, Util or Data.

## Engineering design for a feature

Write `work/03-design/<feature-slug>/engineering.md` when the feature has real choices. Skip it when the change fits the existing structure.

1. Read the spec and the code it touches. Follow existing patterns unless they are the problem.
2. List the modules the feature adds or changes. For each: its job in one sentence, its interface (signatures or endpoints, with types), and what it hides.
3. Show the data: new or changed types, tables and messages, and which module owns each.
4. Walk the main path, and say where each error is handled.
5. For each real choice: two options, the trade-off, your pick. Hard-to-reverse choices also get an ADR (`domain-language`).
6. Say how it will be tested: which seams, which tests at which level.
7. List the risks, and what to try first to retire the biggest one.

Write what the builder needs and stop. A page is usually enough.
