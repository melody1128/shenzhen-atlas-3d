import { DISTRICTS } from "@/data/districts";
import { DISTRICT_SALE_ROWS, LATER_SALE_ROWS } from "@/data/city-estate-sales";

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

export function housingDistrictId(districtName: string, streetName?: string) {
  // Some maps report Dapeng under Longgang because Dapeng is a functional district.
  if (["葵涌街道", "大鹏街道", "南澳街道"].includes(streetName ?? "")) return "dapeng";
  return DISTRICTS.find(({ name }) => name === districtName || name.replace(/(?:新区|区)$/, "") === districtName)?.id;
}

export function normalizeHousingName(name: string): string {
  const digits = "〇一二三四五六七八九";
  return name.normalize("NFKC").replace(/[()\s·-]/g, "")
    .replace(/([一二三四五六七八九]?十[一二三四五六七八九]?|[一二三四五六七八九])(?=期|区)/g, (number) => {
      if (!number.includes("十")) return String(digits.indexOf(number));
      const [tens, units] = number.split("十");
      return String((tens ? digits.indexOf(tens) : 1) * 10 + (units ? digits.indexOf(units) : 0));
    });
}

export function centalineSearchUrl(name: string, districtId?: string) {
  const path = districtId ? `${districtId === "dapeng" ? "dapengxinqu" : districtId}/` : "";
  const url = new URL(path, CENTALINE_DEALS);
  url.searchParams.set("key", name);
  return url.toString();
}

type EstateSale = {
  name: string;
  areaName: string;
  date: string;
  total: number;
  area: number;
  url: string;
  source: string;
};

const byPlace = new Map<string, EstateSale[]>();
function addSale(district: string, sale: EstateSale, aliases: string[] = []) {
  for (const name of new Set([sale.name, ...aliases].map(normalizeHousingName))) {
    const key = `${district}:${name}`;
    const matches = byPlace.get(key) ?? [];
    matches.push(sale);
    byPlace.set(key, matches);
  }
}

for (const [district, rows] of [...Object.entries(DISTRICT_SALE_ROWS), ...Object.entries(LATER_SALE_ROWS)]) {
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

export function latestEstateSale(name: string, districtName: string, streetName?: string, address = "") {
  const district = housingDistrictId(districtName, streetName);
  if (!district) return undefined;
  const candidates = byPlace.get(`${district}:${normalizeHousingName(name)}`) ?? [];
  if (!candidates.length) return undefined;

  const areas = new Set(candidates.map((sale) => sale.areaName));
  const matches = areas.size <= 1 ? candidates : candidates.filter(
    ({ areaName }) => streetName === `${areaName}街道` ||
      address.replace(/^深圳市/, "").replace(districtName, "").includes(areaName),
  );
  if (new Set(matches.map((sale) => sale.areaName)).size !== 1) return undefined;

  const latest = matches.reduce((best, sale) => sale.date > best.date ? sale : best);
  return { ...latest, perSquareMetre: latest.total / latest.area };
}
