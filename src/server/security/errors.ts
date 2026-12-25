import "server-only";
const errors = {
  400: ["INVALID_REQUEST", "Check the request fields and try again."],
  403: ["ORIGIN_DENIED", "Open DIMIN on its configured origin."],
  404: ["NOT_FOUND", "The requested record was not found."],
  405: ["METHOD_NOT_ALLOWED", "This method is unavailable for this endpoint."],
  408: ["REQUEST_TIMEOUT", "The request took too long."],
  413: ["CONTENT_TOO_LARGE", "The request exceeds the size limit."],
  415: ["UNSUPPORTED_MEDIA_TYPE", "Send UTF-8 JSON."],
  422: ["MISSING_REFERENCE", "The reference could not be validated."],
  429: ["RATE_LIMITED", "The request limit was reached. Please wait before trying again."],
  500: ["INTERNAL_ERROR", "DIMIN could not complete the request."],
  503: ["UNAVAILABLE", "The requested service is unavailable."],
  504: ["TIMEOUT", "The service took too long to respond."],
} as const;
export function failure(
  status: number,
  id: string = crypto.randomUUID(),
  seconds?: number,
  registryStatus?: string,
) {
  const [code, message] = errors[status as keyof typeof errors] ?? errors[500];
  const retry = seconds ?? (status === 429 ? 60 : [408, 503, 504].includes(status) ? 5 : 0);
  return Response.json(
    {
      requestId: id,
      error: {
        code,
        message,
        retryable: retry > 0,
        ...(retry ? { retryAfterSeconds: retry } : {}),
      },
      ...(registryStatus ? { status: registryStatus } : {}),
    },
    {
      status,
      headers: {
        "X-Request-ID": id,
        "Cache-Control": "private, no-store",
        ...(retry ? { "Retry-After": String(retry) } : {}),
      },
    },
  );
}
