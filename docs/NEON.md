# DIMIN · Neon PostgreSQL

Next.js renders the homepage on demand without requiring a database connection. The database indicator on the homepage and Status requests `GET /api/status/database` when visible. This endpoint returns a noncached status document with a boolean `available`. HTTP 200 means the status was served. Inspect the boolean for database readiness. `GET /api/health` still checks only the web process. An available database does not imply a running feed or verified files.

## Connection boundaries

| Process                                  | Variable                | Required login   | Connection                                       |
| ---------------------------------------- | ----------------------- | ---------------- | ------------------------------------------------ |
| Next.js Node runtime and `pnpm db:check` | `DATABASE_URL`          | `dimin_runtime`  | Pooled Neon HTTP                                 |
| Vercel Preview runtime                   | `PREVIEW_DATABASE_URL`  | `dimin_runtime`  | Pooled Neon HTTP on the preview branch           |
| Local reviewed migration                 | `DATABASE_URL_UNPOOLED` | `dimin_migrator` | Direct Neon WebSocket session                    |
| Trusted metadata writer                  | `IMPORT_DATABASE_URL`   | `dimin_importer` | Pooled connection, one WebSocket session per job |

The runtime uses Drizzle's Neon HTTP adapter with a 4.5 second default timeout and no global connection pool. Web readiness checks also honor request cancellation and stop after two seconds. The CLI uses the default per query. The writer uses an interactive transaction. Both session-based clients close on completion. Configuration is checked only on use. No schema change runs during page rendering, build, startup, health checks or deployment.

Development uses a dedicated database named `dimin_dev` on an explicitly selected, disposable development branch. A production Vercel runtime accepts only `dimin_prod` with the restricted runtime login. An explicitly configured Vercel Preview accepts only PREVIEW_DATABASE_URL for a separate dimin_preview database. Preview must omit DATABASE_URL. Unknown Vercel targets and all Vercel migration and import jobs are blocked. See [the release guide](DEPLOY.md) for isolated operator sessions. The naming checks are safeguards, not proof of branch identity. Confirm the branch and hostname in Neon before provisioning anything.

## Set up an isolated development database

1. In the [Neon Console](https://console.neon.tech/), open or create the DIMIN project. Under **Branches**, create a development branch using an empty or schema-only source without production rows. Select that branch in **Tables** or **Databases** and create `dimin_dev`. Keep its admin owner separate from the three logins. Confirm the branch selector before every administrator action.
2. In **SQL Editor**, select that branch, `dimin_dev` and the administrator. Read [roles.sql](../db/roles.sql), then run it once for this fresh database. It creates three login roles without passwords and grants database CREATE only to the migration login among those roles. If a name already exists, stop and inspect its membership and grants. Do not reuse an owner login. [Neon role management](https://neon.com/docs/manage/roles) explains why ordinary roles should be created through SQL or a restricted role workflow.
3. In **Connect**, select `dimin_dev` and the administrator with connection pooling off. Copy the direct hostname only. Use a current psql client over TLS and enter the admin password interactively. Replace the host and admin placeholders. Avoid command-line passwords and saved SQL containing credentials.

   ```powershell
   psql "host=YOUR_DIRECT_HOST dbname=dimin_dev user=YOUR_ADMIN sslmode=require" -W
   ```

   Confirm `\conninfo`, then set three distinct passwords with psql's prompts. Save them in the appropriate secret manager.

   ```text
   \password dimin_runtime
   \password dimin_importer
   \password dimin_migrator
   \q
   ```

4. In **Connect**, select the target branch, database and appropriate login. Turn pooling **on** for runtime and importer and **off** for the migrator. Pooled hosts contain `-pooler` before the first dot. Use the exact supplied host, URL-encoded password, `sslmode=require` or `verify-full`, and `channel_binding=require` when supplied. Unrecognized or repeated URL options are rejected. See [Neon connection pooling](https://neon.com/docs/connect/connection-pooling) and [serverless sessions](https://neon.com/docs/serverless/serverless-driver).
5. Set `DATABASE_URL` in the ignored `.env.local` for development. The CLI reads `.env` and then `.env.local`, with shell variables taking precedence. Remove stale owner URLs from your local configuration when replacing them. Keep `DATABASE_URL_UNPOOLED` in the controlled migration process only and `IMPORT_DATABASE_URL` in the trusted import process only. Do not use `NEXT_PUBLIC_`, put secrets in Git or paste connection strings into chat. If several URLs are present during migration they must all point to the same endpoint after removing the pooling suffix.
6. From the repository root, install with `pnpm install --frozen-lockfile`. Verify the exact development hostname against Neon. In the controlled migration shell pass the hostname as the only argument. Use the direct hostname without the protocol, port, path or credentials.

   ```powershell
   pnpm db:generate
   pnpm db:migrate YOUR_DIRECT_HOST
   pnpm db:migrate YOUR_DIRECT_HOST
   ```

   The first run applies four approved migrations to a fresh database. Earlier branches require the remaining migrations in order. Phase 10 replaces runtime access to the old quota function with `dimin.admit_paid` and narrows minute scopes. Apply the timeout settings from db/roles.sql independently to existing roles. The second run should apply zero. Missing confirmation, an incorrect database, a pooled migration host or a non-migrator login fails closed. Run `pnpm db:check` in the runtime environment and expect exit 0. Exit 1 indicates unavailable connectivity, configuration, schema or permissions. Restart the local server after URL changes, then use [Status](http://127.0.0.1:3000/status) or **Retry** on the homepage.

## Permissions and data

- `dimin_migrator` creates the private `dimin` and `dimin_meta` schemas. No app credential needs DDL. Do not grant extra role memberships, superuser attributes or schema CREATE to the service accounts.
- `dimin_runtime` can read the seven public metadata tables and call `dimin.reserve_window` and `dimin.admit_paid`. The function uses a fixed search path, takes a pseudonymous 64-hex subject and atomically reserves capacity for a one-minute bucket. Neither service role has direct access to rate rows. Traffic triggers bounded cleanup using the expiry index. Schedule owner-managed cleanup for idle periods and review [retention and recovery](SECURITY.md).
- `dimin_importer` can read public metadata and import receipts and append publishers, models, revisions, artifacts, manifests and receipts. It cannot modify existing rows or assert global checks or anchors. The job-only `importRelease` function has no public route. The importer validates metadata and uses a transaction and input fingerprint to deduplicate retries. Conflicting revision data rolls back. See the [Phase 06 catalog guide](CATALOG.md) for the Python tools and explicit development import command. No automatic synchronization is enabled.
- A revision can refer only to a previously inserted revision of the same model, with an HTTPS evidence link. Parent ordering and immutable revision rows prevent cycles. Unknown publication times are nullable. Artifact size uses PostgreSQL bigint and a decimal string at the input boundary. Store public metadata only. No prompts, IP addresses, credentials, wallet secrets or private file payloads belong in the catalog.
- Registry entries use the network, transaction hash and log position as the event identity. Storing a reference does not verify it. Optional registry reads are described in [REGISTRY.md](REGISTRY.md).

## Change management and recovery

`pnpm db:generate` runs [Drizzle Kit generation](https://orm.drizzle.team/docs/drizzle-kit-generate) against `db/schema.ts` and the checked-in snapshots without credentials. Review any new SQL and policies manually. The first migration includes custom schema creation, triggers, counters and grants. Keep these in migration review even if they are outside Drizzle's snapshot. Separate SQL statements with the Drizzle breakpoint marker. The runner accepts only ordered, reviewed migration names and LF-normalized SHA-256 checksums recorded in `db/runner.ts`. Use a new forward migration for a repair. Never change an applied migration or bypass a checksum failure.

The runner takes a transaction-scoped advisory lock, sets bounded timeouts and writes its ledger in the same transaction. On failure, inspect the branch and ledger under administrator control and fix the cause before retrying. After an ambiguous disconnect, check the ledger and rerun the same approved command. For committed errors, preserve the original branch and test a new corrective migration on a recovery branch first. This development runner does not support production changes.

For Vercel Production, set only the restricted pooled production URL under **Project Settings → Environment Variables → Production** after a separate approved production provisioning process. Keep automatic Neon variable injection out of previews and remove inherited production values. Do not add database URLs to build scripts. Keep Vercel system environment variables enabled. Restart or redeploy after changes. No cloud provisioning or deployment is performed by these commands.

## When the paid admission function is missing

If `pnpm db:check` reports this condition, the runtime connection reached PostgreSQL but could not find `dimin.admit_paid(text,integer)`. The public readiness endpoint reports unavailable. Claude stays unavailable while its database checks fail. The catalog interpreter and local file checks remain usable.

Have the database owner confirm the exact branch and database, then compare `dimin_meta.migrations` with the approved tags and checksums in `db/runner.ts`. The runtime role does not need access to the migration ledger. A missing function alone cannot establish whether a migration is pending.

- If `0003_bounded_usage` is pending, review [the SQL](../db/migrations/0003_bounded_usage.sql) and follow the approved migration procedure for that environment after authorization.
- If the ledger already contains the migration or checksums differ, stop and investigate schema drift on a recovery branch. Keep the original ledger intact.
- After an authorized repair, rerun `pnpm db:check` as the pooled runtime user and verify the readiness boolean. Never give the app the migration login.

## Local verification

`pnpm test` starts disposable in-memory PostgreSQL via PGlite, exercises the actual reviewed migration and SQL permissions under separate roles and mocks Neon HTTP transport. No Neon account is required. Browser tests start the app with blank database URLs and test degraded service and retry. A successful isolated run cannot confirm a remote endpoint, credentials or branch selection.
