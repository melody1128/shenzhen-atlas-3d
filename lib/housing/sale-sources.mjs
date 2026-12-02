import { placeText } from "../map/place-text.mjs";
import { normalizeHousingName } from "./estate-name.mjs";
import { isRecentSaleDate } from "./sale-date.mjs";

export const housingDistricts = {
  sz: {
    futian: "福田", luohu: "罗湖", nanshan: "南山", yantian: "盐田", baoan: "宝安",
    longgang: "龙岗", longhua: "龙华", pingshan: "坪山", guangming: "光明", dapeng: "大鹏",
  },
  gz: {
    "gz-liwan": "荔湾", "gz-yuexiu": "越秀", "gz-haizhu": "海珠", "gz-tianhe": "天河",
    "gz-baiyun": "白云", "gz-huangpu": "黄埔", "gz-panyu": "番禺", "gz-huadu": "花都",
    "gz-nansha": "南沙", "gz-conghua": "从化", "gz-zengcheng": "增城",
  },
  dg: { "dg-dongguan": "东莞" },
  fs: { "fs-chancheng": "禅城", "fs-nanhai": "南海", "fs-shunde": "顺德", "fs-sanshui": "三水", "fs-gaoming": "高明" },
  hk: Object.fromEntries(["中西", "湾仔", "东", "南", "油尖旺", "深水埗", "九龙城", "黄大仙", "观塘",
    "荃湾", "屯门", "元朗", "北", "大埔", "西贡", "沙田", "葵青", "离岛"].map((name, index) =>
    [`hk-${810001 + index}`, name])),
  mo: Object.fromEntries(["花地玛堂", "花王堂", "望德堂", "大堂", "风顺堂", "嘉模堂", "路氹填海", "圣方济各堂"].map((name, index) =>
    [`mo-${820001 + index}`, name])),
};

const CENTALINE = "https://sz.centanet.com";
const OPEN_SZ = "https://www.openshenzhen.cn";
const aliases = [
  ["深圳卓越城·蔚蓝铂樾府", "卓越蔚蓝铂樾府", "蔚蓝铂樾府"],
  ["大芬村", "大芬油画村"],
  ["俊峰丽舍", "俊峰丽舍花园"],
];

export const plainText = (value) => value.replace(/<[^>]*>/g, "").replace(/&nbsp;|&#160;/g, " ").trim();
export const districtKey = (value) => value?.trim().replace(/(?:新区|区)$/, "");
const nameKey = (name) => normalizeHousingName(name.replace(/^(?:深圳市|深圳)(?=.{3})/, ""));

const guangzhouAliases = [
  ["泽晖苑", "华景新城泽晖苑"],
  ["保利南沙天汇", "保利天曦花园"],
];

function nameFamily(name, city) {
  const normalize = (value) => (city === "sz" ? nameKey : normalizeHousingName)(placeText(value));
  const key = normalize(name);
  const families = city === "gz" ? guangzhouAliases : city === "sz" ? aliases : [];
  return { normalize, family: families.find((items) => items.some((item) => normalize(item) === key)) ?? [name] };
}

export function searchEstateName(name, city) {
  return nameFamily(name, city).family[0];
}

export function sameEstate(candidate, name, city) {
  const { normalize, family } = nameFamily(name, city);
  const candidateKey = normalize(candidate);
  return family.some((item) => normalize(item) === candidateKey);
}

export function latestMatchingArea(rows, street) {
  const areas = new Set(rows.map(({ areaName }) => areaName));
  const streetBase = street.replace(/(?:街道|镇)$/, "");
  const matches = areas.size <= 1 ? rows : rows.filter(({ areaName }) => areaName === streetBase);
  return matches.reduce((best, sale) => !best || sale.date > best.date ? sale : best, undefined);
}

function saleValues(date, total, area, today) {
  return isRecentSaleDate(date ?? "", today) && Number.isFinite(total) && total > 0 &&
    Number.isFinite(area) && area > 0;
}

export function centalineLookupUrl(name, district) {
  const path = district === "dapeng" ? "dapengxinqu" : district;
  const url = new URL(`/chengjiao/${path ? `${path}/` : ""}`, CENTALINE);
  url.searchParams.set("key", name);
  return url;
}

export function openShenzhenLookupUrl(name) {
  const url = new URL("/research/resale-deals", OPEN_SZ);
  url.searchParams.set("q", name);
  return url;
}

export function readCentalineSale(html, name, district, street = "", today, city = "sz") {
  const rows = [];
  for (const row of html.split(/<div\b[^>]*class=["']estate-item\b/).slice(1)) {
    const [, path, title] = row.match(/<h4\b[^>]*class=["']house-title["'][^>]*>\s*<a\b[^>]*href=["'](\/xiaoqu\/xq-[a-z0-9]+\/)["'][^>]*>([^<]+)<\/a>/i) ?? [];
    if (!title || !sameEstate(plainText(title), name, city)) continue;
    const [, year, month, day] = row.match(/class=["']house-txt-time["'][^>]*>\s*(\d{4})\/(\d{1,2})\/(\d{1,2})/) ?? [];
    const date = year && `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
    const location = row.match(/class=["']house-txt house-txtB["'][^>]*>([\s\S]*?)<\/p>/)?.[1] ?? "";
    const [region, areaName] = [...location.matchAll(/<a\b[^>]*>([^<]+)<\/a>/g)].map((match) => plainText(match[1]));
    const area = Number(row.match(/<span>\s*(\d+(?:\.\d+)?)平(?:米)?\s*<\/span>/)?.[1]);
    const total = Number(row.match(/class=["']price-nub[^"']*["'][^>]*>\s*<span>\s*(\d+(?:\.\d+)?)万\s*<\/span>/)?.[1]);
    if (districtKey(region) !== housingDistricts[city][district] || !areaName ||
      (city === "dg" && street && areaName !== street.replace(/(?:街道|镇)$/, "")) || !saleValues(date, total, area, today)) continue;
    rows.push({ name: plainText(title), areaName, date, total, area, source: "深圳中原地产", url: new URL(`${path}cj/`, CENTALINE).href });
  }
  return latestMatchingArea(rows, street);
}

export function readOpenShenzhenSale(html, name, district, street = "", today) {
  const body = html.match(/<tbody\b[^>]*>([\s\S]*?)<\/tbody>/i)?.[1] ?? "";
  const rows = [];
  for (const [, row] of body.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const [date, location, title, housing, , price] = [...row.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)]
      .map(([, cell]) => plainText(cell));
    if (!title || !sameEstate(title, name, "sz")) continue;
    const [region, areaName = ""] = (location ?? "").split("·").map((part) => part.trim());
    const area = Number(housing?.match(/(\d+(?:\.\d+)?)\s*㎡$/)?.[1]);
    const total = Number(price?.match(/^(\d[\d,]*(?:\.\d+)?)\s*万$/)?.[1].replaceAll(",", ""));
    if (districtKey(region) !== housingDistricts.sz[district] || !saleValues(date, total, area, today)) continue;
    rows.push({ name: title, areaName, date, total, area, source: "open深楼市 · 公开成交汇编", url: openShenzhenLookupUrl(title).href });
  }
  return latestMatchingArea(rows, street);
}

export async function publicPage(url) {
  const response = await fetch(url, {
    redirect: "manual",
    signal: AbortSignal.timeout(6500),
    headers: { Accept: "text/html", "User-Agent": "CityAtlas/1.0 (+https://shenzhen-atlas-3d.pages.dev/)" },
  });
  if (response.status !== 200 || !response.headers.get("content-type")?.includes("text/html")) {
    await response.body?.cancel();
    throw new Error(`source-http-${response.status}`);
  }
  return response.text();
}
