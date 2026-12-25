import "server-only";
import { runtimeDatabase } from "../client.ts";
import { revisionPage } from "../queries/catalog.ts";

export async function listRevisions(input: unknown) {
  try {
    return {
      available: true as const,
      revisions: await revisionPage(runtimeDatabase(), input),
    };
  } catch {
    return { available: false as const };
  }
}
