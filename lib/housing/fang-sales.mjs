import { isRecentSaleDate } from "./sale-date.mjs";
import { districtKey, housingDistricts, plainText, publicPage, sameEstate, searchEstateName } from "./sale-sources.mjs";

const ORIGIN = "https://m.fang.com";
export function findFangEstate(html, name, districtId, street = "", city = "sz") {
  const candidates = new Map();
  for (const match of html.matchAll(/<a\b[^>]*\bhref=["'](?:https:\/\/m\.fang\.com)?\/xiaoqu\/(sz|gz|dg|fs)\/(\d{10})\.html["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    const [, foundCity, id, card] = match;
    if (foundCity !== city) continue;
    const title = plainText(card.match(/<h3\b[^>]*>([\s\S]*?)<\/h3>/i)?.[1] ?? "");
    const location = plainText(card.match(/<p\b[^>]*class=["']x-intro["'][^>]*>([\s\S]*?)<\/p>/i)?.[1] ?? "");
    const [district, area] = location.split(/[-－]/).map((value) => value.trim());
    if (!sameEstate(title, name, city) || !district ||
      (city !== "dg" && districtKey(district) !== housingDistricts[city]?.[districtId])) continue;
    const town = street.replace(/(?:街道|镇)$/, "");
    if (city === "dg" && town && district !== town && district !== street) continue;
    candidates.set(id, { id, title, area: city === "dg" ? district : area });
  }
  const matches = [...candidates.values()];
  if (matches.length === 1) return matches[0];
  const inStreet = matches.filter(({ area }) => area === street.replace(/(?:街道|镇)$/, ""));
  return inStreet.length === 1 ? inStreet[0] : undefined;
}

export function readFangSale(html, estate, city = "sz", today) {
  const history = html.match(/<div\b[^>]*class=["'][^"']*\besfhistory\b[^"']*["'][^>]*>\s*<ul\b[^>]*>([\s\S]*?)<\/ul>/i)?.[1];
  if (!history) return undefined;
  let latest;
  for (const [, row] of history.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)) {
    const title = plainText(row.match(/<h3\b[^>]*>([\s\S]*?)<\/h3>/i)?.[1] ?? "")
      .replace(/[（(](?:普通住宅|住宅)[）)]$/, "");
    const areaPrefix = estate.area?.replace(/社区$/, "");
    const exactTitle = sameEstate(title, estate.title, city) ||
      (areaPrefix && title.startsWith(areaPrefix) && sameEstate(title.slice(areaPrefix.length), estate.title, city));
    if (!exactTitle) continue;
    const date = row.match(/签约时间[：:]\s*(\d{4}-\d{2}-\d{2})/)?.[1];
    const total = Number(row.match(/<em\b[^>]*>\s*(\d+(?:\.\d+)?)\s*<\/em>\s*(?:<i\b[^>]*>)?万/)?.[1]);
    const area = Number(row.match(/<p\b[^>]*>\s*(\d+(?:\.\d+)?)\s*㎡/)?.[1]);
    if (!isRecentSaleDate(date ?? "", today) || total <= 0 || area <= 0 ||
      !Number.isFinite(total / area) || (latest && latest.date >= date)) continue;
    const path = row.match(/\bhref=["'](?:https:\/\/m\.fang\.com)?(\/chengjiao\/(?:sz|gz|dg|fs)\/EX_\d+\.html)["']/i)?.[1];
    latest = {
      name: estate.title, areaName: estate.area ?? "", date, total, area, source: "房天下",
      url: new URL(path ?? `/xiaoqu/${city}/${estate.id}.html`, ORIGIN).toString(),
    };
  }
  return latest;
}

export function readFangDesktopSale(html, estate, today, city = "gz") {
  const history = html.match(/<h3\b[^>]*class=["']tit_con["'][^>]*>([^<]+)成交记录<\/h3>\s*<div\b[^>]*>\s*<table\b[^>]*>([\s\S]*?)<\/table>/i);
  if (!history || !sameEstate(plainText(history[1]), estate.title, city)) return undefined;
  let latest;
  for (const [, row] of history[2].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const [size, date, price] = [...row.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)]
      .map((match) => plainText(match[1]));
    const area = Number(size?.match(/^(\d+(?:\.\d+)?)\s*㎡$/)?.[1]);
    const total = Number(price?.match(/^(\d+(?:\.\d+)?)\s*万$/)?.[1]);
    if (!isRecentSaleDate(date ?? "", today) || total <= 0 || area <= 0 ||
      !Number.isFinite(total / area) || (latest && latest.date >= date)) continue;
    latest = {
      name: estate.title, areaName: estate.area ?? "", date, total, area, source: "房天下",
      url: `https://${city}.esf.fang.com/loupan/${estate.id}.htm`,
    };
  }
  return latest;
}

export async function lookupFangSale(name, district, street, city) {
  const lookup = new URL(`/fangjia/${city}_list_pinggu/`, ORIGIN);
  lookup.searchParams.set("keyword", searchEstateName(name, city));
  lookup.searchParams.set("city", city);
  const estate = findFangEstate(await publicPage(lookup), name, district, street, city);
  if (!estate) return undefined;
  const mobile = publicPage(new URL(`/xiaoqu/${city}/${estate.id}.html`, ORIGIN))
    .then((html) => readFangSale(html, estate, city));
  if (city === "sz") return mobile;
  const desktop = publicPage(new URL(`https://${city}.esf.fang.com/loupan/${estate.id}.htm`))
    .then((html) => readFangDesktopSale(html, estate, undefined, city));
  const results = await Promise.allSettled([mobile, desktop]);
  const successful = results.flatMap((result) => result.status === "fulfilled" ? [result.value] : []);
  if (!successful.length) throw new Error("fang-details-unavailable");
  return successful.reduce((best, sale) => sale && (!best || sale.date > best.date) ? sale : best, undefined);
}
