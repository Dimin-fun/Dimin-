export const registryLabels = {
  disabled: "Registry disabled",
  invalid_configuration: "Registry configuration invalid",
  wrong_chain: "Unexpected network",
  missing_code: "Contract code missing",
  wrong_code: "Contract identity mismatch",
  untrusted_publisher: "Untrusted publisher",
  missing_manifest: "Canonical manifest unavailable",
  catalog_unavailable: "Catalog unavailable",
  unavailable: "Network unavailable",
  missing: "Missing record",
  pending: "Pending confirmation",
  mismatch: "Digest mismatch",
  match: "Registry match",
  invalid_request: "Invalid registry request",
  limited: "Registry request limit reached",
} as const;
export type State = keyof typeof registryLabels;

export type RegistryResult = {
  status: State;
  checkedAt?: string;
  evidence?: {
    chainId: number;
    contract: string;
    publisher: string;
    releaseId: string;
    manifestSha256: string;
    block: string;
    blockHash: string;
    required: number;
    record?: { manifestSha256: string; registeredAtBlock: string; confirmations: string };
  };
};
