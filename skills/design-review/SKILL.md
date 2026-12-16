---
name: design-review
description: Review a feature's UI plan before it is built - score it on ten dimensions, rank the gaps, and agree the fixes with the user. Use at the design gate, after the visual direction is written.
metadata:
  internal: true
---

# Design review

Input: the spec, `work/03-design/<feature-slug>/ui.md`, `DESIGN.md`, and the screens the feature sits in.
Output: `work/03-design/<feature-slug>/design-review.md`, and an updated `ui.md`.

## Score each dimension from 0 to 10

Give the score, the evidence (quote `ui.md` or name what is missing), and what would make it a 10.

1. **Fit:** serves the users and the job in the spec.
2. **Hierarchy:** the most important thing on each screen is clear within seconds.
3. **Flow:** every story in the spec can be completed without dead ends. Count the steps.
4. **States:** loading, empty, error, partial, success, no permission and first use are all designed.
5. **Consistency:** matches `DESIGN.md` and existing screens. New components are justified.
6. **Craft:** type, spacing, alignment and colour used with intent, not the default look (`visual-direction`).
7. **Accessibility:** contrast, keyboard path, focus order, labels, target sizes, reduced motion, zoom.
8. **Responsiveness:** works on the smallest and largest screens the users have.
9. **Words:** labels, messages and empty states are clear and use the domain's terms.
10. **Buildability:** the builder can implement it without guessing.

## Gaps

Rank them:

- **P0:** blocks a story or shuts users out.
- **P1:** hurts most users.
- **P2:** polish.

Propose a fix for each P0 and P1. Put them to the user one at a time, with your recommendation: accept, change or defer. Write the accepted fixes into `ui.md`.

## Result

```markdown
# Design review: <feature>

| Dimension | Score | Evidence | For a 10 |
|---|---|---|---|

## Gaps
- P0/P1/P2 <gap>: <fix> (decision)

Verdict: ready to build | revise: <what must change>
```

Ready to build means no open P0 or P1.
