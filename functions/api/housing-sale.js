import { serveFangSale } from "../../lib/housing/fang-sales.mjs";

export async function onRequest(context) {
  const { request } = context;
  if (request.method !== "GET" || request.headers.get("sec-fetch-site") === "cross-site") return serveFangSale(request);
  const cache = globalThis.caches.default;
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await serveFangSale(request);
  if (response.ok) context.waitUntil(cache.put(request, response.clone()));
  return response;
}
