# DIMIN catalog tools

Use Python 3.11 or later from the repository root. The Python tools use only the standard library. On systems where the interpreter is named `python3`, use that command instead of `python`. The Node importer uses the project's pinned dependencies. Run `pnpm install --frozen-lockfile` first.

## Inspect a public revision

The repository includes a [public metadata example](qwen-metadata.json) for the [Qwen publisher release](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct/tree/7ae557604adf67be50417f59c2c2f167def9a775). It describes only `model.safetensors`. No model file is included. The indicated license comes from the publisher's model card. Review the source and applicable license before using any model.

Run in PowerShell from `C:\Dimin`. Use fresh output names. The CLI refuses to overwrite existing files.

```powershell
New-Item -ItemType Directory -Force assets/incoming | Out-Null
python -m tools.catalog inspect Qwen/Qwen2.5-0.5B-Instruct --revision 7ae557604adf67be50417f59c2c2f167def9a775 --artifact model.safetensors --output assets/incoming/qwen.json
python -m tools.catalog manifest --metadata assets/incoming/qwen.json --output assets/incoming/qwen.manifest.json
pnpm catalog:import --dry-run assets/incoming/qwen.json
```

- Only exact public model IDs in [sources.json](../tools/catalog/sources.json) and immutable lowercase 40-hex revisions are accepted by inspection. New entries require explicit review of the publisher. A revision ID alone establishes no parent relationship.
- The tool issues one anonymous, TLS-validated request to the [Hugging Face Hub API](https://huggingface.co/docs/hub/api) for the pinned revision with file metadata. It rejects redirects, private, disabled and gated records, mismatched identity, unsupported response types and duplicate keys. Limits include a 5-second socket timeout, 15-second caller deadline, 2 MiB response and 1,000 artifacts. It never requests a file download or executes model code.
- Omit `--artifact` for the listing, or repeat it for an explicit subset. Each path refers to the exact revision. No inference about omitted files is made. The JSON export records the chosen subset. Use `--json` for machine-readable stdout. For long selections, use `--artifacts-stdin` instead of repeated flags and send a nonempty JSON array of relative paths on stdin. The input is limited to 2 MiB and 1,000 paths. This is how the importer avoids command-line length limits during refresh.
- Optional metadata uses JSON null and appears as **Unknown** in the human report. A single documented architecture and the upstream Safetensors total are retained when supplied. The observation timestamp is UTC and is separate from the release date. Git blob IDs, filenames and sizes never substitute for a SHA-256. A missing size or digest blocks manifest generation and import for that selection. Choose a documented subset explicitly or calculate a separate local manifest. Missing license information never implies permission.
- Each database revision is immutable. Decide which files belong to its receipt before applying. Reapplying a different subset under the same revision is a conflict.

## Verify files already on your computer

If you already have the exact file for the example, put its directory in `--root`. No upload occurs. The following commands use either the recorded publisher evidence or a manifest with an independently supplied expected digest.

```powershell
python -m tools.catalog verify --metadata docs/qwen-metadata.json --root C:\Models\Qwen
python -m tools.catalog verify --manifest assets/incoming/qwen.manifest.json --expected-digest ae6c3a782d319270a7b36bef5be9fa9de91a3cdb9a3e5a6bb8bb65ea924c625a --root C:\Models\Qwen
```

A local baseline can also be generated without the network. For example, if you have the model's `config.json`, these commands let you detect later changes to it.

```powershell
python -m tools.catalog manifest --model Qwen/Qwen2.5-0.5B-Instruct --revision 7ae557604adf67be50417f59c2c2f167def9a775 --root C:\Models\Qwen --file config.json --output assets/incoming/local.json
python -m tools.catalog verify --manifest assets/incoming/local.json --root C:\Models\Qwen
```

Repeat `--file` to include additional files. Only explicitly listed regular files are read. Use a stable directory under your control. Symlinks, reparse points, device names, traversal, absolute artifact names, duplicate names and case collisions are rejected. A size mismatch ends that file comparison before reading file contents. When sizes match, hashing reads 1 MiB chunks and reports progress to stderr. Ctrl+C cancels. The Python API also accepts a `cancelled` callback and a `progress(path, processed, total)` callback.

Exit 0 means the selected command succeeded. For verification, all listed files matched the supplied reference. Exit 1 indicates a mismatch. Exit 2 indicates an invalid or incomplete operation, including a missing file or unavailable provider. Exit 130 indicates cancellation. A comparison against your own baseline tells you only whether those bytes changed. An independent conclusion needs a separately trusted reference. A match says nothing about safety, model behavior or publisher authenticity beyond the reference.

## Canonical manifest v1

The Python implementation is in [manifest.py](../tools/catalog/manifest.py). [manifest.js](../src/shared/manifest.js) implements the same byte contract. The two test suites independently check the [TEST ONLY vector](../tests/fixtures/catalog/TEST-ONLY.json).

1. Exactly four top-level keys are allowed. `format` is `dimin.manifest.v1`. `model` is `publisher/name`. `revision` is the immutable revision. `files` has 1–1,000 entries. Identifiers use ASCII letters, digits, dots, underscores and hyphens, start with an alphanumeric character and never end in a dot. Each component is at most 120 characters.
2. Each file contains exactly `path`, `bytes` and `sha256`. Relative paths use the same ASCII alphabet per segment with forward slashes and a total limit of 1,024 characters. A file segment may begin with a dot, underscore or hyphen. Reject empty segments, trailing dots, Windows device names and file/directory conflicts.
3. Sizes are unsigned decimal strings from 0 through 9223372036854775807, without leading zeros except `"0"`. File SHA-256 is 64 lowercase hex characters over the complete raw file, including every byte and any file header.
4. Sort files by case-sensitive ASCII path. Sort object keys recursively by ASCII. This yields `files, format, model, revision` at the top and `bytes, path, sha256` within each file. Serialize compact UTF-8 JSON without BOM, whitespace between tokens or final newline. Exclude timestamps, machine paths, license, architecture and source references.
5. Hash exactly those canonical bytes with SHA-256. The verifier parses and canonicalizes manifest input before hashing. The digest of a pretty-printed export is unrelated. Prefer `--output` on Windows to avoid shell redirection transcoding. The stored receipt fingerprint deduplicates normalized metadata independently of the manifest and excludes observation time.

## Trusted server import

`pnpm catalog:import --dry-run` defaults to the bundled Qwen metadata. It validates the input and computes the commitment without connecting to a provider or database. Add `--refresh` to repeat inspection and compare the source, license, architecture, count and canonical digest. A dry run cannot predict database conflicts.

To apply, first follow [Neon setup](NEON.md), including the reviewed `0001_revision_observations` migration. Inject only `IMPORT_DATABASE_URL` into a trusted local job via a secret manager. This command intentionally does not load dotenv files. Confirm the pooled hostname for your disposable `dimin_dev` branch. Replace the placeholder below with that hostname alone.

```powershell
pnpm catalog:import --dry-run --refresh docs/qwen-metadata.json
pnpm catalog:import --apply --target YOUR_POOLED_DEV_HOST docs/qwen-metadata.json
```

Apply requires an explicit input, restricted `dimin_importer` login, matching target, development database and fresh publisher evidence. It refuses Vercel or production execution. Run it from a trusted checkout with a trusted Python interpreter. There is no HTTP import endpoint. Before writing, the importer checks that the three revision observation columns are accessible. A successful runtime health check alone cannot establish importer readiness. If the check fails, verify migration `0001_revision_observations` and the restricted role grants on the confirmed development branch. Zod rejects incomplete sources, duplicate artifacts, malformed sizes and unrecognized fields. The transaction inserts metadata and a manifest digest once. An identical replay retains the original observation time. Conflicting immutable records roll back. No importer operation writes verification checks or registry events.

## What is stored

| Concept             | Meaning                                                                                                                                                                 |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Model metadata      | Public names, source references, revision, license, file descriptions and observed facts. Neon can store this evidence.                                                 |
| Model weights       | Numerical tensors in model files. The tools do not download weights, deserialize files or store their contents.                                                         |
| Model inference     | Running a model to generate output. Reading metadata or hashing a file performs no inference.                                                                           |
| File verification   | Local comparison of file length and SHA-256 to a selected reference. A published digest alone is an assertion.                                                          |
| Registry commitment | A digest and accompanying reference that a registry could record. A commitment does not store or execute the model on-chain. This pipeline performs no registry writes. |

Run `pnpm test:catalog` for the offline Python tests, `pnpm test` for JavaScript and isolated PostgreSQL tests, or `pnpm check` for the complete project check. Test-only records live under `tests`. Local exports in `assets/incoming` are ignored by Git.
