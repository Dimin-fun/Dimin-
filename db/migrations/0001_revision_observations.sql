ALTER TABLE "dimin"."revisions" ADD COLUMN "observed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "dimin"."revisions" ADD COLUMN "source_url" text;--> statement-breakpoint
ALTER TABLE "dimin"."revisions" ADD COLUMN "parameter_count" bigint;--> statement-breakpoint
ALTER TABLE "dimin"."revisions" ADD CONSTRAINT "revision_source" CHECK ("dimin"."revisions"."source_url" ~ '^https://[A-Za-z0-9.-]+(/[^[:space:]?#]*)?$');--> statement-breakpoint
ALTER TABLE "dimin"."revisions" ADD CONSTRAINT "revision_observation" CHECK (("dimin"."revisions"."source_url" is null) = ("dimin"."revisions"."observed_at" is null));--> statement-breakpoint
ALTER TABLE "dimin"."revisions" ADD CONSTRAINT "revision_parameters" CHECK ("dimin"."revisions"."parameter_count" >= 0);