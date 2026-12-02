import { lookupHongKongSale } from "./hk-sales.mjs";
import { lookupFangSale } from "./fang-sales.mjs";
import {
  centalineLookupUrl, housingDistricts, openShenzhenLookupUrl, publicPage, readCentalineSale, readOpenShenzhenSale,
} from "./sale-sources.mjs";

export async function serveHousingSale(request) {
  if (request.method !== "GET") return new Response(null, { status: 405, headers: { Allow: "GET" } });
  if (request.headers.get("sec-fetch-site") === "cross-site") return new Response(null, { status: 403 });
  const { searchParams } = new URL(request.url);
  const city = searchParams.get("city") ?? "sz";
  const name = (searchParams.get("name") ?? "").trim();
  const district = searchParams.get("district") ?? "";
  const street = searchParams.get("street") ?? "";
  if (!Object.hasOwn(housingDistricts, city) || !Object.hasOwn(housingDistricts[city], district) ||
    !/^[\p{L}\p{N}（）()·.\s‐–—-]{2,48}$/u.test(name) || street.length > 24) {
    return Response.json(null, { status: 400 });
  }

  const lookups = city === "hk" ? [lookupHongKongSale(name, district)]
    : city === "mo" ? [] : [lookupFangSale(name, district, street, city)];
  if (city === "dg") {
    lookups.push(publicPage(centalineLookupUrl(name, "dongwan"))
      .then((html) => readCentalineSale(html, name, district, street, undefined, "dg")));
  }
  if (city === "mo") {
    return Response.json(null, { headers: { "Cache-Control": "public, max-age=1800", "X-Atlas-Data-Status": "published-samples-only" } });
  }
  if (city === "sz") {
    lookups.push(publicPage(centalineLookupUrl(name, district)).then((html) => readCentalineSale(html, name, district, street)));
    lookups.push(publicPage(openShenzhenLookupUrl(name)).then((html) => readOpenShenzhenSale(html, name, district, street)));
  }
  const results = await Promise.allSettled(lookups);
  const candidates = results.flatMap((result) => result.status === "fulfilled" && result.value ? [result.value] : []);
  const latest = candidates.reduce((best, sale) => !best || sale.date > best.date ? sale : best, undefined);
  const incomplete = results.some((result) => result.status === "rejected");
  const status = !latest && incomplete ? 503 : 200;
  return Response.json(latest ?? null, { status, headers: {
    "Cache-Control": status === 200 ? `public, max-age=${incomplete ? 300 : 1800}` : "no-store",
    "X-Atlas-Data-Status": incomplete ? "partial-source-availability" : "complete",
  } });
}
