import { databaseHealth } from "@/server/db/health";
import { serve } from "@/server/security/api";
export const runtime = "nodejs";
export function GET(request: Request) {
  return serve(request, "status", async () =>
    Response.json(await databaseHealth(request.signal)),
  );
}
