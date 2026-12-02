import type { CityId } from "@/types/atlas";
import { GUANGZHOU_PLACES } from "@/data/guangzhou-places";
import { housingDistrictId, normalizeHousingName } from "@/data/estate-sales";

const villages: [district: string, names: string[]][] = [
  ["baoan", ["麻布新村", "麻布邨", "麻布新村(西乡街道)"]],
  ["baoan", ["高树围新村", "高树围村", "共乐高树围新村"]],
  ["futian", ["上沙村"]],
  ["futian", ["下沙七坊", "下沙村七坊"]],
  ["nanshan", ["新塘村", "新塘村(南山)"]],
  ["longhua", ["清湖新村"]],
  ["longgang", ["大芬村", "大芬油画村"]],
  ["longgang", ["锦龙新村", "锦龙新村(龙岗)"]],
  ["longgang", ["凤凰社区新村"]],
  ["longgang", ["新木新村"]],
  ["longgang", ["岭背新村"]],
  ["longgang", ["上角环新村"]],
  ["longgang", ["大福新村"]],
  ["pingshan", ["坑梓秀山新村", "秀山新村"]],
  ["guangming", ["大围新村"]],
  ["guangming", ["新围旧村"]],
  ["yantian", ["沙头新村", "沙头新村(盐田)"]],
  ["yantian", ["暗径新村"]],
  ["dapeng", ["水头沙社区", "水头沙村"]],
];

const guangzhouVillages = GUANGZHOU_PLACES.filter(({ category }) => category === "城中村")
  .map(({ districtId, name, aliases }): [string, string[]] => [districtId, [name, ...aliases]]);

export function isNamedVillage(name: string, districtName: string, streetName?: string, city: CityId = "sz") {
  const district = housingDistrictId(districtName, streetName, city);
  const key = normalizeHousingName(name);
  return (city === "gz" ? guangzhouVillages : villages).some(([id, names]) => (!districtName || id === district) &&
    names.some((candidate) => normalizeHousingName(candidate) === key));
}
