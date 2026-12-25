import "server-only";
import { runtimeDatabase } from "./client.ts";
import { accessQuery } from "./queries/access.ts";

export async function databaseHealth(signal?: AbortSignal) {
  try {
    const bounded = signal ? AbortSignal.any([signal, AbortSignal.timeout(2000)]) : undefined;
    const { rows } = await runtimeDatabase(bounded).execute<{ permitted: boolean }>(
      accessQuery("dimin_runtime"),
    );
    return { available: rows[0]?.permitted === true };
  } catch {
    // Driver errors can include query parameters, URLs and account names.
    return { available: false };
  }
}
