---
name: react-performance
description: Performance rules for React and Next.js code, in order of impact - no request waterfalls, small bundles, cheap server work, fewer re-renders. Use when writing or reviewing React or Next.js code.
metadata:
  internal: true
---

# React performance

Apply these while writing code. The sections are in order of impact. Past them, measure before optimizing: the React Profiler, the browser's performance panel, a bundle analyzer.

## 1. No request waterfalls

- Start independent requests together (`Promise.all`), not one `await` after another.
- Fetch on the server where the data is needed (server components, loaders, route handlers), not in a client effect after the first render.
- Check cheap conditions before awaiting expensive calls that might not be needed.
- Wrap slow parts in Suspense so the rest of the page streams without waiting.
- A child component should not wait for its parent's data unless it uses it.

## 2. Small bundles

- Import the function, not a barrel file that pulls in a whole library. For icon and utility libraries, use per-item imports or the framework's package-import optimization.
- Load heavy, rarely used components lazily (`React.lazy`, `next/dynamic`): editors, charts, maps, large dialogs.
- Load analytics, chat and other third-party scripts after hydration or when idle.
- Keep server-only code (SDKs, secrets, large data) out of client components. Mark such modules `server-only`.
- Check a dependency's size before adding it.

## 3. Cheap server work

- Deduplicate reads within a request with `React.cache`. Cache across requests on purpose, with a clear invalidation rule.
- Pass client components only the fields they use: props are serialized into the page.
- Check authentication and permissions inside every server action and route handler.
- Do static work once, at module level: reading files, building lookup tables.

## 4. Client data

- Fetch on the client through the project's data library (SWR, TanStack Query), which deduplicates and caches. Not `fetch` inside `useEffect`.
- Make scroll and touch listeners passive.

## 5. Fewer re-renders

- Keep state as low in the tree as it can go.
- Compute derived values during render. Do not copy them into state with an effect.
- Never define a component inside another component.
- Memoize only expensive work and values passed to memoized children. If the React Compiler is on, leave it to the compiler.
- Use the updater form (`setCount(c => c + 1)`) when the next state depends on the last.
- Mark updates that may lag as transitions (`useTransition`, `useDeferredValue`): filters, large lists.
- Give list items stable keys from the data, never the array index when items can move.

## 6. Rendering

- Virtualize lists with hundreds of rows or more.
- Use `content-visibility: auto` for long sections below the fold.
- Batch layout reads, then writes. Do not alternate them.
- In JSX conditions, guard against `0` and `''` rendering: use a ternary or a boolean.
- For values that differ between server and client (dates, random IDs), render them on the client, or suppress the hydration warning on that one element.

## 7. Hot paths

- Use a `Map` or `Set` for repeated lookups instead of `find` inside loops.
- Merge several passes over a large array into one.
- Create regular expressions and constant objects once, outside loops and render.
- Sort a copy (`toSorted()`), never props or state in place.

## Reviewing

Report findings by section, highest impact first, as `path:line`, the problem and the fix.
