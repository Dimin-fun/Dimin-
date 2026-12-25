import "server-only";
import { getAddress, isAddress, zeroAddress, type Address } from "viem";
import { z } from "zod";
import { identifier } from "../../shared/manifest.js";
import { registryCodeHash } from "../../shared/registry/contract";
import { readFeature, readModes } from "../security/schemas";

type Environment = Record<string, string | undefined>;
export type RegistryConfig = {
  url: string;
  chainId: number;
  contract: Address;
  publisher: Address;
  name: string;
  confirmations: number;
};

export function registryConfig(env: Environment): RegistryConfig | null {
  if (!readModes({ REGISTRY_ENABLED: env.REGISTRY_ENABLED }).registry) return null;
  const feature = readFeature("registry", env);
  const { REGISTRY_ADDRESS: contract, REGISTRY_PUBLISHER: publisher } = feature;
  const name = identifier.safeParse(env.REGISTRY_PUBLISHER_NAME);
  const confirmations = z
    .string()
    .regex(/^[1-9]\d{0,3}$/)
    .transform(Number)
    .pipe(z.number().min(2).max(1024))
    .safeParse(env.REGISTRY_CONFIRMATIONS || "3");
  if (
    !name.success ||
    !confirmations.success ||
    !isAddress(contract) ||
    !isAddress(publisher) ||
    contract === zeroAddress ||
    publisher === zeroAddress ||
    getAddress(contract) === getAddress(publisher) ||
    feature.REGISTRY_CODE_HASH.toLowerCase() !== registryCodeHash
  )
    throw new Error("Invalid registry configuration");
  return {
    url: feature.RPC_URL,
    chainId: feature.EXPECTED_CHAIN_ID,
    contract: getAddress(contract),
    publisher: getAddress(publisher),
    name: name.data,
    confirmations: confirmations.data,
  };
}
