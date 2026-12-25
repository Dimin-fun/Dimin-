import { NextResponse, type NextRequest } from "next/server";
import { failure } from "./server/security/errors";

export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const api = path.startsWith("/api/");
  const allow = path === "/api/chat" ? ["GET", "HEAD", "POST"] : ["GET", "HEAD"];
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const dev = process.env.NODE_ENV === "development";
  const csp = [
    "default-src 'none'",
    "base-uri 'none'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "script-src 'nonce-" + nonce + "' 'strict-dynamic'" + (dev ? " 'unsafe-eval'" : ""),
    "script-src-attr 'none'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self'" + (dev ? " ws://localhost:3000 ws://127.0.0.1:3000" : ""),
    "worker-src 'self'",
    "manifest-src 'self'",
  ].join("; ");
  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", csp);
  const response =
    api && !allow.includes(request.method)
      ? failure(405)
      : NextResponse.next({ request: { headers } });
  if (response.status === 405) response.headers.set("Allow", allow.join(", "));
  response.headers.set(
    "Content-Security-Policy",
    api ? "default-src 'none'; frame-ancestors 'none'; base-uri 'none'" : csp,
  );
  if (!api) response.headers.set("Cache-Control", "private, no-store");
  if (process.env.NODE_ENV === "production" && request.nextUrl.protocol === "https:")
    response.headers.set("Strict-Transport-Security", "max-age=31536000");
  return response;
}
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|_next/webpack-hmr|favicon.ico|brand/|fonts/|images/).*)",
  ],
};
