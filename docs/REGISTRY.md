# Manifest registry

Open a model release in the library or select a public release in Verify. Choose **Check registry**. The app sends only the public catalog selection to the server. The local file checker is independent. It works with the registry disabled, without a wallet or a network provider.

A confirmed match means the catalog manifest and a commitment under the configured address agreed at the reported block. It does not prove authorship, ownership, model quality, safety, permission to use the files or the integrity of a visitor’s local copy. The registry stores no model weights or inference results. The server trusts its configured RPC for the chain view. It is not a light client.

## Reproduce locally

Use Foundry with Forge and Anvil on PATH, Solidity 0.8.28 and the repository's pnpm version. The tested Foundry version was 1.8.6. The contract is self-contained. No Solidity dependency download or signing material is required.

```sh
cd contracts
forge fmt --check
forge build
forge test
cd ..
pnpm registry:abi
pnpm test:registry
```

Foundry pins the compiler, Cancun target and optimizer settings. The generator reads the artifact and writes only the ABI and Keccak-256 runtime bytecode hash to `src/shared/registry/contract.ts`. Review changes to both. The integration command rebuilds, checks the generated file for drift and exercises the same endpoint implementation used by Next. Build artifacts, local caches and broadcast logs are ignored. Run the integration separately from `pnpm check` so the ordinary app suite can run without Foundry.

The integration starts a new Anvil child on a dynamic loopback port, chain 31337, zero generated accounts and no inherited RPC URL. Only the test harness uses local account impersonation and local deployment. It checks expected code, missing records, publisher isolation, confirmation depth, digest comparison and substituted runtime code. The child is stopped at teardown. There is no application write route or signer.

## Commitment format

Anyone can publish only within their own address namespace. The contract binds the address to `msg.sender`. It rejects zero keys and digests, repeat registrations and overwrites. The first registration stores the digest and block number and emits `Registered` with all three fields indexed. There is no privileged update, delete, upgrade, fallback, value receiver or external call. Lookup returns a zero digest for an absent record. Verification rejects a zero expected digest.

Compute the release identifier as `keccak256(abi.encode("dimin.release.v1", slug, revision))` with three Solidity strings and standard ABI encoding. Use the canonical lowercase catalog model slug, including publisher, and the complete lowercase 40-hex upstream revision. The trusted importer lowercases publisher/name, replaces runs of non-alphanumeric characters with one hyphen and removes the trailing hyphen. The opaque bytes32 key is distinct from the manifest hash. A new manifest format requiring a second commitment for the same revision needs a new release domain.

| Solidity and Viem test vector    | Value                                                                |
| -------------------------------- | -------------------------------------------------------------------- |
| Slug                             | `qwen-qwen2-5-0-5b-instruct`                                         |
| Revision                         | `7ae557604adf67be50417f59c2c2f167def9a775`                           |
| Release ID                       | `0x9afd8d363e5ccf768a606e9c78e5f823e56dd2cc4f680583afdcd59d400e9335` |
| Pinned snapshot manifest SHA-256 | `ae6c3a782d319270a7b36bef5be9fa9de91a3cdb9a3e5a6bb8bb65ea924c625a`   |

The digest commits to the exact canonical `dimin.manifest.v1` bytes produced by `src/shared/manifest.js`. The database path recomputes the digest from all files and requires agreement with the saved v1 manifest. The snapshot path uses its published file list. The two sources may cover different file sets. A test registration is not evidence of real publisher participation.

## Server configuration

Leave the registry fields blank for the default disabled state. Configure only after independently checking the deployment and the publisher identity. Never configure a private key. Restart after changing environment settings.

| Variable                  | Meaning                                                                                                                                                                |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `REGISTRY_ENABLED`        | Explicitly set to `true` to enable reads                                                                                                                               |
| `RPC_URL`                 | Owner-selected HTTPS endpoint without embedded user credentials. Local development and tests also allow an exact HTTP origin on 127.0.0.1, chain 31337, outside Vercel |
| `EXPECTED_CHAIN_ID`       | Positive decimal network ID                                                                                                                                            |
| `REGISTRY_ADDRESS`        | Independently verified, nonzero contract address                                                                                                                       |
| `REGISTRY_CODE_HASH`      | Expected deployed runtime Keccak-256 including 0x. Must equal the generated constant                                                                                   |
| `REGISTRY_PUBLISHER`      | Trusted nonzero publisher address, distinct from the registry                                                                                                          |
| `REGISTRY_PUBLISHER_NAME` | Exact case-sensitive catalog publisher bound independently to that address. One trusted publisher per configuration                                                    |
| `REGISTRY_CONFIRMATIONS`  | Inclusion counts as one. Default 3, allowed range 2–1024                                                                                                               |

For a future EVM deployment, independently verify the network ID, supported EVM version, provider, confirmation policy, exact runtime code and publisher binding through authoritative channels. A name such as Robinhood Chain alone supplies none of these trust inputs. No live chain, explorer or contract address is bundled. The app never follows RPC redirects or accepts an endpoint from the browser.

## HTTP interface

`GET /api/registry/[id]` takes a public model ID or slug. The default source is `index`. Specify the exact database revision UUID in `version`, or omit it for the latest indexed revision. For a pinned snapshot use `?source=publisher` and optionally its full upstream revision in `version`. Other parameters and repeated keys are rejected. The server never accepts a caller-supplied digest, account, contract or RPC URL.

| Status                                                                            | Interpretation                                                          |
| --------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| disabled                                                                          | No RPC or database lookup attempted                                     |
| invalid_configuration, wrong_chain, missing_code, wrong_code, untrusted_publisher | Trust requirements failed                                               |
| missing_manifest, catalog_unavailable                                             | No usable canonical reference or catalog access failed                  |
| unavailable                                                                       | Network failure, timeout, malformed response or changed block reference |
| missing                                                                           | No record under the expected publisher at the observed block            |
| pending                                                                           | Record exists with insufficient confirmations                           |
| mismatch, match                                                                   | Confirmed commitment differs from or equals the canonical digest        |
| invalid_request, limited                                                          | Request rejected by input or capacity limits                            |

Reads pin code and lookup to the same block number, then recheck its hash. The result includes observation time, block reference, contract, publisher, release ID and manifest digest when evidence exists. For a record it also includes the registered block, digest and confirmation count. Confirmation depth reduces exposure to reorganizations but cannot guarantee finality. Recheck after the cache interval for a fresh observation.

Requests are limited per server process to 120 per minute, six concurrent reads and a 512-character URL. Evidence is cached for ten seconds with at most 128 entries per process. Clients receive no-store responses. Each RPC has a 2.5-second deadline and a 512 KiB decoded response cap. The total read budget is six seconds. Distributed deployments should add an edge limit for a shared quota. No database migration or background registry synchronization is needed.
