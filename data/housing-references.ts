import { housingDistrictId, normalizeHousingName } from "@/data/estate-sales";

type VillageRow = [
  district: string, names: string[], month: string, sqm: number, id: number, requiredStreet?: string,
];

// Each price is for the named village or section as shown by 58, not a surrounding commercial area.
const villages: VillageRow[] = [
  ["baoan", ["麻布新村", "麻布邨", "麻布新村(西乡街道)"], "2026-10", 14847, 102413242, "西乡街道"],
  ["baoan", ["高树围新村", "高树围村", "共乐高树围新村"], "2026-11", 18584, 103124471],
  ["futian", ["上沙村"], "2026-10", 19594, 100712990],
  ["futian", ["下沙七坊", "下沙村七坊"], "2026-11", 23230, 100482902],
  ["nanshan", ["新塘村", "新塘村(南山)"], "2026-11", 52015, 100484778],
  ["longhua", ["清湖新村"], "2026-11", 9999, 103124684],
  ["longgang", ["大芬村", "大芬油画村"], "2026-11", 10908, 103124414],
  ["longgang", ["锦龙新村", "锦龙新村(龙岗)"], "2026-11", 13029, 103280064],
  ["longgang", ["凤凰社区新村"], "2026-10", 8383, 104944267],
  ["longgang", ["新木新村"], "2026-11", 8888, 103124870],
  ["longgang", ["岭背新村"], "2026-09", 11514, 105002161],
  ["longgang", ["上角环新村"], "2026-11", 14039, 102019207],
  ["longgang", ["大福新村"], "2026-11", 11514, 103124417],
  ["pingshan", ["坑梓秀山新村", "秀山新村"], "2026-11", 4747, 102455360],
  ["guangming", ["大围新村"], "2026-09", 8787, 104836648],
  ["guangming", ["新围旧村"], "2026-10", 8989, 104973670],
  ["yantian", ["沙头新村", "沙头新村(盐田)"], "2026-11", 11817, 102455356],
  ["yantian", ["暗径新村"], "2026-09", 22826, 100473697],
  ["dapeng", ["水头沙社区", "水头沙村"], "2026-11", 9999, 103425937],
];

const leyoujiaEstates: [district: string, names: string[], sqm: number][] = [
  ["futian", ["益田村"], 62720],
  ["futian", ["园岭新村"], 69333],
  ["futian", ["南方国际广场"], 68399],
  ["futian", ["皇庭世纪花园", "皇庭世纪"], 75320],
  ["luohu", ["天粹"], 74068],
  ["nanshan", ["润府四期", "华润城润府四期"], 147801],
  ["longhua", ["春华四季园"], 53844],
  ["longgang", ["中海康城国际", "中海康城花园"], 35968],
  ["longgang", ["仁恒梦公园"], 26128],
];

const hasName = (names: string[], name: string) => names.some(
  (entry) => normalizeHousingName(entry) === normalizeHousingName(name),
);

export function isNamedVillage(name: string, districtName: string, streetName?: string) {
  const district = housingDistrictId(districtName, streetName);
  return villages.some(([id, names]) => (!districtName || id === district) && hasName(names, name));
}

export function villagePriceReference(name: string, districtName: string, streetName?: string) {
  const district = housingDistrictId(districtName, streetName);
  const row = villages.find(([id, names, , , , requiredStreet]) => id === district &&
    hasName(names, name) && (!requiredStreet || requiredStreet === streetName));
  if (!row) return undefined;
  const [, , month, sqm, id] = row;
  return { sqm, period: month, url: `https://mfang.58.com/sz/xinfang/xq${id}/fangjia/`, source: "58同城爱房" };
}

export function estatePriceReference(name: string, districtName: string, streetName?: string) {
  const district = housingDistrictId(districtName, streetName);
  const row = leyoujiaEstates.find(([id, names]) => id === district && hasName(names, name));
  if (!row) return undefined;
  return { sqm: row[2], period: "2026-11-12", url: "https://shenzhen.leyoujia.com/xq/", source: "深圳乐有家" };
}

export function fangSearchUrl(districtName: string, name: string) {
  const url = new URL("https://m.fang.com/quanwangso/sz/search.html");
  url.searchParams.set("q", [districtName, name].filter(Boolean).join(" "));
  return url.toString();
}
