CREATE SCHEMA dimin;
--> statement-breakpoint
CREATE TABLE "dimin"."anchors" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"manifest_id" uuid NOT NULL,
	"chain_id" bigint NOT NULL,
	"contract_address" text NOT NULL,
	"expected_publisher" text NOT NULL,
	"tx_hash" text NOT NULL,
	"log_index" integer NOT NULL,
	"block_number" bigint NOT NULL,
	"state" text NOT NULL,
	"observed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "anchor_log" UNIQUE("chain_id","tx_hash","log_index"),
	CONSTRAINT "anchor_position" CHECK ("dimin"."anchors"."chain_id">0 and "dimin"."anchors"."block_number">=0 and "dimin"."anchors"."log_index">=0),
	CONSTRAINT "anchor_fields" CHECK ("dimin"."anchors"."tx_hash" ~ '^0x[0-9a-f]{64}$' and "dimin"."anchors"."contract_address" ~ '^0x[0-9a-f]{40}$' and "dimin"."anchors"."expected_publisher" ~ '^0x[0-9a-f]{40}$'),
	CONSTRAINT "anchor_state" CHECK ("dimin"."anchors"."state" in ('pending','confirmed','orphaned'))
);
--> statement-breakpoint
CREATE TABLE "dimin"."artifacts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"revision_id" uuid NOT NULL,
	"relative_path" text NOT NULL,
	"bytes" bigint NOT NULL,
	"sha256" text NOT NULL,
	"digest_source" text NOT NULL,
	CONSTRAINT "artifact_path" UNIQUE("revision_id","relative_path"),
	CONSTRAINT "artifact_size" CHECK ("dimin"."artifacts"."bytes" >= 0),
	CONSTRAINT "artifact_digest" CHECK ("dimin"."artifacts"."sha256" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "artifact_source" CHECK ("dimin"."artifacts"."digest_source" in ('publisher','computed','independent')),
	CONSTRAINT "artifact_relative" CHECK (length("dimin"."artifacts"."relative_path") between 1 and 1024 and "dimin"."artifacts"."relative_path" !~ '(^|/)([.]{1,2}|)(/|$)|[:[:cntrl:]]' and strpos("dimin"."artifacts"."relative_path",chr(92))=0)
);
--> statement-breakpoint
CREATE TABLE "dimin"."checks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"artifact_id" uuid NOT NULL,
	"method" text NOT NULL,
	"status" text NOT NULL,
	"evidence_ref" text NOT NULL,
	"checked_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "check_event" UNIQUE("artifact_id","method","evidence_ref","checked_at"),
	CONSTRAINT "check_method" CHECK ("dimin"."checks"."method" in ('sha256','manifest','registry')),
	CONSTRAINT "check_status" CHECK ("dimin"."checks"."status" in ('match','mismatch','inconclusive')),
	CONSTRAINT "check_reference" CHECK ("dimin"."checks"."evidence_ref" ~ '^https://[A-Za-z0-9.-]+(/[^[:space:]?#]*)?$')
);
--> statement-breakpoint
CREATE TABLE "dimin"."import_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"input_digest" text NOT NULL,
	"revision_id" uuid NOT NULL,
	"imported_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "import_runs_input_digest_unique" UNIQUE("input_digest"),
	CONSTRAINT "import_digest" CHECK ("dimin"."import_runs"."input_digest" ~ '^[0-9a-f]{64}$')
);
--> statement-breakpoint
CREATE TABLE "dimin"."manifests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"revision_id" uuid NOT NULL,
	"format_version" integer NOT NULL,
	"digest" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "manifest_version" UNIQUE("revision_id","format_version"),
	CONSTRAINT "manifest_digest" CHECK ("dimin"."manifests"."digest" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "manifest_format" CHECK ("dimin"."manifests"."format_version">0)
);
--> statement-breakpoint
CREATE TABLE "dimin"."models" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"publisher_id" uuid NOT NULL,
	"family" text,
	"architecture" text,
	"source_url" text NOT NULL,
	"license" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "models_slug_unique" UNIQUE("slug"),
	CONSTRAINT "models_source_url_unique" UNIQUE("source_url"),
	CONSTRAINT "model_name" CHECK (length(btrim("dimin"."models"."name")) between 1 and 256),
	CONSTRAINT "model_slug" CHECK ("dimin"."models"."slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length("dimin"."models"."slug") <= 160),
	CONSTRAINT "model_url" CHECK ("dimin"."models"."source_url" ~ '^https://[A-Za-z0-9.-]+(/[^[:space:]?#]*)?$'),
	CONSTRAINT "models_times" CHECK ("dimin"."models"."updated_at" >= "dimin"."models"."created_at")
);
--> statement-breakpoint
CREATE TABLE "dimin"."publishers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"source_url" text NOT NULL,
	CONSTRAINT "publishers_source_url_unique" UNIQUE("source_url"),
	CONSTRAINT "publisher_name" CHECK (length(btrim("dimin"."publishers"."name")) between 1 and 256),
	CONSTRAINT "publisher_url" CHECK ("dimin"."publishers"."source_url" ~ '^https://[A-Za-z0-9.-]+(/[^[:space:]?#]*)?$')
);
--> statement-breakpoint
CREATE TABLE "dimin"."rate_windows" (
	"subject_hash" text NOT NULL,
	"scope" text NOT NULL,
	"window_start" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"hits" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "rate_windows_subject_hash_scope_window_start_pk" PRIMARY KEY("subject_hash","scope","window_start"),
	CONSTRAINT "rate_hash" CHECK ("dimin"."rate_windows"."subject_hash" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "rate_scope" CHECK ("dimin"."rate_windows"."scope" ~ '^[a-z_]{1,32}$'),
	CONSTRAINT "rate_window" CHECK ("dimin"."rate_windows"."hits">0 and "dimin"."rate_windows"."expires_at">"dimin"."rate_windows"."window_start")
);
--> statement-breakpoint
CREATE TABLE "dimin"."revisions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"model_id" uuid NOT NULL,
	"upstream_revision" text NOT NULL,
	"parent_id" uuid,
	"evidence_url" text,
	"published_at" timestamp with time zone,
	"indexed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "revision_identity" UNIQUE("model_id","upstream_revision"),
	CONSTRAINT "revision_model_id" UNIQUE("model_id","id"),
	CONSTRAINT "revision_identifier" CHECK (length(btrim("dimin"."revisions"."upstream_revision")) between 1 and 256),
	CONSTRAINT "revision_evidence" CHECK ("dimin"."revisions"."parent_id" is null or ("dimin"."revisions"."parent_id" <> "dimin"."revisions"."id" and "dimin"."revisions"."evidence_url" is not null)),
	CONSTRAINT "evidence_url" CHECK ("dimin"."revisions"."evidence_url" ~ '^https://[A-Za-z0-9.-]+(/[^[:space:]?#]*)?$')
);
--> statement-breakpoint
ALTER TABLE "dimin"."anchors" ADD CONSTRAINT "anchors_manifest_id_manifests_id_fk" FOREIGN KEY ("manifest_id") REFERENCES "dimin"."manifests"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dimin"."artifacts" ADD CONSTRAINT "artifacts_revision_id_revisions_id_fk" FOREIGN KEY ("revision_id") REFERENCES "dimin"."revisions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dimin"."checks" ADD CONSTRAINT "checks_artifact_id_artifacts_id_fk" FOREIGN KEY ("artifact_id") REFERENCES "dimin"."artifacts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dimin"."import_runs" ADD CONSTRAINT "import_runs_revision_id_revisions_id_fk" FOREIGN KEY ("revision_id") REFERENCES "dimin"."revisions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dimin"."manifests" ADD CONSTRAINT "manifests_revision_id_revisions_id_fk" FOREIGN KEY ("revision_id") REFERENCES "dimin"."revisions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dimin"."models" ADD CONSTRAINT "models_publisher_id_publishers_id_fk" FOREIGN KEY ("publisher_id") REFERENCES "dimin"."publishers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dimin"."revisions" ADD CONSTRAINT "revisions_model_id_models_id_fk" FOREIGN KEY ("model_id") REFERENCES "dimin"."models"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dimin"."revisions" ADD CONSTRAINT "parent_same_model" FOREIGN KEY ("model_id","parent_id") REFERENCES "dimin"."revisions"("model_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "anchors_manifest_idx" ON "dimin"."anchors" USING btree ("manifest_id","state");--> statement-breakpoint
CREATE INDEX "checks_history_idx" ON "dimin"."checks" USING btree ("artifact_id","checked_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "imports_by_time" ON "dimin"."import_runs" USING btree ("imported_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "imports_by_revision" ON "dimin"."import_runs" USING btree ("revision_id");--> statement-breakpoint
CREATE INDEX "manifest_digest_idx" ON "dimin"."manifests" USING btree ("digest");--> statement-breakpoint
CREATE INDEX "models_publisher_idx" ON "dimin"."models" USING btree ("publisher_id");--> statement-breakpoint
CREATE INDEX "models_family_idx" ON "dimin"."models" USING btree ("family");--> statement-breakpoint
CREATE INDEX "rate_expiry_idx" ON "dimin"."rate_windows" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "revisions_page_idx" ON "dimin"."revisions" USING btree ("model_id","indexed_at" DESC NULLS LAST,"id" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "revisions_parent_idx" ON "dimin"."revisions" USING btree ("parent_id");
--> statement-breakpoint
-- Parents must exist before their children, including in multi-row INSERTs.
-- Rejecting later edits makes that ordering permanent.
CREATE FUNCTION dimin.guard_revision() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN
    RAISE EXCEPTION 'revision is immutable' USING ERRCODE = '23514';
  END IF;
  IF NEW.parent_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM dimin.revisions WHERE id = NEW.parent_id AND model_id = NEW.model_id
  ) THEN
    RAISE EXCEPTION 'parent must already exist on this model' USING ERRCODE = '23503';
  END IF;
  RETURN NEW;
END
$$;
--> statement-breakpoint
CREATE TRIGGER immutable_revision BEFORE INSERT OR UPDATE OR DELETE ON dimin.revisions
FOR EACH ROW EXECUTE FUNCTION dimin.guard_revision();
--> statement-breakpoint
CREATE FUNCTION dimin.touch_model() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  NEW.updated_at = statement_timestamp();
  RETURN NEW;
END
$$;
--> statement-breakpoint
CREATE TRIGGER model_timestamp BEFORE UPDATE ON dimin.models
FOR EACH ROW EXECUTE FUNCTION dimin.touch_model();
--> statement-breakpoint
-- Atomic reservations. No direct access to stored pseudonyms for either service.
CREATE FUNCTION dimin.reserve_window(subject text, bucket text, ceiling integer) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  started timestamptz := date_trunc('minute', statement_timestamp());
BEGIN
  IF ceiling IS NULL OR ceiling < 1 THEN RETURN false; END IF;
  INSERT INTO dimin.rate_windows (subject_hash, scope, window_start, expires_at)
  VALUES (subject, bucket, started, started + interval '1 minute')
  ON CONFLICT (subject_hash, scope, window_start) DO UPDATE
    SET hits = dimin.rate_windows.hits + 1 WHERE dimin.rate_windows.hits < ceiling;
  RETURN FOUND;
END
$$;
--> statement-breakpoint
REVOKE ALL ON SCHEMA dimin FROM PUBLIC;
--> statement-breakpoint
REVOKE ALL ON ALL TABLES IN SCHEMA dimin FROM PUBLIC, dimin_runtime, dimin_importer;
--> statement-breakpoint
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA dimin FROM PUBLIC, dimin_runtime, dimin_importer;
--> statement-breakpoint
GRANT USAGE ON SCHEMA dimin TO dimin_runtime, dimin_importer;
--> statement-breakpoint
GRANT SELECT ON dimin.publishers, dimin.models, dimin.revisions, dimin.artifacts,
  dimin.manifests, dimin.checks, dimin.anchors TO dimin_runtime, dimin_importer;
--> statement-breakpoint
GRANT SELECT, INSERT ON dimin.import_runs TO dimin_importer;
--> statement-breakpoint
GRANT INSERT ON dimin.publishers, dimin.models, dimin.revisions, dimin.artifacts, dimin.manifests TO dimin_importer;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION dimin.reserve_window(text,text,integer) TO dimin_runtime;
