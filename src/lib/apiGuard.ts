import { isIP } from "node:net";
import { checkRateLimit } from "./guard";

export function clientIdentity(headers: Headers) {
  // A generic HTTP server has no trusted forwarding boundary.
  const ip = process.env.VERCEL === "1" ? headers.get("x-vercel-forwarded-for") : null;
  return ip && isIP(ip) ? ip : "shared";
}

export function guardApi(request: Request, bucket: "text" | "image") {
  const { headers } = request;
  const origin = headers.get("origin");
  const site = headers.get("sec-fetch-site");
  const url = new URL(request.url);
  const expected = url.protocol + "//" + (headers.get("host") ?? url.host);
  if ((site && site !== "same-origin" && site !== "none") ||
      (origin !== null && origin !== expected)) {
    return Response.json({ error: "Use the same origin." }, { status: 403 });
  }

  const limit = checkRateLimit(bucket + ":" + clientIdentity(headers));
  if (!limit.allowed) {
    return Response.json({ error: "Too many requests. Please try again later." }, {
      status: 429, headers: { "Retry-After": String(limit.retryAfterSec) },
    });
  }
}
