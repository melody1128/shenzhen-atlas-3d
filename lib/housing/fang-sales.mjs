import { isRecentSaleDate } from "./sale-date.mjs";
import { districtKey, housingDistricts, plainText, publicPage, sameEstate } from "./sale-sources.mjs";

const ORIGIN = "https://m.fang.com";
export function findFangEstate(html, name, districtId, street = "", city = "sz") {
  const candidates = new Map();
  for (const match of html.matchAll(/<a\b[^>]*\bhref=["'](?:https:\/\/m\.fang\.com)?\/xiaoqu\/(sz|gz)\/(\d{10})\.html["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    const [, foundCity, id, card] = match;
    if (foundCity !== city) continue;
    const title = plainText(card.match(/<h3\b[^>]*>([\s\S]*?)<\/h3>/i)?.[1] ?? "");
    const location = plainText(card.match(/<p\b[^>]*class=["']x-intro["'][^>]*>([\s\S]*?)<\/p>/i)?.[1] ?? "");
    const [district, area] = location.split(/[-－]/).map((value) => value.trim());
    if (!sameEstate(title, name, city) || districtKey(district) !== housingDistricts[city]?.[districtId]) continue;
    candidates.set(id, { id, title, area });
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
    const path = row.match(/\bhref=["'](?:https:\/\/m\.fang\.com)?(\/chengjiao\/(?:sz|gz)\/EX_\d+\.html)["']/i)?.[1];
    latest = {
      name: estate.title, areaName: estate.area ?? "", date, total, area, source: "房天下",
      url: new URL(path ?? `/xiaoqu/${city}/${estate.id}.html`, ORIGIN).toString(),
    };
  }
  return latest;
}

export async function lookupFangSale(name, district, street, city) {
  const lookup = new URL(`/fangjia/${city}_list_pinggu/`, ORIGIN);
  lookup.searchParams.set("keyword", name);
  lookup.searchParams.set("city", city);
  const estate = findFangEstate(await publicPage(lookup), name, district, street, city);
  if (!estate) return undefined;
  const html = await publicPage(new URL(`/xiaoqu/${city}/${estate.id}.html`, ORIGIN));
  return readFangSale(html, estate, city);
}
