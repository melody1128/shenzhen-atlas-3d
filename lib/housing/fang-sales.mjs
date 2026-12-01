import { normalizeHousingName } from "./estate-name.mjs";

const ORIGIN = "https://m.fang.com";
const districts = {
  futian: "福田", luohu: "罗湖", nanshan: "南山", yantian: "盐田", baoan: "宝安",
  longgang: "龙岗", longhua: "龙华", pingshan: "坪山", guangming: "光明", dapeng: "大鹏",
};
const aliases = [
  ["深圳卓越城·蔚蓝铂樾府", "卓越蔚蓝铂樾府"],
  ["大芬村", "大芬油画村"],
  ["俊峰丽舍", "俊峰丽舍花园"],
];

const plainText = (value) => value.replace(/<[^>]*>/g, "").replace(/&nbsp;|&#160;/g, " ").trim();
const nameKey = (name) => normalizeHousingName(name.replace(/^(?:深圳市|深圳)(?=.{3})/, ""));

function namesFor(name) {
  const key = nameKey(name);
  return new Set((aliases.find((family) => family.some((entry) => nameKey(entry) === key)) ?? [name]).map(nameKey));
}

export function findFangEstate(html, name, districtId, street = "") {
  const names = namesFor(name);
  const candidates = new Map();
  for (const match of html.matchAll(/<a\b[^>]*\bhref=["'](?:https:\/\/m\.fang\.com)?\/xiaoqu\/sz\/(\d{10})\.html["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    const [, id, card] = match;
    const title = plainText(card.match(/<h3\b[^>]*>([\s\S]*?)<\/h3>/i)?.[1] ?? "");
    const location = plainText(card.match(/<p\b[^>]*class=["']x-intro["'][^>]*>([\s\S]*?)<\/p>/i)?.[1] ?? "");
    const [district, area] = location.split(/[-－]/).map((value) => value.trim());
    if (!names.has(nameKey(title)) || district?.replace(/(?:新区|区)$/, "") !== districts[districtId]) continue;
    candidates.set(id, { id, title, area });
  }
  const matches = [...candidates.values()];
  if (matches.length === 1) return matches[0];
  const inStreet = matches.filter(({ area }) => area === street.replace(/街道$/, ""));
  return inStreet.length === 1 ? inStreet[0] : undefined;
}

export function readFangSale(html, estate) {
  const history = html.match(/<div\b[^>]*class=["'][^"']*\besfhistory\b[^"']*["'][^>]*>\s*<ul\b[^>]*>([\s\S]*?)<\/ul>/i)?.[1];
  if (!history) return undefined;
  const expectedNames = namesFor(estate.title);
  const today = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
  let latest;
  for (const [, row] of history.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)) {
    const title = plainText(row.match(/<h3\b[^>]*>([\s\S]*?)<\/h3>/i)?.[1] ?? "")
      .replace(/[（(](?:普通住宅|住宅)[）)]$/, "");
    if (!expectedNames.has(nameKey(title))) continue;
    const date = row.match(/签约时间[：:]\s*(\d{4}-\d{2}-\d{2})/)?.[1];
    const total = Number(row.match(/<em>\s*(\d+(?:\.\d+)?)\s*<\/em>\s*万/)?.[1]);
    const area = Number(row.match(/<p\b[^>]*>\s*(\d+(?:\.\d+)?)\s*㎡/)?.[1]);
    if (!date || date > today || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date || total <= 0 || area <= 0 ||
      !Number.isFinite(total / area) || (latest && latest.date >= date)) continue;
    const path = row.match(/\bhref=["'](?:https:\/\/m\.fang\.com)?(\/chengjiao\/sz\/EX_\d+\.html)["']/i)?.[1];
    latest = {
      name: estate.title, areaName: estate.area ?? "", date, total, area, source: "房天下",
      url: new URL(path ?? `/xiaoqu/sz/${estate.id}.html`, ORIGIN).toString(),
    };
  }
  return latest;
}

async function publicPage(url) {
  let response;
  try {
    response = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(8500),
      headers: { Accept: "text/html", "User-Agent": "ShenzhenAtlas/1.0 (+https://shenzhen-atlas-3d.pages.dev/)" },
    });
  } catch (error) {
    throw new Error(error?.name === "TimeoutError" ? "upstream-timeout" : "upstream-connection");
  }
  if (!response.ok || !response.headers.get("content-type")?.includes("text/html")) {
    await response.body?.cancel();
    throw new Error(response.ok ? "upstream-format" : `upstream-http-${response.status}`);
  }
  return await response.text();
}

export async function serveFangSale(request) {
  if (request.method !== "GET") return new Response(null, { status: 405, headers: { Allow: "GET" } });
  if (request.headers.get("sec-fetch-site") === "cross-site") return new Response(null, { status: 403 });
  const url = new URL(request.url);
  const name = (url.searchParams.get("name") ?? "").trim();
  const district = url.searchParams.get("district") ?? "";
  const street = url.searchParams.get("street") ?? "";
  if (!Object.hasOwn(districts, district) || !/^[\p{L}\p{N}（）()·.\s‐–—-]{2,48}$/u.test(name) || street.length > 24) {
    return Response.json(null, { status: 400 });
  }

  const lookup = new URL("/fangjia/sz_list_pinggu/", ORIGIN);
  lookup.searchParams.set("keyword", aliases.find((family) => family.includes(name))?.[0] ?? name);
  lookup.searchParams.set("city", "sz");
  try {
    const estate = findFangEstate(await publicPage(lookup), name, district, street);
    const sale = estate ? readFangSale(await publicPage(new URL(`/xiaoqu/sz/${estate.id}.html`, ORIGIN)), estate) : null;
    return Response.json(sale ?? null, { headers: { "Cache-Control": "public, max-age=1800" } });
  } catch (error) {
    const status = error instanceof Error && /^upstream-[a-z0-9-]+$/.test(error.message) ? error.message : "upstream-unavailable";
    return Response.json(null, { status: 503, headers: { "X-Atlas-Data-Status": status } });
  }
}
