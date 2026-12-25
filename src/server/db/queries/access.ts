import "server-only";
import { sql } from "drizzle-orm";

// Inspect privileges via pg_catalog without scanning catalog records.
export function accessQuery(role: "dimin_runtime" | "dimin_importer") {
  const runtime = role === "dimin_runtime";
  return sql`select current_user = ${role}
   and not (rolsuper or rolcreaterole or rolcreatedb or rolbypassrls)
   and not exists(select 1 from pg_auth_members where member = r.oid)
   and not has_database_privilege(current_database(),'CREATE')
   and not has_schema_privilege('public','CREATE')
   and has_schema_privilege('dimin','USAGE')
   and not has_schema_privilege('dimin','CREATE')
   and has_function_privilege('dimin.reserve_window(text,text,integer)','EXECUTE') = ${runtime}
   and has_function_privilege('dimin.admit_paid(text,integer)','EXECUTE') = ${runtime}
   and not has_function_privilege('dimin.reserve_claude_day(text,integer)','EXECUTE')
   and (select bool_and(
     has_table_privilege('dimin.'||name,'SELECT') = (name <> 'rate_windows' and (name <> 'import_runs' or ${!runtime}))
     and has_table_privilege('dimin.'||name,'INSERT') = (${!runtime} and name not in ('checks','anchors','rate_windows'))
     and not has_table_privilege('dimin.'||name,'UPDATE,DELETE,TRUNCATE,TRIGGER,REFERENCES')
   ) from unnest(array['publishers','models','revisions','artifacts','manifests','checks','anchors','import_runs','rate_windows']) as tab(name))
   as permitted from pg_catalog.pg_roles r where rolname=current_user`;
}

// A Phase 05 database can pass all runtime grants but still lack importer fields.
export function importSchemaQuery() {
  return sql`select count(*) = 3 as ready
    from information_schema.columns
    where table_schema = 'dimin' and table_name = 'revisions'
    and column_name in ('observed_at','source_url','parameter_count')`;
}
