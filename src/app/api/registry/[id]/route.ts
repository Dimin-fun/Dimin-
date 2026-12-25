import { serve } from "@/server/security/api";
import { registryResponse } from "@/server/registry/api";
export const runtime = "nodejs";
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return serve(request, "registry", async () => registryResponse(request, (await params).id));
}
