// Hand-checked public Hugging Face /api/models/{id}?blobs=true responses.
// Single model.safetensors file per revision. No index, model weights or verification claims.
export const releases = [
  {
    publisher: "Qwen",
    name: "Qwen2.5-0.5B-Instruct",
    architecture: "Qwen2ForCausalLM",
    parameters: 494032768,
    bytes: 988097824,
    revision: "7ae557604adf67be50417f59c2c2f167def9a775",
  },
  {
    publisher: "HuggingFaceTB",
    name: "SmolLM2-360M-Instruct",
    architecture: "LlamaForCausalLM",
    parameters: 361821120,
    bytes: 723674912,
    revision: "a10cc1512eabd3dde888204e902eca88bddb4951",
  },
  {
    publisher: "google",
    name: "flan-t5-small",
    architecture: "T5ForConditionalGeneration",
    parameters: 76961152,
    bytes: 307867048,
    revision: "0fc9ddf78a1e988dac52e2dac162b0ede4fd74ab",
  },
  {
    publisher: "sentence-transformers",
    name: "all-MiniLM-L6-v2",
    architecture: "BertModel",
    parameters: 22713728,
    bytes: 90868376,
    revision: "1110a243fdf4706b3f48f1d95db1a4f5529b4d41",
  },
].map((record) => ({
  ...record,
  license: "Apache-2.0",
  file: "model.safetensors",
  source: `https://huggingface.co/${record.publisher}/${record.name}/tree/${record.revision}`,
}));

export function searchReleases(query: string) {
  const terms = query.toLowerCase().trim().split(/\s+/);
  return releases.filter(({ name, publisher, architecture, license, revision }) => {
    const fields = [name, publisher, architecture, license, revision].join(" ").toLowerCase();
    return terms.every((term) => fields.includes(term));
  });
}
