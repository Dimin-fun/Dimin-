export type Check = "Verified" | "Mismatch" | "Pending" | "Unknown";
export type RecordSource = "index" | "publisher";
export type Artifact = {
  id: string;
  path: string;
  bytes: string;
  sha256: string;
  origin: string;
  status: Check;
  reference: string | null;
  checked: string | null;
};
export type Summary = {
  id: string;
  version: string;
  name: string;
  publisher: string;
  family: string | null;
  architecture: string | null;
  parameters: string | null;
  license: string | null;
  revision: string;
  source: string;
  observed: string | null;
  published: string | null;
  indexed: string | null;
  bytes: string | null;
  files: number;
  matched: number;
  pending: number;
  status: Check;
};
export type RegistryRecord = {
  network: string;
  transaction: string;
  contract: string;
  publisher: string;
  block: string;
  state: "pending" | "confirmed" | "orphaned";
  at: string;
};
export type Detail = Summary & {
  parent: string | null;
  evidence: string | null;
  manifest: string | null;
  format: number | null;
  anchor: RegistryRecord | null;
  history: {
    version: string;
    revision: string;
    indexed: string | null;
    published: string | null;
  }[];
  versions: number;
  artifacts: Artifact[];
};
export type Stats = {
  models: number;
  revisions: number;
  files: number;
  matched: number;
  pending: number;
  lastIndex: string | null;
};
export type Listing = { items: Summary[]; total: number; stats: Stats | null };
export type Envelope<T> = {
  source: RecordSource;
  asOf: string | null;
  freshness: "stale" | "recent" | "unknown";
  requestId: string;
  data: T;
};
export function freshness(value: string | null) {
  if (!value || !Number.isFinite(Date.parse(value)) || Date.parse(value) > Date.now())
    return "unknown";
  return Date.now() - Date.parse(value) > 86400000 ? "stale" : "recent";
}
export function coverage(matched: number, files: number) {
  if (!files) return "Unknown";
  const pct = (100 * matched) / files;
  return (
    (matched === files
      ? "100"
      : pct > 99.9
        ? ">99.9"
        : pct > 0 && pct < 0.1
          ? "<0.1"
          : Number(pct.toFixed(1))) + "%"
  );
}
export function sizeText(bytes: string | null) {
  if (bytes === null) return "Unknown";
  const n = Number(bytes);
  const unit = Math.min(6, Math.max(0, Math.floor(Math.log10(n || 1) / 3)));
  return (
    Number((n / 1000 ** unit).toFixed(2)) +
    " " +
    ["B", "kB", "MB", "GB", "TB", "PB", "EB"][unit]
  );
}
export function identifierOf(item: Summary) {
  return item.publisher + "/" + item.name;
}
export function modelPath(item: Pick<Summary, "id" | "version">, source: RecordSource) {
  return "/library/" + item.id + "?source=" + source + "&version=" + item.version;
}
