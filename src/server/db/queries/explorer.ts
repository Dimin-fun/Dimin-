import "server-only";
import { z } from "zod";
import { sql } from "drizzle-orm";
import type { Filters, Selection } from "../../catalog/params";

// Only file checks qualify. Competing references cannot mask a mismatch.
// Inconclusive observations never replace a conclusive observation.
const evidence = sql`left join lateral (
 select count(*) attempts, bool_or(status='mismatch') failed, bool_or(status='match') matched,
 (array_agg(evidence_ref order by status='mismatch' desc,status='match' desc,checked_at desc,id))[1] ref,
 (array_agg(checked_at order by status='mismatch' desc,status='match' desc,checked_at desc,id))[1] checked
 from (select distinct on (evidence_ref) id,status,evidence_ref,checked_at from dimin.checks
 where artifact_id=a.id and method='sha256'
 order by evidence_ref,(status='inconclusive'),checked_at desc,id desc) latest
) c on true`;
const verdict = sql`case when c.failed then 'Mismatch' when c.matched then 'Verified'
 when c.attempts=0 and a.digest_source='publisher' then 'Pending' else 'Unknown' end`;

// Reading optional fields through the row JSON keeps the read-only path compatible
// with a database awaiting the observation migration. Missing fields remain null.
const columns = sql`m.id,m.name,p.name publisher,m.license,m.architecture,m.family,r.id version,
r.upstream_revision revision,r.indexed_at indexed,r.published_at published,
to_jsonb(r)->>'observed_at' observed,to_jsonb(r)->>'parameter_count' parameters,
coalesce(to_jsonb(r)->>'source_url',m.source_url) source`;
const joins = sql`from dimin.models m join dimin.publishers p on p.id=m.publisher_id
 join dimin.revisions r on r.model_id=m.id`;
const rollup = sql`count(*)::int files,sum(bytes)::text bytes,count(*) filter(where status='Verified')::int matched,
 count(*) filter(where status='Pending')::int pending,
 case when bool_or(status='Mismatch') then 'Mismatch'
 when count(*)>0 and bool_and(status='Verified') then 'Verified'
 when bool_or(status='Pending') then 'Pending' else 'Unknown' end status`;
export const inventory = sql`select (select count(*)::int from dimin.models) models,
 count(*)::int revisions,max(indexed_at) "lastIndex" from dimin.revisions`;
const order = {
  recent: sql`indexed desc`,
  name: sql`lower(name)`,
  publisher: sql`lower(publisher),lower(name)`,
  largest: sql`bytes::numeric desc nulls last`,
  smallest: sql`bytes::numeric nulls last`,
};
export function collectionQuery(f: Filters, monitor: boolean) {
  const conditions = [];
  for (const [key, col] of Object.entries({
    publisher: sql`publisher`,
    family: sql`family`,
    license: sql`license`,
    revision: sql`revision`,
  }) as [keyof Filters, ReturnType<typeof sql>][]) {
    if (f[key]) conditions.push(sql`strpos(lower(${col}),lower(${f[key]}::text))>0`);
  }
  for (const word of f.q?.split(/\s+/) ?? [])
    conditions.push(
      sql`strpos(lower(concat_ws(' ',publisher||'/'||name,family,architecture,license,revision)),lower(${word}::text))>0`,
    );
  if (f.status) conditions.push(sql`status=${f.status}`);
  if (f.minBytes || f.maxBytes)
    conditions.push(
      sql`exists(select 1 from dimin.artifacts b where b.revision_id=version and b.bytes between ${f.minBytes ?? "0"}::bigint and ${f.maxBytes ?? "9223372036854775807"}::bigint)`,
    );
  return sql`with files as (select a.revision_id,a.bytes,${verdict} status from dimin.artifacts a ${evidence}),
 totals as (select revision_id,${rollup} from files group by revision_id),
 releases as (select ${columns},coalesce(t.files,0) files,t.bytes,coalesce(t.matched,0) matched,coalesce(t.pending,0) pending,coalesce(t.status,'Unknown') status
 ${joins} left join totals t on t.revision_id=r.id),
 filtered as (select ${monitor ? sql` ` : sql`distinct on (id)`} * from releases
 ${conditions.length ? sql`where ${sql.join(conditions, sql` and `)}` : sql` `}
 order by id,indexed desc,version desc)
 select (select row_to_json(stats) from (select i.*,x.files,x.matched,x.pending from (${inventory}) i cross join
 (select coalesce(sum(files),0)::int files,coalesce(sum(matched),0)::int matched,coalesce(sum(pending),0)::int pending from totals) x) stats) stats,
 (select count(*)::int from filtered) total,
 coalesce((select json_agg(page) from (select * from filtered order by ${order[f.sort]},version desc limit ${f.limit} offset ${f.cursor}) page),'[]') items`;
}
export function detailQuery(id: string, f: Selection) {
  return sql`with chosen as (select ${columns},r.evidence_url evidence,parent.upstream_revision parent
 ${joins} left join dimin.revisions parent on r.parent_id=parent.id
 where ${z.uuid().safeParse(id).success ? sql`m.id=${id}::uuid` : sql`m.slug=${id}`}
 ${f.version ? (z.uuid().safeParse(f.version).success ? sql`and r.id=${f.version}::uuid` : sql`and r.upstream_revision=${f.version}`) : sql` `}
 order by r.indexed_at desc,r.id desc limit 1),
 files as (select a.id,a.relative_path path,a.bytes,a.sha256,a.digest_source origin,
 ${verdict} status,c.ref reference,c.checked from dimin.artifacts a ${evidence} where a.revision_id=(select version from chosen))
 select row_to_json(detail) item from (
 select d.*,t.*,v.digest manifest,v.format_version format,
 (select json_build_object('network',chain_id::text,'transaction',tx_hash,'publisher',expected_publisher,'block',block_number::text,'contract',contract_address,'state',state,'at',observed_at)
 from dimin.anchors where manifest_id=v.id order by observed_at desc,id desc limit 1) anchor,
 (select count(*)::int from dimin.revisions where model_id=d.id) versions,
 coalesce((select json_agg(h) from (select id version,upstream_revision revision,indexed_at indexed,published_at published from dimin.revisions where model_id=d.id order by indexed_at desc,id desc limit 50 offset ${f.history}) h),'[]') history,
 coalesce((select json_agg(file) from (select id,path,bytes::text,sha256,origin,status,reference,checked from files order by path limit ${f.limit} offset ${f.cursor}) file),'[]') artifacts
 from chosen d cross join (select ${rollup} from files) t
 left join lateral (select * from dimin.manifests where revision_id=d.version order by format_version desc limit 1) v on true) detail`;
}
