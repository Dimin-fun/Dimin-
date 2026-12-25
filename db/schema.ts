import { sql } from "drizzle-orm";
import {
  pgSchema,
  uuid,
  text,
  integer,
  bigint,
  timestamp,
  unique,
  index,
  foreignKey,
  check,
  primaryKey,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

const catalog = pgSchema("dimin");
const id = () => uuid("id").defaultRandom().primaryKey();
const time = (name: string) => timestamp(name, { withTimezone: true });
const now = (name: string) => time(name).notNull().defaultNow();
const digest = (col: AnyPgColumn) => sql`${col} ~ '^[0-9a-f]{64}$'`;
const url = (col: AnyPgColumn) => sql`${col} ~ '^https://[A-Za-z0-9.-]+(/[^[:space:]?#]*)?$'`;
const label = (col: AnyPgColumn) => sql`length(btrim(${col})) between 1 and 256`;

export const publishers = catalog.table(
  "publishers",
  {
    id: id(),
    name: text("name").notNull(),
    sourceUrl: text("source_url").notNull().unique(),
  },
  (t) => [check("publisher_name", label(t.name)), check("publisher_url", url(t.sourceUrl))],
);

export const models = catalog.table(
  "models",
  {
    id: id(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    publisherId: uuid("publisher_id")
      .notNull()
      .references(() => publishers.id),
    family: text("family"),
    architecture: text("architecture"),
    sourceUrl: text("source_url").notNull().unique(),
    license: text("license"),
    createdAt: now("created_at"),
    updatedAt: now("updated_at"),
  },
  (t) => [
    index("models_publisher_idx").on(t.publisherId),
    index("models_family_idx").on(t.family),
    check("model_name", label(t.name)),
    check(
      "model_slug",
      sql`${t.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(${t.slug}) <= 160`,
    ),
    check("model_url", url(t.sourceUrl)),
    check("models_times", sql`${t.updatedAt} >= ${t.createdAt}`),
  ],
);

export const revisions = catalog.table(
  "revisions",
  {
    id: id(),
    modelId: uuid("model_id")
      .notNull()
      .references(() => models.id),
    upstreamRevision: text("upstream_revision").notNull(),
    parentId: uuid("parent_id"),
    evidenceUrl: text("evidence_url"),
    publishedAt: time("published_at"),
    observedAt: time("observed_at"),
    sourceUrl: text("source_url"),
    parameterCount: bigint("parameter_count", { mode: "bigint" }),
    indexedAt: now("indexed_at"),
  },
  (t) => [
    unique("revision_identity").on(t.modelId, t.upstreamRevision),
    unique("revision_model_id").on(t.modelId, t.id),
    foreignKey({
      name: "parent_same_model",
      columns: [t.modelId, t.parentId],
      foreignColumns: [t.modelId, t.id],
    }),
    check("revision_identifier", label(t.upstreamRevision)),
    check("revision_source", url(t.sourceUrl)),
    check("revision_observation", sql`(${t.sourceUrl} is null) = (${t.observedAt} is null)`),
    check("revision_parameters", sql`${t.parameterCount} >= 0`),
    check(
      "revision_evidence",
      sql`${t.parentId} is null or (${t.parentId} <> ${t.id} and ${t.evidenceUrl} is not null)`,
    ),
    check("evidence_url", url(t.evidenceUrl)),
    index("revisions_page_idx").on(t.modelId, t.indexedAt.desc(), t.id.desc()),
    index("revisions_parent_idx").on(t.parentId),
  ],
);

export const artifacts = catalog.table(
  "artifacts",
  {
    id: id(),
    revisionId: uuid("revision_id")
      .notNull()
      .references(() => revisions.id),
    relativePath: text("relative_path").notNull(),
    bytes: bigint("bytes", { mode: "bigint" }).notNull(),
    sha256: text("sha256").notNull(),
    digestSource: text("digest_source").notNull(),
  },
  (t) => [
    unique("artifact_path").on(t.revisionId, t.relativePath),
    check("artifact_size", sql`${t.bytes} >= 0`),
    check("artifact_digest", digest(t.sha256)),
    check("artifact_source", sql`${t.digestSource} in ('publisher','computed','independent')`),
    check(
      "artifact_relative",
      sql`length(${t.relativePath}) between 1 and 1024 and ${t.relativePath} !~ '(^|/)([.]{1,2}|)(/|$)|[:[:cntrl:]]' and strpos(${t.relativePath},chr(92))=0`,
    ),
  ],
);

export const manifests = catalog.table(
  "manifests",
  {
    id: id(),
    revisionId: uuid("revision_id")
      .notNull()
      .references(() => revisions.id),
    formatVersion: integer("format_version").notNull(),
    digest: text("digest").notNull(),
    createdAt: now("created_at"),
  },
  (t) => [
    unique("manifest_version").on(t.revisionId, t.formatVersion),
    index("manifest_digest_idx").on(t.digest),
    check("manifest_digest", digest(t.digest)),
    check("manifest_format", sql`${t.formatVersion}>0`),
  ],
);

export const checks = catalog.table(
  "checks",
  {
    id: id(),
    artifactId: uuid("artifact_id")
      .notNull()
      .references(() => artifacts.id),
    method: text("method").notNull(),
    status: text("status").notNull(),
    evidenceRef: text("evidence_ref").notNull(),
    checkedAt: now("checked_at"),
  },
  (t) => [
    index("checks_history_idx").on(t.artifactId, t.checkedAt.desc()),
    check("check_method", sql`${t.method} in ('sha256','manifest','registry')`),
    check("check_status", sql`${t.status} in ('match','mismatch','inconclusive')`),
    check("check_reference", url(t.evidenceRef)),
    unique("check_event").on(t.artifactId, t.method, t.evidenceRef, t.checkedAt),
  ],
);

export const anchors = catalog.table(
  "anchors",
  {
    id: id(),
    manifestId: uuid("manifest_id")
      .notNull()
      .references(() => manifests.id),
    chainId: bigint("chain_id", { mode: "bigint" }).notNull(),
    contractAddress: text("contract_address").notNull(),
    expectedPublisher: text("expected_publisher").notNull(),
    txHash: text("tx_hash").notNull(),
    logIndex: integer("log_index").notNull(),
    blockNumber: bigint("block_number", { mode: "bigint" }).notNull(),
    state: text("state").notNull(),
    observedAt: now("observed_at"),
  },
  (t) => [
    unique("anchor_log").on(t.chainId, t.txHash, t.logIndex),
    index("anchors_manifest_idx").on(t.manifestId, t.state),
    check("anchor_position", sql`${t.chainId}>0 and ${t.blockNumber}>=0 and ${t.logIndex}>=0`),
    check(
      "anchor_fields",
      sql`${t.txHash} ~ '^0x[0-9a-f]{64}$' and ${t.contractAddress} ~ '^0x[0-9a-f]{40}$' and ${t.expectedPublisher} ~ '^0x[0-9a-f]{40}$'`,
    ),
    check("anchor_state", sql`${t.state} in ('pending','confirmed','orphaned')`),
  ],
);

export const importRuns = catalog.table(
  "import_runs",
  {
    id: id(),
    inputDigest: text("input_digest").notNull().unique(),
    revisionId: uuid("revision_id")
      .notNull()
      .references(() => revisions.id),
    importedAt: now("imported_at"),
  },
  (t) => [
    check("import_digest", digest(t.inputDigest)),
    index("imports_by_time").on(t.importedAt.desc()),
    index("imports_by_revision").on(t.revisionId),
  ],
);

export const rateWindows = catalog.table(
  "rate_windows",
  {
    subjectHash: text("subject_hash").notNull(),
    scope: text("scope").notNull(),
    windowStart: time("window_start").notNull(),
    expiresAt: time("expires_at").notNull(),
    hits: integer("hits").default(1).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.subjectHash, t.scope, t.windowStart] }),
    index("rate_expiry_idx").on(t.expiresAt),
    check("rate_hash", digest(t.subjectHash)),
    check("rate_scope", sql`${t.scope} ~ '^[a-z_]{1,32}$'`),
    check("rate_window", sql`${t.hits}>0 and ${t.expiresAt}>${t.windowStart}`),
  ],
);
