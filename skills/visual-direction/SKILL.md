---
name: visual-direction
description: Set a deliberate visual and interaction direction for new UI - the users and their context, the feel, type, colour, layout, components and motion - written down before anything is built. Use at the design stage for features with UI.
metadata:
  internal: true
---

# Visual direction

Output: `work/03-design/<feature-slug>/ui.md`. The first time, also `DESIGN.md` at the project root, for decisions that apply to the whole product.

## When a design system exists

If `.kit/state.md` records an existing design system as kept, use its tokens and components. Extend it only where the feature needs something it lacks, and say so in `ui.md`. Skip step 2 to step 5 below.

## Steps

1. **Users and context.** Who uses this, where, on which devices, in what state of mind, and what the product does for them. If the spec does not say, decide and confirm with the user.
2. **References.** Two or three things from the users' own world (a printed form, an instrument panel, a field notebook), not other apps. Say what you take from each.
3. **Feel.** Three words, each with what it means on screen. For example, "calm: wide spacing, two colours, no motion on load."
4. **Type.** One or two families with roles (display, body, data), a size scale, and line lengths. Choose for the users, not out of habit.
5. **Colour.** A small palette as tokens: background, surface, text, muted, accent, and states (success, warning, danger, focus). Text contrast at least 4.5:1, large text and controls at least 3:1.
6. **Layout.** The grid, the spacing scale, the density, and the main screen's composition. A text wireframe or a mermaid diagram is enough.
7. **Components.** Which existing ones to reuse, which new ones the feature needs, and every state: default, hover, focus, active, disabled, loading, empty, error.
8. **Motion.** Only where it explains a change of state. Durations, easing, and what happens with reduced motion.
9. **Words.** The tone of labels, empty states and errors.

## Avoid the default look

Before writing, list what an unconsidered design for this brief would look like: a centred hero with a gradient, soft-shadowed cards everywhere, one bright accent on a dark page, stock icons or emoji standing in for meaning. Make sure your direction is not that, unless the users' context truly calls for it. Then say why.

## Check before handing over

- Every choice traces back to the users and their context.
- A builder could implement it from `ui.md` alone: tokens, sizes, states.
- Accessibility: contrast, visible focus, targets at least 24 by 24 px, nothing shown by colour alone, usable at 200% zoom and on a small screen.
