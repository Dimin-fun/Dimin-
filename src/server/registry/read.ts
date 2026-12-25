import "server-only";
import { createPublicClient, http, keccak256, zeroHash } from "viem";
import { registryAbi, registryCodeHash } from "../../shared/registry/contract";
import type { RegistryResult } from "../../shared/registry/result";
import type { RegistryConfig } from "./config";
import type { Release } from "./release";

// Bound the decoded response too, including chunked or compressed RPC replies.
async function boundedFetch(input: RequestInfo | URL, init?: RequestInit) {
  const response = await fetch(input, init);
  if (!response.ok || !response.body) {
    await response.body?.cancel();
    throw new Error("RPC unavailable");
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > 524288) {
      await reader.cancel();
      throw new Error("RPC response too large");
    }
    chunks.push(value);
  }
  return new Response(new Blob(chunks), { headers: { "content-type": "application/json" } });
}

export async function readCommitment(
  config: RegistryConfig,
  release: Release,
  signal: AbortSignal,
): Promise<RegistryResult> {
  if (config.name !== release.publisher) return { status: "untrusted_publisher" };
  try {
    signal.throwIfAborted();
    const client = createPublicClient({
      cacheTime: 0,
      transport: http(config.url, {
        retryCount: 0,
        timeout: 2500,
        fetchFn: boundedFetch,
        fetchOptions: { signal, redirect: "error", cache: "no-store", credentials: "omit" },
      }),
    });
    if ((await client.getChainId()) !== config.chainId) return { status: "wrong_chain" };
    const head = await client.getBlock({ blockTag: "latest" });
    if (
      !head.hash ||
      !/^0x[0-9a-fA-F]{64}$/.test(head.hash) ||
      head.number === null ||
      head.number < 0n
    )
      return { status: "unavailable" };
    const blockNumber = head.number;
    const address = config.contract;
    const code = await client.getCode({ address, blockNumber });
    if (!code || code === "0x") return { status: "missing_code" };
    if (keccak256(code) !== registryCodeHash) return { status: "wrong_code" };
    const [digest, height] = await client.readContract({
      address,
      abi: registryAbi,
      functionName: "lookup",
      args: [config.publisher, release.releaseId],
      blockNumber,
    });
    // Recheck the pinned block before reporting evidence, including absence.
    const pinned = await client.getBlock({ blockNumber });
    if (
      pinned.hash !== head.hash ||
      pinned.number !== blockNumber ||
      height > blockNumber ||
      (digest === zeroHash && height !== 0n)
    )
      return { status: "unavailable" };
    const evidence = {
      chainId: config.chainId,
      contract: address,
      publisher: config.publisher,
      releaseId: release.releaseId,
      manifestSha256: release.digest,
      block: blockNumber.toString(),
      blockHash: head.hash,
      required: config.confirmations,
    };
    if (digest === zeroHash) return { status: "missing", evidence };
    const confirmations = blockNumber - height + 1n;
    return {
      status:
        confirmations < BigInt(config.confirmations)
          ? "pending"
          : digest.slice(2) === release.digest
            ? "match"
            : "mismatch",
      evidence: {
        ...evidence,
        record: {
          manifestSha256: digest.slice(2),
          registeredAtBlock: height.toString(),
          confirmations: confirmations.toString(),
        },
      },
    };
  } catch {
    return { status: "unavailable" };
  }
}
