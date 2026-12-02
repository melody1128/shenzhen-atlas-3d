import { DAPENG_STREET_NAMES } from "@/data/districts";
import { GUANGZHOU_SALES } from "@/data/guangzhou-estate-sales";
import { CITIES } from "@/data/cities";
import { placeText } from "@/lib/map/place-text.mjs";
import type { CityId } from "@/types/atlas";
import { DISTRICT_SALE_ROWS, LATER_SALE_ROWS, RECENT_VERIFIED_ROWS } from "@/data/city-estate-sales";
import { REGIONAL_SALES } from "@/data/regional-sales";
import { isRecentPublishedSale } from "@/lib/housing/sale-date.mjs";
import { normalizeHousingName } from "@/lib/housing/estate-name.mjs";

export { normalizeHousingName };

const CENTALINE_DEALS = "https://sz.centanet.com/chengjiao/";
const XIXIANG = `${CENTALINE_DEALS}xixiang/`;
const CENTALINE = "深圳中原地产";
const mapAliases = new Map<string, string[]>([
  ["nanshan:俊峰丽舍花园", ["俊峰丽舍"]],
]);

const xixiangRecords = [
  { name: "万科都会四季花园", aliases: ["万科都会四季"], date: "2026-10-25", total: 436, area: 77.32, url: XIXIANG },
  { name: "榕江壹号院", aliases: [], date: "2026-10-22", total: 940, area: 120.32, url: XIXIANG },
  { name: "香缇湾花园", aliases: ["香缇湾", "中熙香缇湾"], date: "2026-09-20", total: 595, area: 89.21, url: XIXIANG },
  { name: "碧海富通城（一期）", aliases: ["碧海富通城一期", "富通城一期"], date: "2026-09-19", total: 576, area: 108.95, url: "https://sz.centanet.com/chengjiao/p3h3/" },
  { name: "安泰花园", aliases: [], date: "2026-09-14", total: 225, area: 66.4, url: XIXIANG },
  { name: "越秀和樾府", aliases: [], date: "2026-05-27", total: 848, area: 107.92, url: XIXIANG },
  { name: "金达花园", aliases: [], date: "2026-05-25", total: 210, area: 67.56, url: XIXIANG },
  { name: "圣淘沙", aliases: ["圣淘沙骏园"], date: "2026-05-24", total: 750, area: 117.43, url: XIXIANG },
  { name: "领航城领秀花园", aliases: ["领航城领秀"], date: "2026-05-23", total: 380, area: 80.37, url: XIXIANG },
  { name: "河东骏濠园", aliases: [], date: "2026-05-12", total: 238, area: 41.5, url: XIXIANG },
  { name: "中粮锦云", aliases: ["中粮锦云花园"], date: "2026-05-06", total: 375, area: 63.53, url: XIXIANG },
  { name: "山语华庭", aliases: [], date: "2026-05-05", total: 672, area: 143.44, url: XIXIANG },
  { name: "金港华庭", aliases: [], date: "2026-05-01", total: 394, area: 87.08, url: XIXIANG },
  { name: "阳光新居", aliases: [], date: "2026-04-27", total: 332, area: 80.16, url: XIXIANG },
  { name: "招商果岭", aliases: ["招商果岭花园"], date: "2026-04-07", total: 558, area: 124.47, url: `${XIXIANG}g2/` },
  { name: "富盈门花园", aliases: [], date: "2026-04-02", total: 358, area: 92.36, url: `${XIXIANG}g2/` },
  { name: "碧海富通城（五期）", aliases: ["碧海富通城五期", "富通城五期"], date: "2026-03-17", total: 457, area: 86.61, url: "https://sz.centanet.com/chengjiao/baoan/c3c8c2/" },
];

export function housingDistrictId(districtName: string, streetName?: string, city: CityId = "sz") {
  // Some maps report Dapeng under Longgang because Dapeng is a functional district.
  if (city === "sz" && streetName && DAPENG_STREET_NAMES.has(streetName)) return "dapeng";
  const name = placeText(districtName);
  if (city === "dg" && (name || streetName)) return "dg-dongguan";
  return CITIES[city].districts.find((area) =>
    area.name === name || area.name.replace(/(?:新区|区)$/, "") === name)?.id;
}

export function centalineSearchUrl(name: string, districtId?: string) {
  const path = districtId ? `${districtId === "dapeng" ? "dapengxinqu" : districtId}/` : "";
  const url = new URL(path, CENTALINE_DEALS);
  url.searchParams.set("key", name);
  return url.toString();
}

export function fangSearchUrl(name: string, city: CityId = "sz") {
  const url = new URL(`https://m.fang.com/fangjia/${city}_list_pinggu/`);
  url.searchParams.set("keyword", name);
  url.searchParams.set("city", city);
  return url.toString();
}

export type EstateSale = {
  name: string;
  areaName: string;
  date: string;
  total: number;
  area: number;
  url: string;
  source: string;
  currency?: "HKD" | "MOP" | "source-dollar";
  areaBasis?: "实用" | "建筑";
};

const byPlace = new Map<string, EstateSale[]>();
function addSale(district: string, sale: EstateSale, aliases: string[] = []) {
  for (const name of new Set([sale.name, ...aliases].map((name) => normalizeHousingName(placeText(name))))) {
    const key = `${district}:${name}`;
    const matches = byPlace.get(key) ?? [];
    matches.push(sale);
    byPlace.set(key, matches);
  }
}

for (const [district, rows] of [...Object.entries(DISTRICT_SALE_ROWS), ...Object.entries(LATER_SALE_ROWS), ...Object.entries(RECENT_VERIFIED_ROWS)]) {
  for (const [name, areaName, date, total, area, page] of rows) {
    addSale(district === "dapengxinqu" ? "dapeng" : district, {
      name, areaName, date, total, area, source: CENTALINE,
      url: page === 0 ? CENTALINE_DEALS : `${CENTALINE_DEALS}${district}/${page ? `g${page}/` : ""}`,
    }, mapAliases.get(`${district}:${name}`));
  }
}
for (const record of xixiangRecords) {
  addSale("baoan", { ...record, areaName: "西乡", source: CENTALINE }, record.aliases);
}

// Publicly displayed contract records provide a fallback when the source is temporarily unreachable.
const fangRecords: [district: string, name: string, areaName: string, date: string, total: number, area: number, sourcePath: string, aliases?: string[]][] = [
  ["dapeng", "深圳卓越城·蔚蓝铂樾府", "葵涌", "2026-10-23", 157, 85.51, "/xiaoqu/sz/2810138220.html", ["卓越蔚蓝铂樾府", "蔚蓝铂樾府"]],
  ["dapeng", "金海滩别墅", "葵涌", "2026-10-21", 121, 81.30, "/xiaoqu/sz/2810709384.html"],
  ["baoan", "上合花园一期", "新安", "2026-10-04", 222, 47.47, "/xiaoqu/sz/2811170110.html"],
  ["baoan", "创业二村", "新安", "2026-09-30", 373, 98, "/xiaoqu/sz/2810286332.html"],
  ["baoan", "花样年花郡家园", "宝安中心区", "2026-09-13", 242, 40.31, "/xiaoqu/sz/2810639188.html", ["花样年花郡"]],
  ["futian", "宝生Midtown", "石厦", "2026-09-07", 731, 83.56, "/xiaoqu/sz/2810972640.html"],
  ["luohu", "港澳8号", "东门", "2026-09-19", 148, 51.62, "/xiaoqu/sz/2810688222.html"],
  ["luohu", "风格名苑", "蔡屋围", "2026-04-26", 208, 44.32, "/xiaoqu/sz/2810102842.html"],
  ["dapeng", "花样年家天下", "葵涌", "2026-06-28", 225, 112.09, "/chengjiao/sz/EX_3527526.html"],
  ["futian", "益田村", "石厦", "2026-10-19", 430, 75.66, "/chengjiao/sz/EX_3732819.html"],
  ["dapeng", "东丽观海山庄", "葵涌", "2026-09-17", 590, 303.66, "/chengjiao/sz/EX_3655645.html"],
  ["futian", "园岭新村", "上步", "2026-10-24", 510, 89.34, "/chengjiao/sz/EX_3742540.html"],
  ["futian", "彩田村", "莲花", "2026-06-29", 708, 90, "/chengjiao/sz/EX_3527777.html"],
  ["longhua", "星河丹堤", "民治", "2026-10-13", 1280, 175, "/chengjiao/sz/EX_3725033.html"],
  ["longgang", "茂业城", "布吉", "2026-10-25", 100, 57.04, "/chengjiao/sz/EX_3742619.html"],
  ["longgang", "布吉中心花园", "布吉", "2026-10-25", 278, 89.65, "/chengjiao/sz/EX_3742656.html"],
  ["nanshan", "前海花园", "前海", "2026-07-27", 397, 77.81, "/chengjiao/sz/EX_3577891.html"],
  ["nanshan", "华润城润府三期", "科技园", "2026-10-19", 380, 60, "/chengjiao/sz/EX_3732895.html"],
  ["nanshan", "南国丽城", "西丽", "2026-10-11", 596, 105.73, "/chengjiao/sz/EX_3724865.html"],
  ["luohu", "翠竹苑", "翠竹", "2026-06-13", 206, 49.05, "/chengjiao/sz/EX_3511371.html"],
  ["luohu", "嘉宝田花园", "笋岗", "2026-10-21", 515, 87.25, "/chengjiao/sz/EX_3733175.html"],
  ["luohu", "鸿翔花园", "宝安南", "2026-10-08", 820, 138.67, "/chengjiao/sz/EX_3715510.html"],
  ["pingshan", "万科金域东郡", "坪山", "2026-10-13", 185, 89.14, "/chengjiao/sz/EX_3725073.html"],
  ["pingshan", "深业东城上邸", "坪山", "2026-09-26", 205, 88.64, "/chengjiao/sz/EX_3698408.html"],
  ["guangming", "正兆景嘉园", "光明", "2026-10-24", 228, 89.15, "/chengjiao/sz/EX_3742567.html"],
];

for (const [district, name, areaName, date, total, area, sourcePath, aliases] of fangRecords) {
  addSale(district, { name, areaName, date, total, area, source: "房天下",
    url: `https://m.fang.com${sourcePath}` }, aliases);
}

for (const [district, name, areaName, date, total, area, url] of GUANGZHOU_SALES) {
  const aliases = name === "泽晖苑" ? ["华景新城泽晖苑"] : name === "保利南沙天汇" ? ["保利天曦花园"] : [];
  addSale(district, { name, areaName, date, total, area, source: "房天下", url }, aliases);
}

for (const [district, sale] of REGIONAL_SALES) addSale(district, sale);

export function latestEstateSale(name: string, districtName: string, streetName?: string, address = "", today?: string, city: CityId = "sz") {
  const district = housingDistrictId(districtName, streetName, city);
  if (!district) return undefined;
  const candidates = byPlace.get(`${district}:${normalizeHousingName(placeText(name))}`) ?? [];
  if (!candidates.length) return undefined;
  if (city === "dg" && streetName && !candidates.some(({ areaName }) =>
    placeText(streetName).replace(/(?:街道|镇)$/, "") === areaName)) return undefined;

  const areas = new Set(candidates.map((sale) => sale.areaName));
  const matches = areas.size <= 1 ? candidates : candidates.filter(
    ({ areaName }) => streetName?.replace(/(?:街道|镇)$/, "") === areaName ||
      (areaName && address.replace(/^(?:深圳|广州)市/, "").replace(districtName, "").includes(areaName)),
  );
  if (new Set(matches.map((sale) => sale.areaName)).size !== 1) return undefined;

  const latest = matches.filter(({ date }) => isRecentPublishedSale(date, today))
    .reduce<EstateSale | undefined>((best, sale) => !best || sale.date > best.date ? sale : best, undefined);
  if (!latest) return undefined;
  return { ...latest, perSquareMetre: latest.total / latest.area };
}
