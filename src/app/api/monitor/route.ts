import { serve } from "@/server/security/api";
import { catalogResponse } from "@/server/catalog/api";
export const runtime = "nodejs";
export async function GET(request: Request) {
  return serve(request, "catalog", async () => catalogResponse(request, "monitor"));
}
