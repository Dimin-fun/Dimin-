import { chat, capabilities } from "@/server/ai/chat";
import { serve } from "@/server/security/api";
export const runtime = "nodejs";
export const maxDuration = 60;
export function GET(request: Request) {
  return serve(request, "chat", (shared) => capabilities(request, shared));
}
export function POST(request: Request) {
  return serve(request, "chat", (shared) => chat(request, shared));
}
