import { serve } from "@/server/security/api";
export const runtime = "nodejs";
export function GET(request: Request) {
  return serve(request, "health", () =>
    Response.json({ service: "dimin", scope: "web", ok: true }),
  );
}
