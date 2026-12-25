import { releases } from "../../config/releases";

// Editorial family names only. Neither a shared trunk nor a fork asserts ancestry.
const families = new Map([
  ["Qwen/Qwen2.5-0.5B-Instruct", "Qwen2.5"],
  ["HuggingFaceTB/SmolLM2-360M-Instruct", "SmolLM2"],
  ["google/flan-t5-small", "FLAN-T5"],
  ["sentence-transformers/all-MiniLM-L6-v2", "MiniLM"],
]);
/** @param {typeof releases} records */
export function treeData(records) {
  return records.map((record) => {
    const publicId = record.publisher + "/" + record.name;
    return {
      ...record,
      publicId,
      family: families.get(publicId) ?? record.name,
      key: publicId + "@" + record.revision,
    };
  });
}
export const branches = treeData(releases);
