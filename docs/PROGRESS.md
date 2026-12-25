# DIMIN · Project progress

Current milestone · [Phase 08 — Intelligent AI workspace](#phase-08)

## Phase 01

Windows · 23 December 2026 · Local foundation only

## Scope and decisions

The initial inventory of `C:\Dimin` contained `brief/Dimin-Build.md` and `brief/Dimin-Guide.html`, with no Git metadata or existing application. Both files remain untouched. The app lives at the root. No push, deployment, provider call, migration, catalog import or blockchain operation was performed.

The [Olwen overview](https://olwen.si/) and [monitor](https://olwen.si/monitor) connect a simple introduction to evidence and source details. [Lucid](https://lucidfinance.app/) separates orientation from its workspace, and [its repository](https://github.com/Veno333/lucid-app) separates web, contracts, scripts and operational documentation. DIMIN uses independent code and artwork, a linked botanical glossary and a flat route structure. No reference assets or model data were imported.

The app serves `/`, `/docs`, `/privacy` and `/status`. The routes `/library`, `/monitor`, `/verify` and `/workspace` explain what is unavailable and link to the relevant guide section. Only `GET /api/health` is implemented on the server. Its response covers the web process alone. All data integrations are dormant.

## Environment and versions

| Command         | Observed    |
| --------------- | ----------- |
| node -v         | v26.12.1    |
| npm.cmd -v      | 11.20.0     |
| pnpm -v         | 11.25.0     |
| python -V       | 3.15.0      |
| forge --version | 1.8.6, dist |

Node 26 is the target in `.nvmrc` and the Node version used by pnpm scripts. The bundled pnpm launcher runs on 24.24.0. The package engine accepts both 24.x and 26.x, supported by [Vercel](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions). Next requires Node 20.9 or newer. The installed Python and Foundry tools were detected separately. No Solidity compiler was installed or invoked for this shell.

| Direct dependencies                                       | Installed releases               |
| --------------------------------------------------------- | -------------------------------- |
| Next.js, React, React DOM                                 | 16.5.3, 19.3.1, 19.3.1           |
| Geist Sans and Mono, server-only                          | geist 1.10.0, server-only 0.0.1  |
| Motion, Three.js, React Three Fiber                       | 15.0.2, 0.187.0, 9.8.2           |
| Zustand, Zod, Viem                                        | 5.1.1, 4.6.7, 2.58.13            |
| Neon serverless, Drizzle ORM                              | 1.2.2, 0.45.4                    |
| Anthropic SDK, Ollama                                     | 1.24.0, 0.6.4                    |
| Tailwind CSS, Tailwind PostCSS adapter, PostCSS           | 4.3.5, 4.3.5, 8.5.35             |
| TypeScript, Prettier                                      | 6.0.3, 3.10.3                    |
| ESLint, eslint-config-next, eslint-plugin-jsx-a11y        | 9.39.5, 16.5.3, 6.10.2           |
| Vitest, Playwright Test                                   | 5.1.2, 1.66.1                    |
| @types/node, @types/react, @types/react-dom, @types/three | 26.6.12, 19.3.4, 19.3.0, 0.187.0 |

All explicit targets were available within the requested ranges. No forced peers or TLS changes. Selection details for packages without exact targets follow.

- Motion, Three and Viem retain the requested releases even though later releases exist. Fiber accepts React 19 below 19.4 and Three from 0.156. Zustand uses the current 5.1 patch.
- TypeScript 6.0.3 fits the <6.1 peer of the Next ESLint configuration. TypeScript 7.1.2 falls outside that range. Three declarations follow Three 0.187.
- The accessibility and React lint plugins support ESLint through 9. ESLint 10.17.0 is outside their ranges. Version 9.39.5 is the last compatible patch and [is end-of-life](https://eslint.org/version-support/). Revisit the tooling when the plugins support 10.
- Anthropic SDK 1.25.0 was initially resolved with pnpm’s automatic age exception. Removed the exception, pinned 1.24.0 and regenerated the lock with strict release age and strict peer checks. Both versions accept Zod 4.
- Retained the available pnpm 11.25.0 launcher and pinned it for reproducibility. See [package.json](../package.json) and [the lockfile](../pnpm-lock.yaml) for exact direct and transitive resolution.

## Files created

| Location              | Files and purpose                                                                                                                                                                                |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Root                  | `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `.nvmrc`, `.gitignore`, `.gitattributes`, `.env.example`, `README.md`, Next-generated `AGENTS.md`                                       |
| Root configuration    | `tsconfig.json`, `next.config.mjs`, `postcss.config.mjs`, `eslint.config.mjs`, `.prettierrc.json`, `.prettierignore`, `vitest.config.ts`, `playwright.config.ts`                                 |
| src/app               | `layout.jsx`, `page.jsx`, `error.jsx`, `global-error.jsx`, `loading.jsx`, `not-found.jsx`, seven route-specific `page.jsx` files and `api/health/route.ts`                                       |
| src/components        | `brand/Wordmark.jsx` and its CSS Module, `landing/Specimen.jsx`, `landing/Overview.module.css`, `layout/Header.jsx`, `Footer.jsx`, `Section.jsx`, `Shell.module.css`, `ui/Icon.jsx`              |
| Styles and navigation | `src/styles/globals.css`, `src/config/navigation.js`                                                                                                                                             |
| Server                | `src/server/security/environment.ts` and `schemas.ts` for server-only access and feature-scoped validation                                                                                       |
| Public files          | `public/brand/favicon.png`, `mark.png`, `square.png`, and the separately generated illustration `public/images/specimen.png`                                                                     |
| Tests and docs        | `tests/unit/environment.test.ts`, `tests/e2e/shell.spec.ts`, `docs/PROGRESS.md`                                                                                                                  |
| Reserved directories  | `.gitkeep` in src/components/{animations,monitor,tree,verification,workspace}, src/server/{ai,db,registry,services}, src/{shared,state,hooks,lib}, public/fonts, db/migrations and tools/catalog |
| Solidity toolchain    | `contracts/foundry.toml` sets the workspace paths only                                                                                                                                           |

The supplied favicon and transparent logo were PNGs. The square file named `Dimin Logo.jpg` has a PNG signature. Byte-for-byte copies of all three matched their original SHA-256 hashes. No conversion or change to Downloads. Local screenshots, Next output, type caches, reports and installed packages are ignored.

## Remaining configuration

No secrets are required. The example contains 17 blank variables. Optional APP_ORIGIN sets the origin for metadata. No migrated database, AI provider, RPC, model file, paid service or Vercel account is needed to run the shell. The database check and migration commands belong to Phase 05 with the migration runner. The Python catalog and Solidity implementation are reserved for their respective phases. Phase 02 has not been started.

## Verification record

| Check                                        | Result                                                                                                                                                                                            |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| pnpm install                                 | PASS · Clean resolution, 431 installed packages, strict peers and release age                                                                                                                     |
| pnpm install --frozen-lockfile               | PASS · Up to date                                                                                                                                                                                 |
| pnpm audit                                   | PASS · No known vulnerabilities reported for this resolution at check time                                                                                                                        |
| pnpm format:check, pnpm lint, pnpm typecheck | PASS · Prettier, ESLint with zero warnings allowed, Next type generation and strict tsc including JSX                                                                                             |
| pnpm test                                    | PASS · 9 Vitest checks, including redacted failures and optional service boundaries                                                                                                               |
| pnpm build                                   | PASS · Next 16.5.3 Turbopack. Compiled in 2.6s, TypeScript in 5.1s, 11/11 generation steps. Eight public static pages, internal not-found page and dynamic health handler                         |
| pnpm test:e2e                                | PASS · 4 Chrome tests in 6.0s on the production build, including URL navigation, glossary, skip link, Escape focus return, favicon, HTTP 404, health and widths 320, 390, 760, 768, 1024 and 1440 |
| pnpm dev                                     | PASS · http://localhost:3000 on 127.0.0.1. All eight pages, PNG favicon and health endpoint returned HTTP 200                                                                                     |
| forge config --json                          | PASS · Paths recognized. Solidity compilation, Python pipeline and external service tests are out of scope                                                                                        |

The first sandbox lookup of registry.npmjs.org failed with ENOTFOUND. Host access resolved it. The first install let pnpm add an age exception for the newest SDK. A clean reinstall cleared the cached lock entry and verified the older eligible version. An accessibility lint failure was addressed by scoping Escape handling to an open disclosure. A unit test caught invalid URL handling before validation could return a safe error. The initial browser runner needed help closing its sandboxed listener. The final run on host completed independently, leaving only the development port open.

Desktop and narrow-screen visual checks led to CSS corrections for transparent logo padding and the illustration background. The original favicon is linked and served. Full identity review and later feature QA remain outside Phase 01.

## Phase 01 review · 23 December 2026

Reviewed the original 68 tracked files, including route handlers, error and loading states, navigation, layout, tests, configuration, the lockfile and the reserved directories. The 29 installed direct versions matched the pins and all 531 lock entries contained SHA-512 integrity metadata. The brand copies still match the three supplied files. No dependency versions or source assets changed.

### Corrections

- The status action now uses one document request. The default favicon path serves the supplied PNG, including when a browser opens the raw JSON response.
- The mobile disclosure scrolls on short screens, closes on outside interaction or desktop resize, and returns focus on same-page selection. Without JavaScript the navigation links remain available. The layout wraps actions on narrow screens and respects reduced motion.
- Updated image size hints and the Next optimizer widths. At a cold 320 CSS pixel viewport with device scale 1, Chrome selected the 256px illustration. The local WebP response at quality 75 was 8,840 bytes versus 49,408 bytes for the previous 640px candidate. These are local image transfer sizes, not field performance measurements.
- Both error boundaries now use [Next's retry callback](https://nextjs.org/docs/app/api-reference/file-conventions/error#retry) so recovery fetches fresh content. Icon names are checked against the path definitions. Database and registry URL schemas now reject missing hosts and malformed schemes.
- The typecheck command uses tsconfig.check.json to check declarations with skipLibCheck false. Next typegen creates the current route declarations in .next/types. The CLI uses that set once to avoid a duplicate LayoutProps definition from .next/dev/types. All application and test sources remain included.
- Playwright normalizes conflicting terminal color settings in the test process. Tests now check browser errors and warnings, failed HTTP responses and unexpected origins across the suite.
- The first review build failed because background server logs inside .next were locked by Windows. Restarted with output in the ignored cache/logs directory. The complete check then passed while the dev server stayed active.

### Review results

| Check                                           | Actual result                                                                                                                                            |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| pnpm install --frozen-lockfile and pnpm audit   | PASS · Lock unchanged, no known vulnerabilities reported                                                                                                 |
| pnpm check                                      | PASS · Exit 0 including formatting, zero-warning ESLint, strict type checking, unit tests, build and browser suite                                       |
| Vitest                                          | PASS · 15/15                                                                                                                                             |
| Next production build                           | PASS · 11/11 generation steps, eight public pages and the dynamic health endpoint                                                                        |
| Playwright with Chrome                          | PASS · 9/9 in 7.8 seconds. Screen widths from 320 through 1920, short landscape, keyboard navigation, JavaScript disabled, image loading and guide links |
| Development smoke checks                        | PASS · HTTP 200 for all eight pages, both icon paths and the health endpoint. Only the loopback development port remained open                           |
| Foundry path configuration and git diff --check | PASS                                                                                                                                                     |

The [ESLint 9 lifecycle](https://eslint.org/version-support/) remains the tooling limitation. The published peers of eslint-plugin-jsx-a11y 6.10.2 and eslint-plugin-react 7.37.5 still exclude ESLint 10. Preserved the accessibility and React rules with strict peer resolution. The review used local Chrome, not a physical device or other browser engines. External services and all later phases remain untouched.

## Phase 02

Brand identity and design system · 23 December 2026 · Complete locally

- Read the Phase 01 report and preserved the prior review changes, route behaviour, favicon and user files. No package changes. The supplied originals available here are PNGs. The WebPs listed in the brief were unavailable. Matched the three project copies to their source hashes and documented colour sampling, dimensions, alpha and placement in [BRAND.md](BRAND.md).
- Measured Leaf #284E2E from the opaque transparent mark and Paper #F9F6E6 from the square background. The 180px favicon retains its own original cream. Used the transparent mark in both header sizes, navigation disclosure, footer, workspace sidebar, loading state and documentation headers. Added the full square to Open Graph, Twitter metadata and the guide.
- Added src/styles/tokens.css, updated global styles, layout, navigation, footer, overview, docs, status, workspace, loading and error UI. The sticky header uses a 68px rail and a responsive disclosure with Escape, arrow keys, focus return and reduced motion. The main grid uses 12 columns above 760px and four below.
- Added 20 reusable controls in src/components/ui. See the module table in [BRAND.md](BRAND.md). Added src/config/brand.js, src/lib/contrast.ts and the interactive [brand guide](http://localhost:3000/docs/brand) with real artwork downloads, palette filtering, copy feedback, typography, preview and local contrast calculations.
- Added tests/unit/brand.test.ts, tests/e2e/brand.spec.ts and the shared browser fixture. Updated the shell test to target the specific guide action alongside the new workspace sidebar links. Resolved accessibility lint issues using native dialog behaviour and table semantics. Corrected an initial three-line heading at 1024px and a transient colour change when resizing across the mobile breakpoint.

| Final verification          | Result                                                                                                                                                                  |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| pnpm check                  | PASS · exit 0 including formatting, ESLint with zero warnings, strict type checking and all tests                                                                       |
| pnpm test                   | PASS · 20/20 tests across 2 files                                                                                                                                       |
| pnpm build                  | PASS · 12/12 generation steps, 9 public pages and the existing health endpoint                                                                                          |
| pnpm test:e2e               | PASS · 15/15 production Chrome tests in 9.2 seconds                                                                                                                     |
| Local responsive inspection | PASS · All 9 pages at 320, 390, 768, 1024, 1440 and 1920px, no horizontal overflow. Two hero lines at all six widths. Screenshots in the ignored screenshots directory. |

Tests checked the public metadata references and original bytes locally. Clipboard paths were mocked for both success and denial. Public social cards, physical devices and other browser engines were not tested. The Phase 01 ESLint peer limitation remains. Configure APP_ORIGIN for a future public build. No public deployment, external integrations or Phase 03 work.

### Phase 02 review

- Fixed stale clipboard completions, duplicate notifications, keyboard focus during copy and dismissal, and reset focus. The guide keeps the search and role when switching tabs. The square logo loads on demand.
- Kept hover help clear of the sticky header and made Escape work when the pointer opens help. Corrected field outlines, loading and disabled states, a brief loss of Workspace link contrast during resize and the display of contrast ratios just below 4.5.
- Shared repeated SVG styles and kept the script-free guide compact. The first production check exposed a streamed loading fallback with scripting disabled and an early scroll in the sticky header test. The guide now serves the colour table, type samples and three original downloads without scripting. The scroll test waits for the table to be visible.
- Final pnpm check exited 0. Formatting, ESLint with zero warnings and strict type checks passed. Vitest passed 21/21. Next completed 12/12 generation steps for nine public pages, framework routes and the web health endpoint. Chrome passed 19/19 production tests in 10.2 seconds.
- Local Chrome measurements covered 162 page and width combinations across nine pages at 320, 360, 390, 540, 541, 760, 761, 768, 900, 901, 920, 921, 1023, 1024, 1199, 1200, 1440 and 1920px. No page overflow. Local axe-core 4.14.1 reported no violations in 14 scans covering all routes, the remaining brand tabs, drawer, modal and mobile navigation.
- The frozen install was current and pnpm audit reported no known vulnerabilities. No package or artwork changes during this review. ESLint 9 remains constrained by the React and accessibility plugin peers. Clipboard responses were simulated. Other browser engines, physical devices and public social previews remain untested. Work stopped at Phase 02.

## Phase 03

### Homepage

The homepage now contains ten connected sections. The new static model tree in public/images/model-tree.png is an original AI-generated illustration for this project. The prior sapling and the original mark, favicon and square logo remain intact. No WebGL scene or Phase 04 work was added.

- src/app/page.jsx composes the editorial chapters in src/components/landing. Motion for React drives branch and ring progress. The tree follows one Qwen release with native anchors and five HTML stages. Reduced motion, keyboard navigation and reading without scripts are supported.
- The monitor explains that no feed is connected. The library preview searches four fixed, manually reviewed publisher records from src/config/releases.ts. Each record links to the corresponding upstream revision. The numbers are the Safetensors parameter total and model.safetensors file size in decimal MB, with exact values in the disclosure. File verification remains unavailable.
- The workspace question and example controls use src/state/draft.ts and src/components/workspace/Draft.jsx. There is no URL parameter, persistent storage or inference request. The workspace can clear a draft. The privacy and status routes describe these limits.
- The verification diagram, selectable architecture, roadmap and FAQ explain which features are available and which are planned. The footer retains the original branding and working destinations.
- Moved the shared branded loader to src/components/layout/Loading.jsx and scoped the loading boundaries to the seven secondary route folders. This keeps the full homepage in the initial document when scripting is disabled.
- Updated package.json and pnpm-lock.yaml from Motion 15.0.2 to 15.0.3. The older release produced TS2320 and TS2322 because its CSS and SVG declarations disagreed on pathLength with csstype 3.2.4. The compatible patch omits that property from MotionCSS. Strict type checking and peer checks remain enabled.

### Publisher evidence

Public Hugging Face metadata was checked via the model API with blobs=true. All four revision-specific file listings returned HTTP 200. These records are separate from an indexed catalog. No publisher files were downloaded or hashed.

- [Qwen2.5-0.5B-Instruct](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct/tree/7ae557604adf67be50417f59c2c2f167def9a775)
- [SmolLM2-360M-Instruct](https://huggingface.co/HuggingFaceTB/SmolLM2-360M-Instruct/tree/a10cc1512eabd3dde888204e902eca88bddb4951)
- [FLAN-T5 Small](https://huggingface.co/google/flan-t5-small/tree/0fc9ddf78a1e988dac52e2dac162b0ede4fd74ab)
- [all-MiniLM-L6-v2](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2/tree/1110a243fdf4706b3f48f1d95db1a4f5529b4d41)

### Verification

New coverage in tests/e2e/home.spec.ts and tests/unit/releases.test.ts checks navigation, history restoration, keyboard interaction, reduced motion, script-free reading, release searches, revision references and private draft handoff. Responsive checks covered 24 widths from 320px through 1920px. All nine pages and /api/health responded with HTTP 200. axe-core reported no violations at 320px, 768px or 1440px or with the release and FAQ disclosures expanded.

The layout review corrected narrow labels, the 1024px headline, short-screen scroll indicator placement and image candidate selection on phones. The history test now checks each final scroll position before initiating another navigation. Chrome can interrupt a smooth scroll if another history action begins during it.

Final pnpm check exited 0. Formatting, ESLint with zero warnings, strict type checks, 23/23 Vitest tests, the production build with 12/12 generation steps and 25/25 production Chrome tests passed. pnpm audit found no known vulnerabilities. The ESLint 9 peer limitation from Phase 01 still applies. No physical devices, other browser engines or public deployment were tested. Phase 03 ends here.

## Phase 04

The hero and the growing tree chapter share a procedural specimen. The original wordmark, logo files and navigation are unchanged. The hero shows the mature tree and retains the three glossary links. The chapter follows native scroll in both directions.

- The generator builds curved parent and child paths from a fixed seed. A single indexed mesh draws the tapered wood. One instanced canopy draws 162 folded leaves including two prominent terminal leaves. Shaders control the growing tip, blade unfolding, veins, wind and pointer response. Lighting combines a hemisphere, directional lights and baked shading between nearby leaves.
- The stages run from seed and roots through 18%, trunk through 45%, branches and leaves through 72%, energy along sampled curves through 90%, then camera settling and inspection. Scroll alignment uses the last chapter anchor. The selectable targets project into the page from the 3D branches.
- The data adapter reads the four pinned publisher records from Phase 03. Unnumbered geometry is decorative. Family placement does not establish ancestry. Each inspector entry links to the source revision and remains unverified.
- Motion tracks progress. Zustand shares pause across both views. Each view loads Fiber on demand and stops continuous rendering while hidden or outside the viewport. The initial SVG stays available for reduced motion, unavailable WebGL 2, context loss and slow devices. The quality controller lowers pixel density, canopy count and particle load before falling back.
- Three.js 0.187.0, React Three Fiber 9.8.2, Motion 15.0.3 and Zustand 5.1.1 are unchanged. The pnpm patch in patches/fiber-timer.patch adapts Fiber's deprecated Clock construction to Three.Timer across ESM and CommonJS builds. Review this pinned patch at the next dependency upgrade. Frozen installation succeeded and pnpm audit reported no known vulnerabilities.

### Phase 04 verification

The final pnpm check exited 0. Formatting, ESLint with zero warnings, strict type checks, 27/27 Vitest tests, the Next.js production build and 31/31 production Chrome tests passed. The tree tests cover forward and reverse scrolling, pause, offscreen draws, mouse parallax, keyboard and touch inspection, orientation changes, navigation, reduced motion, missing WebGL, forced context loss and a simulated slow compositor. Visual review included the seed, intermediate growth, mature tree, SVG, inspector and phone layouts in both orientations.

In headless Chrome at 1440 × 900, 2.3-second samples of instanced canopy draws averaged 60.0 frames per second in each view at full quality. The 95th percentile draw intervals were 17.4 ms in the hero and 17.6 ms in the chapter. A simulated hidden document produced zero draws over 500 ms after settling. Restoring visibility produced 20 draws over 330 ms.

Across four homepage and Docs round trips, the collected JavaScript heap on the homepage measured 9.29, 10.02, 10.28 and 10.47 MiB. Docs had zero canvases each time. DOM node and listener counts for each route were stable from the second visit onward. The short sample does not establish long-term memory stability. GPU memory, physical phones and other browser engines remain unmeasured. No deployment or work on later phases.

## Phase 05

### Database foundation

- [Neon setup and recovery](NEON.md) covers the three role-specific URLs, environment isolation, provisioning, grants, deployment constraints and failure recovery. Local development uses dimin_dev. The production runtime requires dimin_prod. The implementation declines database access in Vercel previews.
- db/schema.ts and db/migrations define nine catalog and operational tables, their constraints, indexes and migration snapshots. The reviewed SQL adds role grants, an atomic rate reservation, immutable ancestry and model timestamp triggers. db/roles.sql is a separate one-time administrator step. db/runner.ts and db/migrate.ts protect the explicit development migration with target checks, a transaction, a lock and a checksum ledger. db/check.ts probes only the pooled runtime.
- src/server/db contains the Neon clients, connection policies, permission probe, revision pagination, catalog repository and restricted transactional writer. Catalog import automation and verification services remain out of scope. No private file uploads, prompt storage, raw IPs or signing material are part of the schema.
- src/app/api/status/database/route.ts returns a boolean status document. src/components/monitor/DatabaseStatus and its CSS module add on-demand status and retry in the landing Chapters component and the Status page. The homepage remains prerendered and web health stays separate.
- The package scripts, lockfile, pnpm workspace, Drizzle Kit, TypeScript, Vitest and Playwright configuration support local tools and isolated tests. tests/unit/database.test.ts exercises PostgreSQL and simulated Neon transport. tests/e2e/database.spec.ts checks degraded service and retry.

### Dependencies

Runtime versions remain @neondatabase/serverless 1.2.2, drizzle-orm 0.45.4 and Zod 4.6.7. Added development tools drizzle-kit 0.31.11, @electric-sql/pglite 0.6.4 and @types/emscripten 1.41.6. Drizzle Kit’s deprecated esm-loader dependency was replaced with its successor tsx 4.23.16 to avoid the vulnerable esbuild 0.18 dependency. The version-specific patches/drizzle-pg-types.patch narrows Drizzle’s ESM column declarations to PostgreSQL and common types, and restores the role properties and getSQL method present at runtime. This avoids pulling in unrelated drivers and preserves full library type checking. Revisit the patch and loader override on upgrades. The previous ESLint 9 deprecation warning still applies.

### Phase 05 verification

- Frozen pnpm installation succeeded. The final audit reported no known vulnerabilities. The initial pnpm db:generate emitted nine tables. Regeneration reported no schema changes.
- pnpm check exited 0 with formatting, ESLint (zero warnings), strict type checking, 37/37 Vitest tests across five files, a successful Next.js build (13/13 generation steps) and 33/33 production Chrome tests. The database suite used PGlite and the actual reviewed SQL. The initial run applied one migration and the repeat applied zero. Tests covered checksum drift, permissions, role isolation, idempotent imports, rollback, invalid metadata, ancestry, counters, pagination and simulated Neon responses. A local scan of 25 production browser chunks found no matches for the configured database URLs, passwords or hosts.
- With the current local configuration, /, /status, /api/health and /api/status/database all returned HTTP 200. The database document reported available=false. The existing pooled and direct URLs both use owner credentials and the importer URL is empty. pnpm db:check exited 1 as intended. pnpm db:migrate without a confirmed endpoint exited 1 before any connection. No cloud database was changed, no account secrets were printed or edited, and live Neon connectivity and migration remain unverified.
- Remaining setup follows [NEON.md](NEON.md). Provision restricted logins on an explicitly confirmed disposable development target, supply the separate process credentials, apply the reviewed migration and repeat the access check. No later phase or public deployment started.

## Phase 06

### Inspection, evidence and verification

- [Catalog guide](CATALOG.md) describes the Python CLI, canonical bytes, metadata, weights, inference, verification and registry commitments. The README and Neon setup now point to the explicit import workflow.
- tools/catalog contains the reviewed source allowlist, bounded HTTPS adapter, metadata and path validation, local file hashing, cancellation, manifest generation and comparison. It uses Python 3.15.0 here, with no installed Python package dependencies. Inputs are never deserialized as models. Missing sizes or digests remain unknown and cannot yield a match.
- src/shared/manifest.js and tools/catalog/manifest.py independently implement the same v1 encoding. The shared synthetic example stays in tests/fixtures/catalog/TEST-ONLY.json. The attributed [Qwen sample](qwen-metadata.json) is separate and covers one selected artifact. A successful live refresh reconfirmed the publisher metadata. No model weights were downloaded, opened or verified.
- tools/import/catalog.ts and src/server/catalog/metadata.ts implement bounded input, Zod validation, an offline dry run, optional live dry run and explicit target-bound development apply. The job rechecks publisher evidence before writes. It has no web endpoint. db/schema.ts, db/runner.ts, the reviewed 0001 migration and src/server/db/repositories/import.ts preserve revision metadata and the first observation time. Phase 05 migration SQL was left intact. No dependency changes.
- package.json and tsconfig.json include the new tooling. tests/python/test_catalog.py, tests/unit/catalog.test.ts and tests/unit/database.test.ts cover streaming, malformed inputs, source failures, digest parity, replay safety and actual SQL in isolated PostgreSQL.

### Phase 06 verification

pnpm check exited 0. Formatting, lint with zero warnings, strict type checking, 42/42 Vitest tests, 13/13 Python tests, the production build (13/13 generation steps) and 33/33 Chrome tests passed. Regeneration found no schema drift. Python and JavaScript produced identical 256-byte canonical manifests for the pinned Qwen file selection, with SHA-256 ae6c3a782d319270a7b36bef5be9fa9de91a3cdb9a3e5a6bb8bb65ea924c625a. Both dry-run modes passed. The CLI refused a missing target and rejected the synthetic test vector as import metadata. The isolated database applied both migrations, replayed them without changes and retained one receipt across two observation times.

Live read-only checks succeeded for the runtime and restricted importer roles on the configured development endpoint. The initial zero-row column probe confirmed that the Phase 06 columns were missing.

No remote schema or data writes were performed. Before a live import, confirm the disposable development branch and run the reviewed additive migration using the direct hostname as described in NEON.md. Phase 07 has not started.

### Phase 06 review

- Fixed a malformed decimal throwing inside Zod validation. The metadata reader, canonical manifest and storage boundary now reject duplicate, case-colliding and file/directory-conflicting paths consistently. Sorting delimiter-terminated paths removed repeated prefix construction. On a synthetic set of 1,000 deeply nested paths, Python validation took 0.51 seconds after the change and 2.63 seconds before it on this machine.
- The Node importer sends the selected paths via bounded stdin to avoid Windows command-length limits. It checks observation column visibility before starting any database writes. The Python reader checks file identity, length and modification time for metadata and artifacts. Verification returns a mismatch before streaming when the size already differs.
- The upgrade test starts from the original schema with an existing release. It checks that migration 0001 preserves the prior row and its unknown fields, and that the next run changes nothing. Read-only checks on Neon confirmed matching runtime and importer grants but zero of the three required observation columns. No remote writes were performed.
- A public Qwen metadata refresh passed. The CLI and JavaScript produced identical 256-byte manifests. A 128 MiB synthetic file produced 128 progress reports with 2.13 MiB peak traced Python allocations during hashing. A one-byte change failed comparison. The dependency audit returned no known vulnerabilities and Drizzle found no schema drift.
- All nine pages returned successfully at six emulated viewport widths from 320 through 1920 pixels, with no horizontal overflow. The initial Chrome run had one mobile WebGL readiness timeout. It did not reproduce in nine fresh sessions. The affected tests now explicitly check hero WebGL readiness and the growth viewport before asserting the growth renderer. No visual redesign, retries, ignored warnings or relaxed renderer checks were introduced.

Final pnpm check exited 0 with formatting, zero-warning ESLint, strict type checking, 46/46 Vitest tests, 19/19 Python tests, 13/13 build generation steps and 33/33 Chrome tests. The touch and context-loss cases passed all six additional runs on three workers. The original timeout's precise cause remains unconfirmed. Browser checks used desktop Chrome and emulation. Phase 07 was not started.

## Phase 07

- Added /monitor, /library, /library/[id] and /verify with the existing botanical identity. The same release selection follows the tree, chronological list and table. Search, file ranges, filters, page offsets, layout and comparison selections are shareable. The release history includes evidence, file references, manifest information and the latest recorded anchor when present. Ask Dimin prepares a tab-local draft only.
- Added the four GET handlers documented in [EXPLORER.md](EXPLORER.md), typed catalog responses, validated parameters, read-only SQL, retries and bounded polling. Fixed the models directory ignore rule so the two new API handlers are included in source control. Weight files remain excluded.
- The restricted development database responded with zero models and zero revisions. All three optional observation columns from the Phase 06 migration were still absent. Read queries support both schema versions. No remote data or schema was changed. Four pinned Hugging Face records were refreshed through the Phase 06 reader for the separate publisher collection. No weights were downloaded.
- Added @noble/hashes 2.5.1 after checking Node compatibility and auditing the lockfile. Verification reads local files through a worker with 1 MiB chunks. Manifest validation shares the existing canonicalization and duplicate-key guard. Neither selected file names nor file bytes enter the request contract.
- Read-only development checks passed for the status and catalog endpoints. Chrome verified the worker digest, WebGL branch selection and offline recovery. A desktop review caught wrapped view labels, which were corrected. The initial six-worker browser run returned 35/38 with two timeouts and an unused homepage CSS preload on Verify. Removed unnecessary home prefetching and bounded browser concurrency to two without changing timeouts, assertions or console checks.

### Phase 07 verification

Final pnpm check exited 0. Prettier, ESLint with zero warnings, strict type checking, 51/51 Vitest tests, 19/19 Python tests, 16/16 production generation steps and 38/38 Playwright tests passed. The isolated PostgreSQL test covered duplicate and conflicting checks, exact large sizes, filters, history and pagination. Browser checks included keyboard selection, shareable filters, two-release comparison, local hashing, cancellation, retry, manifest inspection and network monitoring for private data. No upload was observed. The final production review found zero horizontal overflow or clipped controls across four routes at 320, 390, 768, 1024, 1440 and 1920 px. Verify had no remaining stylesheet preloads after settling. These are Chrome emulations. No public deployment or direct registry lookup was performed. Phase 08 has not started.

## Phase 08

- Replaced the workspace placeholder with a three-pane research desk, mobile tabs, tablet drawers, keyboard shortcuts, temporary local sessions and two-revision selection. Ask Dimin carries public release IDs into a draft. The URL contains no question or transcript.
- Added the read-only tool registry, fixed React panels, interpreter, local Ollama adapter, official server-side Anthropic client, bounded streaming, fallback notices and privacy controls. No new package dependency was needed. See [WORKSPACE.md](WORKSPACE.md) for setup, API limits, privacy and provider behavior.
- Added the reviewed daily Claude quota migration 0002, its Drizzle snapshot, journal and migration runner checksum. Tested both fresh installation and an upgrade under isolated PostgreSQL with runtime-only execution. No remote schema change, deployment or data import was performed.
- Tested the installed qwen3:4b against the development server. Initial unconstrained responses exceeded the 45-second deadline and returned a labeled catalog fallback. A single validated answer field produced a complete 27-chunk stream. A separate Chrome session received a local Ollama answer with no console diagnostics. Claude had no credentials and was exercised using a simulated SDK transport. Local-only tests made zero remote inference requests.
- The first combined test exposed an unreleased test reservation after a simulated UTC rollover. The test now releases its reservation and the next test checks the HTTP status before asserting stream contents.

### Phase 08 verification

Final pnpm check exited 0. Formatting, ESLint with zero warnings, strict type checking, 61/61 Vitest tests, 19/19 Python tests, the Next.js production build and 43/43 Playwright tests passed. The homepage test now checks that clearing empties the editable composer, removes Clear draft, disables Send and keeps the draft empty after navigating back. Chrome checked the workspace and comparison layout at 320, 390, 768, 1024, 1200, 1440 and 1920 pixels with no horizontal page or panel overflow. These were emulated widths. No Phase 09 work was started.

## Phase 09

- Implemented the nonpayable DiminRegistry in Solidity 0.8.28, with Foundry 1.8.6, a reproducibly generated ABI, pinned runtime code hash and a shared Solidity and Viem release ID vector. The contract namespaces commitments by sender and has no administrative override or deletion.
- Added read-only GET /api/registry/[id] and explicit lookups from Library and Verify. Server-side Viem 2.58.13 checks the configured network, deployed runtime, exact publisher binding and confirmation depth at a pinned block. The catalog manifest is recomputed independently of local file hashing. No new npm packages or database migrations were needed.
- Documented configuration, the API, per-process limits and trust assumptions in [REGISTRY.md](REGISTRY.md). Registry access is disabled by default. Local Anvil used an ephemeral loopback port and zero generated accounts. No public deployment, broadcast, wallet integration or private key handling was performed.
- Forge formatting, build and all eight tests passed, including two fuzz tests at 256 runs each and 6,144 invariant calls over 128 runs with zero unexpected reverts. The separate Anvil integration passed with ABI drift detection, publisher isolation, pinned evidence, cache, pending confirmations, match, mismatch, missing code and wrong code coverage.

### Phase 09 verification

Final pnpm check exited 0. Prettier, ESLint with zero warnings, strict type checking, 67/67 Vitest tests, 19/19 Python tests, the production build (17/17 generation steps) and 44/44 Playwright tests passed. The 320 px test now requests the registry status by keyboard and verifies the expected file SHA-256 remains in place when the registry is disabled. The local development library route also returned HTTP 200. No public chain was tested. Phase 10 has not started.

## Phase 10

- Reviewed server-side services, the public API, database access and provider integrations. Added shared origin and method checks, strict content and request limits, typed public projections, fixed API errors with request IDs and allowlisted JSON operational logs. Configuration readers are server-only. Public build variables are rejected and production client maps disabled.
- Added migration 0003 and its reviewed checksum for atomic minute reservations, bounded cleanup and a shared paid allowance that survives HMAC rotation. Verified a fresh database and upgrade paths in disposable PostgreSQL. The development and production databases were not migrated. Existing roles need the timeout settings separately.
- Paid inference requires an explicit HTTPS origin, Vercel production identity, trusted platform ingress, working shared counters, an approved model, consent and budget. The one-question payload keeps previous turns out of provider requests. Failed counters disable paid generation. A fixed 20-cent reservation is an admission policy. Review the model pricing and set an independent billing cap.
- Added CSP with a new nonce per dynamically rendered document, browser security headers, branded loading and error boundaries and privacy disclosures. First browser runs exposed premature composer interaction, missing fragment targets and a no-script homepage hidden by a streaming placeholder. Kept route-specific loading pages, restored the server-rendered homepage and added fragment recovery for the monitor and guide.
- See [SECURITY.md](SECURITY.md) for threat assumptions, retention, known limitations, rollout and recovery. No public deployment, paid calls or independent security audit were performed.

### Phase 10 verification

The final pnpm check exited 0. Prettier, ESLint with zero warnings, strict TypeScript, 75/75 Vitest tests, 19/19 Python tests, the Next.js production build and 47/47 Chrome tests passed. Browser checks covered CSP, unique per-document script nonces, API errors, client configuration markers, absence of production source maps, WebGL, workers, fragment navigation, no-script rendering and workspace commands. Next reports the 64 KiB proxy buffer setting as experimental. The 32 KiB streaming request limit is enforced separately. The local Anvil test and 8/8 Forge tests passed separately. pnpm audit reported no known vulnerabilities. Rollout still requires a reviewed database upgrade, role timeout settings, trusted deployment configuration and operator-controlled log retention. Phase 11 has not started.

## Phase 11 · Final design polish, performance and QA

- Preserved the original brand artwork and palette. Reviewed 110 production route and viewport combinations, 200% browser zoom, touch, keyboard, and reduced motion. Refined narrow metadata labels, landscape layout, tree controls, workspace landmark names, and status navigation.
- Adjusted the procedural canopy, root joins, lighting, camera, pointer response and scroll poses. Reduced compact leaf geometry and redundant frame work. Resolved a reduced-motion hydration mismatch and duplicate initial requests. Reused revision totals and typed database lookups.
- Added 13 Playwright regression journeys with automated accessibility checks and a read-only CI workflow. The frozen install, format check, lint, type check, production build, 75 Vitest tests, 19 Python tests, 60 Playwright tests, eight Forge tests and local Anvil integration passed. Original brand files are unchanged.
- [QA results and limitations](QA.md) include the outstanding React development refresh retention, stable 12-cycle production sample, ESLint peer constraint and unmeasured field INP. No deployment or subsequent phase started.

## Phase 12 · GitHub, Vercel aur Neon release preparation

- Repository root par Next.js App Router, Node 26.x, pnpm 11.25.0 aur frozen build configure kiya. Private inputs, reports, offline tools aur contract outputs ke exclusions add kiye. Original assets aur generated registry ABI preserve kiye.
- Public metadata, canonical links, OG image, robots aur sitemap add kiye. Preview ki origin policy ko Vercel system URLs aur test database tak limit kiya. Production ko alag pooled URL chahiye. Direct migrations ke liye isolated `db:release` command hai. Build migration nahi chalata.
- [Runbook](DEPLOY.md), [blank environment matrix](ENVIRONMENT.md), [security](SECURITY.md) aur [QA](QA.md) update kiye. Local production build, 80 unit/integration, 62 browser, 19 Python, 8 Forge aur 1 Anvil test pass. Local Preview aur Production simulations pass. Clean 185-file temporary source build bhi pass hua.
- Development Neon probe fail hua. Migration 0003 ka paid admission function missing hai. Existing dotenv credentials, hosted databases aur owner files unchanged hain. GitHub push, Vercel import, deployment, DNS changes aur hosted migrations nahi kiye. Release approvals pending hain.

### Phase 12 review

- Model detail ke canonical aur Open Graph links ab valid publisher source aur pinned revision preserve karte hain. Drafts, pagination aur comparison state link mein nahi jaate.
- Claude dikhane se pehle runtime permissions check hoti hain. Cancelled requests par readiness query rukti hai. CLI missing paid function ka safe reason deta hai.
- Build aur API origin checks align kiye. Local Next config se operator credentials hataye. Playwright aur release simulations ke liye service settings isolate ki.
- Frozen install, lint, typecheck, formatting, production build, release simulations aur audit pass. Vitest 83/83, Chrome 63/63, Python 19/19, Forge 8/8 aur local Anvil 1/1 pass. [Latest QA](QA.md) mein browser measurements aur limitations hain.
- **Open issue** — Read-only `pnpm db:check` fail hua. Development Neon mein `dimin.admit_paid(text,integer)` missing hai. Owner ko [migration ledger aur schema](NEON.md#when-the-paid-admission-function-is-missing) check karne hain. Hosted data, migrations, local dotenv aur original assets unchanged hain. Koi push, deploy ya next phase start nahi hua.

#### Review file inventory

- Release and origin checks — `release-env.mjs`, `src/server/security/rate.ts`, `tools/release.mjs`, `playwright.config.ts`.
- Shared links — `src/app/library/[id]/page.tsx`, `src/server/site.ts`.
- Database and AI readiness — `db/check.ts`, `src/server/db/health.ts`, `src/app/api/status/database/route.ts`, `src/server/ai/chat.ts`.
- Regression tests — `tests/unit/release.test.ts`, `tests/unit/security.test.ts`, `tests/e2e/release.spec.ts`.
- Documentation — `docs/NEON.md`, `docs/QA.md`, `docs/PROGRESS.md`. Local browser captures and measurement scripts stay under the ignored `screenshots/` directory.
