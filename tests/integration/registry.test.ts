import { afterAll, beforeAll, it, expect } from "vitest";
import { spawn, type ChildProcess } from "node:child_process";
import { readFileSync } from "node:fs";
import {
  createTestClient,
  publicActions,
  walletActions,
  http,
  type Hex,
  type Address,
  keccak256,
} from "viem";
import { foundry } from "viem/chains";
import { registryAbi, registryCodeHash } from "../../src/shared/registry/contract";
import { loadRelease } from "../../src/server/registry/release";
import { createRegistryEndpoint } from "../../src/server/registry/api";

const id = "qwen-qwen2-5-0-5b-instruct";
const publisher = "0x1111111111111111111111111111111111111111";
const other = "0x2222222222222222222222222222222222222222";
let node: ChildProcess;
let url: string;
beforeAll(async () => {
  // Accept only the socket announced by our own ephemeral child. No inherited RPC URL.
  node = spawn(
    "anvil",
    [
      "--host",
      "127.0.0.1",
      "--port",
      "0",
      "--accounts",
      "0",
      "--chain-id",
      "31337",
      "--base-fee",
      "0",
      "--gas-price",
      "0",
      "--color",
      "never",
    ],
    {
      windowsHide: true,
      stdio: ["ignore", "pipe", "ignore"],
      env: {
        NODE_ENV: "test",
        PATH: process.env.PATH,
        SystemRoot: process.env.SystemRoot,
        USERPROFILE: process.env.USERPROFILE,
        HOME: process.env.HOME,
      },
    },
  );
  url = await new Promise<string>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Anvil startup timeout")), 10000);
    node.once("error", reject);
    node.once("exit", () => {
      clearTimeout(timer);
      reject(new Error("Local Anvil exited"));
    });
    let text = "";
    node.stdout!.on("data", (chunk) => {
      text = (text + chunk.toString()).slice(-512);
      const match = text.match(/Listening on 127\.0\.0\.1:([1-9]\d*)\s/);
      if (match) {
        clearTimeout(timer);
        resolve("http://127.0.0.1:" + match[1]);
      }
    });
  });
});
afterAll(() => {
  node?.kill();
});

it("reads a pinned local deployment, including publisher isolation, confirmations and mismatches", async () => {
  const client = createTestClient({
    mode: "anvil",
    chain: foundry,
    transport: http(url, { retryCount: 0, fetchOptions: { redirect: "error" } }),
  })
    .extend(publicActions)
    .extend(walletActions);
  expect(await client.getChainId()).toBe(31337);
  expect(await client.getAddresses()).toEqual([]);
  const { bytecode } = JSON.parse(
    readFileSync("contracts/out/DiminRegistry.sol/DiminRegistry.json", "utf8"),
  );
  for (const address of [publisher, other] as const)
    await client.impersonateAccount({ address });
  const receipt = async (hash: Hex) =>
    client.waitForTransactionReceipt({ hash, timeout: 4000, pollingInterval: 50 });
  const deployment = await receipt(
    await client.deployContract({
      abi: registryAbi,
      bytecode: bytecode.object,
      account: publisher,
      gasPrice: 0n,
    }),
  );
  const contract = deployment.contractAddress!;
  expect(deployment.status).toBe("success");
  expect(keccak256((await client.getCode({ address: contract }))!)).toBe(registryCodeHash);
  const release = (await loadRelease(
    id,
    { source: "publisher" },
    new AbortController().signal,
  ))!;
  const env = {
    NODE_ENV: "test",
    REGISTRY_ENABLED: "true",
    RPC_URL: url,
    EXPECTED_CHAIN_ID: "31337",
    REGISTRY_ADDRESS: contract,
    REGISTRY_PUBLISHER: publisher,
    REGISTRY_PUBLISHER_NAME: "Qwen",
    REGISTRY_CODE_HASH: registryCodeHash,
  };
  const check = async (extra: Record<string, string> = {}) => {
    const response = await createRegistryEndpoint({ ...env, ...extra })(
      new Request("http://localhost/api/registry/" + id + "?source=publisher"),
      id,
    );
    return response.json();
  };
  const write = async (account: Address, digest: Hex) => {
    const tx = await client.writeContract({
      account,
      address: contract,
      abi: registryAbi,
      functionName: "register",
      args: [release.releaseId, digest],
      gasPrice: 0n,
    });
    expect((await receipt(tx)).status).toBe("success");
  };
  expect((await check({ REGISTRY_ADDRESS: other })).status).toBe("missing_code");
  expect((await check({ REGISTRY_PUBLISHER_NAME: "Other" })).status).toBe(
    "untrusted_publisher",
  );
  expect((await check()).status).toBe("missing");
  await write(other, ("0x" + "1".repeat(64)) as Hex);
  expect((await check()).status).toBe("missing");
  await write(publisher, `0x${release.digest}`);
  const endpoint = createRegistryEndpoint(env);
  const cachedRead = async () =>
    (
      await endpoint(
        new Request("http://localhost/api/registry/" + id + "?source=publisher"),
        id,
      )
    ).json();
  const pending = await cachedRead();
  expect(pending.status).toBe("pending");
  await client.mine({ blocks: 2 });
  expect(await cachedRead()).toEqual(pending);
  const result = await check();
  expect(result.status).toBe("match");
  expect(result.evidence.record.confirmations).toBe("3");
  expect(result.evidence.blockHash).toEqual((await client.getBlock()).hash);
  expect((await check({ REGISTRY_PUBLISHER: other })).status).toBe("mismatch");
  await client.setCode({ address: contract, bytecode: "0x6000" });
  expect((await check()).status).toBe("wrong_code");
});
