import "server-only";
import { labels, responseSchema, type Ask, type Reply, type Source } from "../../shared/chat";
import { registry } from "./registry";
export function reply(answer: string, sources: Source[] = [], panel?: Reply["panel"]): Reply {
  return responseSchema.parse({
    answer,
    engine: "catalog",
    provider: labels.catalog,
    sources,
    sourceIds: sources.map((x) => x.key),
    panel,
    at: new Date().toISOString(),
  });
}
const help =
  "I couldn’t match that question to a catalog search. Try “Search Qwen” or choose a release and ask “List files”.";
function license(r: Source) {
  const label = r.license;
  if (!label)
    return r.name + " has no documented license here. Check its publisher’s terms before use.";
  const meaning =
    label.toLowerCase() === "apache-2.0"
      ? "Apache 2.0 permits use, modification and redistribution under conditions including keeping the license and applicable notices and marking changed files."
      : label.toLowerCase() === "mit"
        ? "MIT permits reuse and modification with the copyright and permission notice."
        : "Review the license text in the publisher’s repository for conditions.";
  return r.name + " lists " + label + ". " + meaning;
}
export async function interpret({ question, selections }: Ask, signal: AbortSignal) {
  const tools = registry(signal);
  const query = question.trim().replace(/[?!.]+$/, "");
  if (!selections.length && /^(hi|hey|hello|namaste)( dimin)?$/i.test(query))
    return reply(
      "Hi! I can help you find models, compare revisions or check files. Try “Search Qwen” or “Explain verification”.",
    );
  const search =
    /^(?:search|find|list models|show models|browse)\b(?:\s+(?:models|for)\b)?\s*(.*)$/i.exec(
      query,
    );
  const verification =
    /verif|integrity|checksum|digest|fingerprint|sha-?256|manifest|mismatch/i.test(query);
  const comparison = /compar|versus|\bvs\b|difference/i.test(query);
  const rows = await tools.lookupModel({ q: search?.[1]?.slice(0, 256) ?? "" });
  const named = rows.filter(
    (r) =>
      query.toLowerCase().includes(r.name.toLowerCase()) ||
      query.toLowerCase().includes(r.revision) ||
      query
        .toLowerCase()
        .split(/[^a-z0-9.]+/)
        .some(
          (word) =>
            word.length >= 4 &&
            r.name.toLowerCase().startsWith(word) &&
            rows.filter((x) => x.name.toLowerCase().startsWith(word)).length === 1,
        ),
  );
  const ids = selections.length ? selections : named.slice(0, 2).map((r) => r.key);
  const selected = search ? [] : await tools.getPublishedSources({ ids });
  if (search || /^(?:models|catalog|list|show all models)$/i.test(query)) {
    return rows.length
      ? reply(
          "Found " +
            rows.length +
            (rows.length === 1
              ? " matching publisher snapshot."
              : " matching publisher snapshots.") +
            " Select a revision to inspect its evidence.",
          rows,
          { kind: "models", ids: rows.map((r) => r.key) },
        )
      : reply(
          "No matching publisher snapshots. Try a different name or select an indexed release in the model library.",
        );
  }
  if (comparison) {
    if (ids.length !== 2)
      return reply(
        "Select two revisions to compare. You can select different revisions of the same model. Compare the file lists and licenses separately.",
        selected,
      );
    const pair = await tools.compareRevisions({ ids });
    return reply(pair.text, pair.rows, { kind: "comparison", ids: [ids[0], ids[1]] });
  }
  if (verification)
    return reply(await tools.explainVerification({ ids }), selected, {
      kind: "verification",
      ids,
    });
  if (/\b(files?|artifacts?|weights?)\b/i.test(query)) {
    if (!ids.length)
      return reply(
        "Select a revision to list its artifacts. Weight files commonly use .safetensors. A filename alone cannot establish file contents.",
      );
    const files = await tools.getArtifacts({ key: ids[0] });
    return reply(
      "Showing " +
        files.length +
        " of " +
        selected[0].files +
        " listed files for " +
        selected[0].name +
        ". Open the release for the full list.",
      [selected[0]],
      { kind: "files", files, ids: [ids[0]] },
    );
  }
  if (/licen[cs]|permissions|redistribut/i.test(query))
    return reply(
      selected.length
        ? selected.map(license).join("\n\n")
        : "Select a release for its license. Check the exact revision for use, modification and redistribution terms.",
      selected,
    );
  if (
    /metadata|details|architecture|parameter|publisher|source|evidence|revision|about/i.test(
      query,
    ) ||
    named.length
  ) {
    return selected.length
      ? reply(
          "Here is the published metadata for your selection. Missing values are marked unknown.",
          selected,
          { kind: "models", ids },
        )
      : reply("Select a release or search for a model name first.");
  }
  const matches = await tools.lookupModel({ q: query.slice(0, 256) });
  if (matches.length && query)
    return reply("Matching publisher snapshots", matches, {
      kind: "models",
      ids: matches.map((x) => x.key),
    });
  return reply(help, selected);
}
