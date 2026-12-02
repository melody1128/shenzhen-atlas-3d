import { isRecentSaleDate } from "./sale-date.mjs";
import { housingDistricts, plainText, publicPage, sameEstate } from "./sale-sources.mjs";
import { placeText } from "../map/place-text.mjs";

const origin = "https://hk.centanet.com";
const index = `${origin}/estate/zh-cn/index`;
const sqftToSquareMetres = 0.09290304;
const establishedEstates = [
  ["香港仔中心", "hk-810004", "2-TIXSIHNOHD"],
  ["沙田第一城", "hk-810016", "3-XSHNIHSXHT"],
  ["海怡半岛", "hk-810004", "3-SDDSGPWAPK"],
  ["太古城", "hk-810003", "3-OVDUURFSRJ"],
  ["嘉亨湾", "hk-810003", "2-SBPPWPPEPD"],
  ["康怡花园", "hk-810003", "2-SBYYBPEVPG"],
  ["美孚新邨", "hk-810006", "3-UDDCFRDSRR"],
  ["日出康城", "hk-810015", "3-YAPPWPPJPW"],
  ["新都城", "hk-810015", "3-YAPPWPPEPG"],
  ["柏傲庄", "hk-810016", "3-DBPPWPPVPW"],
];

export function readHongKongEstateSale(html, name, url, today) {
  const title = html.match(/property=["']og:title["']\s+content=["']([^"'｜]+)｜/)?.[1];
  if (!title || !sameEstate(title.trim(), name, "hk")) return undefined;
  let latest;
  for (const [, row] of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    if (!row.includes("info-date") || !row.includes('class="addr"')) continue;
    const [date, address, rooms, , price, size, unitPrice, , source] = [...row.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)]
      .map(([, cell]) => placeText(plainText(cell)));
    if (!isRecentSaleDate(date ?? "", today) || !address || /车位|停车位|商铺|工商铺|仓库/.test(address) ||
      (!/房|开放式|套房/.test(rooms ?? "") && !/呎/.test(unitPrice ?? "") && !/\$/.test(unitPrice ?? ""))) continue;
    const match = price?.match(/^\$\s*([\d,.]+)\s*(万|亿)$/);
    const total = match ? Number(match[1].replaceAll(",", "")) * (match[2] === "亿" ? 10_000 : 1) : 0;
    const area = Number(size?.match(/^([\d,]+)\s*(?:呎|尺)$/)?.[1].replaceAll(",", "")) * sqftToSquareMetres;
    if (!Number.isFinite(total) || total <= 0 || !Number.isFinite(area) || area <= 0 || (latest && latest.date >= date)) continue;
    latest = { name: title.trim(), areaName: "", date, total, area, currency: "HKD",
      areaBasis: "实用", source: /土地注册处/.test(source ?? "") ? "香港中原 · 土地注册处" : "香港中原地产", url };
  }
  return latest;
}

function findEstateLink(html, name) {
  const paths = new Set();
  for (const [, path, title] of html.matchAll(/href=["'](?:https:\/\/hk\.centanet\.com)?(\/estate\/(?:zh-cn\/)?([^\/"'?#]+)\/\d+-[A-Z0-9]+)\/?(?:\?[^"']*)?["']/gi)) {
    try {
      if (sameEstate(decodeURIComponent(title), name, "hk")) paths.add(path.replace(/^\/estate\/(?:zh-cn\/)?/, "/estate/zh-cn/"));
    } catch {
      // Skip malformed links in the source.
    }
  }
  return paths.size === 1 ? [...paths][0] : undefined;
}

export async function lookupHongKongSale(name, district) {
  const known = establishedEstates.find(([title, id]) => id === district && sameEstate(title, name, "hk"));
  const path = known ? `/estate/zh-cn/${encodeURIComponent(known[0])}/${known[2]}`
    : findEstateLink(await publicPage(new URL(index)), name);
  if (!path) return undefined;
  const url = new URL(path, origin);
  const html = await publicPage(url);
  if (!known) {
    const text = placeText(plainText(html.match(/<meta\b[^>]+name=["']description["'][^>]+>/i)?.[0].match(/content=["']([^"']+)["']/i)?.[1] ?? ""));
    const area = housingDistricts.hk[district];
    const info = placeText(plainText(html.match(/<[^>]+class=["'][^"']*school[^"']*["'][^>]*>([\s\S]{0,800})<\/div>/i)?.[1] ?? ""));
    if (![text, info].some((item) => item.includes(`${area}区`))) return undefined;
  }
  return readHongKongEstateSale(html, name, url.href);
}
