# DeadLockCoach — AGENTS.md

## Commands

| Task | Command |
|------|---------|
| Dev server | `npm run dev` (Vite, port 5173) |
| Build | `npm run build` (output: `dist/`) |
| Typecheck | `npm run typecheck` (`tsc --noEmit`) |
| Lint | `npm run lint` (ESLint flat config) |
| Format | `npm run format` (Prettier: double quotes, semicolons, trailing comma es5, width 100) |
| Test (watch) | `npm test` |
| Test (once) | `npm run test:run` |
| Test (coverage) | `npm run test:coverage` (thresholds: lines 25%, branches 20%, functions 25%, stmts 25%) |
| Commit | `npm run commit` (Commitizen, conventional commits) |
| Electron dev | `npm run electron:dev` (concurrent Vite + Electron) |
| Electron build | `npm run electron:build` (uses `electron/builder.json`) |

## Architecture

- **Entrypoint (web):** `index.html` → `src/main.jsx` → `src/App.jsx`.
- **Entrypoint (Electron):** `electron/main.cjs` → loads `http://localhost:5173` (dev) or `dist/index.html` (prod).
- **Routing:** `createBrowserRouter` (web) / `createHashRouter` (Electron), auto-detected via `window.isElectron`. All pages are `React.lazy()`.
- **API layer:** `src/api/deadlockApi.ts` — typed endpoint functions using a shared `endpoint()` helper. Underlying client (`src/api/client.ts`) has retry (429/5xx), timeout, dedup, stale-while-revalidate.
- **Cache:** `src/api/cache.ts` — localStorage with TTL (default 5 min), namespaced by API version.
- **Data flow:** `DataContext` (`src/context/DataContext.jsx`) fetches heroes/items/stats on mount via `useApi`. Pages use `useData()` or `useApi`/`useLazyApi`.
- **State:** React Context + hooks + localStorage only (no Redux/Zustand). localStorage keys prefixed `deadlockcoach_*`.
- **Styling:** Plain CSS with custom properties (dark theme). Co-located `.css` files per page/component. No CSS-in-JS.
- **UI locale:** Spanish (ES) and English (EN), selectable in Settings. Default follows the browser language (`en*` → English, otherwise Spanish) and is persisted as `deadlockcoach_locale`. Tests force Spanish.

## Runtime / tooling

- **Recommended Node:** `24` (Active LTS). Also supported: `22.13+` (Maintenance LTS).
- **Pinned files:** `.nvmrc` and `.node-version` → `24`. `package.json` → `engines.node` + `packageManager` (`npm@11.16.0`).
- **`.npmrc`:** `engine-strict=true` (install fails outside engines), `fund=false`.
- **CI:** matrix `22.x` + `24.x` with plain `npm ci` (no `--legacy-peer-deps`).

## Project quirks

- **Module system:** `package.json` has `"type": "module"` (ESM). Electron files (`electron/*.cjs`) and `scripts/create-icon.cjs` use `.cjs` (CommonJS).
- **Vite + Vitest configs are separate files** (`vite.config.js` / `vitest.config.js`). Vitest duplicates the React plugin.
- **TypeScript only in `src/api/`** — all pages/components are JSX. `checkJs: false`, `allowJs: true`.
- **Vite proxy in dev:** `/deadlock-api` → `https://api.deadlock-api.com`, `/deadlock-assets` → `https://assets.deadlock-api.com`. In production calls go direct.
- **Env vars** (see `.env.example`): `VITE_API_BASE_URL`, `VITE_ASSETS_BASE_URL`, `VITE_STEAM_API_KEY`. Empty = uses Vite proxy in dev.
- **Test mocks** (`src/test/setup.js`): stubs `localStorage`, `IntersectionObserver`, `matchMedia`.
- **Tests co-located** in `__tests__/` dir next to source files.
- **ESLint allows** `console.warn` and `console.error` only; disallows `console.log`. ESLint uses `react/jsx-uses-vars` so JSX identifiers count as used.
- **Husky hooks** are auto-generated on `npm install`. The `.husky/_/` dir is gitignored.
- **Plans dir** (`plans/`) is versioned but currently empty.

## Verification order

`npm run lint` → `npm run typecheck` → `npm run test:run` (or `npm run test:coverage`).
