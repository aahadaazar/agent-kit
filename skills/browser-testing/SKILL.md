---
name: browser-testing
description: Check a web app's flows in a real browser - start the app, drive it the way a user would, check each acceptance criterion, and keep evidence of failures. Use at QA for features with UI.
metadata:
  internal: true
---

# Browser testing

## Tools

- If the project has an end-to-end setup (Playwright, Cypress, WebdriverIO), use it and add the tests in its folder, following its conventions.
- If it has none, do not add one on your own: adding a test framework changes the project. Ask the lead, who asks the user. Until then, drive the browser your harness provides, and record each step.

## Run the app

- Find the start command in the README or the package scripts. Start it in the background, wait until the URL responds, and stop it when you are done.
- Use test data, never production. Seed with the project's own scripts.

## Write each check

- One test per acceptance criterion, named after it.
- Find elements the way a user does: by role and name, label, or visible text. Use test IDs only when nothing else is stable. Never use selectors tied to layout.
- Wait for a condition (an element, a URL, a response), never for a fixed time.
- Assert what the user sees, and the stored result when it matters.
- Cover the error and empty states the spec lists.
- Run at phone and desktop widths when the spec covers both.
- Fail on uncaught page errors and console errors, unless they are known and listed.

Playwright example:

```js
import { test, expect } from '@playwright/test';

test('a signed-in user can rename a project', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/projects/demo/settings');
  await page.getByLabel('Project name').fill('Demo 2');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('status')).toHaveText('Saved');
  await page.reload();
  await expect(page.getByLabel('Project name')).toHaveValue('Demo 2');
  expect(errors).toEqual([]);
});
```

## Evidence

For each failure, save a screenshot, the console errors and the failed request to `work/06-qa/<feature-slug>/`.

## Report

In `work/06-qa/<feature-slug>/results.md`, one line per criterion: pass or fail, and the evidence path. Each failure gets the steps to reproduce it. You do not fix code.
