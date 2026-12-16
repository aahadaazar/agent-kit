---
name: ui-audit
description: Audit shipped UI code for accessibility, usability, state handling and visual consistency, reporting path:line findings ranked P0 to P3. Report only. Use for brownfield UI audits and the UI review after a feature is built.
metadata:
  internal: true
---

# UI audit

Read the UI code: components, styles, templates. If you can run the app, look at the screens too. Report what is wrong. Never fix it, and never redesign: findings that need a redesign go to the designer.

## Checklist

### Accessibility

- Interactive elements are real controls (`button`, `a` with `href`, form fields), reachable by keyboard in a sensible order, with a visible focus style.
- Images have `alt` text (empty when decorative). Icon-only buttons have an accessible name.
- Form fields have labels. Errors are linked to their field and announced.
- Text contrast at least 4.5:1, large text and controls at least 3:1. Nothing is shown by colour alone.
- Headings in order, landmarks (`main`, `nav`), `lang` on the page.
- Dialogs move focus in, keep it there, close on Escape, and return focus.
- Motion respects `prefers-reduced-motion`. Nothing moves on its own without a way to pause it.
- Targets at least 24 by 24 px. Usable at 200% zoom and at 320 px wide without sideways scrolling.

### Forms

- The right `type`, `inputmode` and `autocomplete`. Paste allowed. No placeholder used as a label.
- Validation on blur or submit, not on every keystroke. Each error says how to fix it.
- Submitting shows progress and cannot be sent twice.

### States

- Every view that loads data has loading, empty, error and success states.
- Destructive actions ask for confirmation or can be undone.
- Long text, missing data and many items do not break the layout.

### Consistency

- Spacing, sizes and colours come from tokens, not one-off values.
- The same component behaves the same everywhere.
- Dark mode, if supported, covers every surface and state.

### Speed the user feels

- Images are sized, and lazy below the fold. Space is reserved so the layout does not jump.
- Long lists are virtualized. Interactions respond at once, with slow work after.

### Words

- Labels say what happens ("Save changes", not "OK").
- Dates, numbers and currency follow the user's locale.

## Report

Sort by severity, then impact:

- **P0:** blocks a task or shuts users out (keyboard trap, unlabeled required field).
- **P1:** hurts most users, or many screens.
- **P2:** noticeable but contained.
- **P3:** polish.

One line each: `path:line`, the problem, why it matters, the fix. Keep the top 10 in full and list the rest briefly.
