import { serveHousingSale } from "../../lib/housing/housing-sale.mjs";

export async function onRequest(context) {
  const { request } = context;
  if (request.method !== "GET" || request.headers.get("sec-fetch-site") === "cross-site") return serveHousingSale(request);
  const cache = globalThis.caches.default;
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await serveHousingSale(request);
  if (response.ok) context.waitUntil(cache.put(request, response.clone()));
  return response;
}
