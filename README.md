# DIMIN

DIMIN is a field guide to AI model provenance. It helps you explore where open AI models come from: their sources, their revisions and the public evidence for each file. You can check a local model file against its published fingerprint directly in your browser, and the file never leaves your device.

The homepage, docs and catalog interpreter work without a database or an AI provider key.

## Features

- **Model tree.** An interactive Three.js tree follows a release through five stages, from source to file. Select a branch or use **Inspect models** to read publisher metadata. If WebGL 2 is missing, motion is reduced or frames are slow, the page shows an SVG illustration instead.
- **Monitor.** Follow changes across model releases. The tree, timeline and table share filters and selected revisions.
- **Library.** Browse models, versions and files. Select two revisions to compare them, view fingerprints and open **Verify file**.
- **Verify.** Hash a local file in the browser and compare it with the catalog fingerprint.
- **Research workspace.** Compare exact revisions, inspect public evidence and ask questions. The rule-based catalog interpreter needs no key. Local Ollama (development only) and Claude (opt-in) are optional.
- **Manifest registry (optional).** A read-only, on-chain registry compares public commitments against canonical catalog manifests. It is disabled by default.
- **Brand guide.** A searchable palette, contrast checker, type samples and original artwork downloads at `/docs/brand`.
- **Status.** `/status`, `GET /api/health` and `GET /api/status/database` report the web process and database access without leaking driver errors.

## Tech stack

| Area     | Tools                                                     |
| -------- | --------------------------------------------------------- |
| Web app  | Next.js 16, React 19, Tailwind CSS 4, Zustand, Zod        |
| Graphics | Three.js, React Three Fiber, Motion                       |
| Database | PostgreSQL on Neon, Drizzle ORM                           |
| AI       | Rule-based catalog interpreter, optional Ollama or Claude |
| Registry | Solidity (Foundry), viem                                  |
| Catalog  | Python 3.11+ standard library                             |
| Testing  | Vitest, Playwright, axe-core, PGlite                      |

## Requirements

- Node.js 26
- pnpm 11.25.0
- Python 3.11 or newer (catalog tools only)
- Foundry (registry only)

## Getting started

```bash
git clone https://github.com/Dimin-fun/Dimin-.git
cd Dimin-
pnpm install --frozen-lockfile
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000). The development server binds to loopback only. Stop it with `Ctrl+C`.

### Windows (PowerShell)

If PowerShell cannot find `pnpm` after a global install, add npm's global folder to `PATH` for the current window and use `pnpm.cmd`:

```powershell
npm.cmd install --global pnpm@11.25.0
$env:Path = "$((npm.cmd prefix -g).Trim());$env:Path"
pnpm.cmd install --frozen-lockfile
pnpm.cmd dev
```

### Environment variables

Every setting is optional for local development. To create a local file from the blank template without overwriting an existing one:

```bash
[ -f .env.local ] || [ -f .env ] || cp .env.example .env.local
```

Never prefix a secret with `NEXT_PUBLIC_`. Keep app, import and migration credentials separate. See [docs/ENVIRONMENT.md](docs/ENVIRONMENT.md) for every variable and its scope.

## Scripts

| Command                         | What it does                                        |
| ------------------------------- | --------------------------------------------------- |
| `pnpm dev`                      | Start the development server                        |
| `pnpm build` / `pnpm start`     | Build and serve the production app                  |
| `pnpm lint`                     | Run ESLint                                          |
| `pnpm typecheck`                | Run the TypeScript checks                           |
| `pnpm test`                     | Run unit tests with Vitest                          |
| `pnpm test:e2e`                 | Run Playwright browser tests                        |
| `pnpm test:catalog`             | Run the Python catalog tests                        |
| `pnpm test:registry`            | Build contracts and run the registry tests          |
| `pnpm check`                    | Run format, lint, typecheck, all tests and build    |
| `pnpm release:check`            | Check release settings                              |
| `pnpm db:generate`              | Generate migrations offline                         |
| `pnpm db:migrate`               | Apply reviewed migrations to a confirmed endpoint   |
| `pnpm db:check`                 | Check pooled runtime database access                |
| `pnpm catalog:import --dry-run` | Dry-run the catalog importer on the bundled example |

Browser tests use a production server on port 3101. Outside Windows, run `pnpm exec playwright install chromium` first.

## Project structure

```text
src/
  app/          Pages and API routes (monitor, library, verify, workspace, docs, status)
  components/   UI, layout, tree, catalog and workspace components
  config/       Brand, navigation and release snapshots
  server/       AI, catalog, database, registry and security services
  shared/       Code shared by client and server
db/             Schema, migrations and database scripts
contracts/      Solidity registry (Foundry)
tools/          Catalog importer, registry ABI and release tools
tests/          Unit, e2e and Python tests
docs/           Guides
```

## Documentation

| Topic                                   | Guide                                                 |
| --------------------------------------- | ----------------------------------------------------- |
| Deployment, Vercel, domain and rollback | [DEPLOY.md](docs/DEPLOY.md)                           |
| Environment variables                   | [ENVIRONMENT.md](docs/ENVIRONMENT.md)                 |
| Neon roles and database recovery        | [NEON.md](docs/NEON.md)                               |
| Security and privacy                    | [SECURITY.md](docs/SECURITY.md)                       |
| Catalog tools                           | [CATALOG.md](docs/CATALOG.md)                         |
| Explorer, API fields and integrity      | [EXPLORER.md](docs/EXPLORER.md)                       |
| Research workspace and AI providers     | [WORKSPACE.md](docs/WORKSPACE.md)                     |
| Manifest registry                       | [REGISTRY.md](docs/REGISTRY.md)                       |
| Brand colours and components            | [BRAND.md](docs/BRAND.md)                             |
| QA results and progress log             | [QA.md](docs/QA.md) · [PROGRESS.md](docs/PROGRESS.md) |

## Privacy

Local files are checked in your browser and are not uploaded. Workspace drafts live in memory only and are sent only when you submit them. No migration runs on startup or during the build. See [docs/SECURITY.md](docs/SECURITY.md) for details.

## Contributors

- [Dimin-fun/Dimin-](https://github.com/Dimin-fun/Dimin-)
