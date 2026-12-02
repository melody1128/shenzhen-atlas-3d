import { GUANGZHOU_SALES } from "@/data/guangzhou-estate-sales";
import { normalizeHousingName } from "@/lib/housing/estate-name.mjs";
import type { CuratedPlace } from "@/types/atlas";

export const GUANGZHOU_PLACES: CuratedPlace[] = [
  { id: "gz-zhujiang-new-town", name: "珠江新城", aliases: ["珠江新城CBD"], category: "商圈", districtId: "gz-tianhe", areaName: "珠江新城" },
  { id: "gz-taikoo-hui", name: "广州太古汇", aliases: ["太古汇", "太古汇购物商场"], category: "购物中心", districtId: "gz-tianhe", areaName: "石牌街道" },
  { id: "gz-ifc", name: "广州国际金融中心", aliases: ["广州西塔", "国际金融中心"], category: "办公楼", districtId: "gz-tianhe", areaName: "珠江新城" },
  { id: "gz-park-yuexiu", name: "越秀公园", aliases: [], category: "公园", districtId: "gz-yuexiu" },
  { id: "gz-rail-station", name: "广州站", aliases: ["广州火车站"], category: "铁路车站", districtId: "gz-yuexiu" },
  { id: "gz-rail-south", name: "广州南站", aliases: [], category: "铁路车站", districtId: "gz-panyu", areaName: "石壁街道" },
  { id: "gz-park-haizhu", name: "海珠湿地公园", aliases: ["海珠湿地", "海珠国家湿地公园"], category: "公园", districtId: "gz-haizhu" },
  { id: "gz-park-liwan", name: "荔湾湖公园", aliases: [], category: "公园", districtId: "gz-liwan" },
  { id: "gz-park-baiyun", name: "白云儿童公园", aliases: ["广州市儿童公园"], category: "公园", districtId: "gz-baiyun" },
  { id: "gz-mall-highsun", name: "海印又一城", aliases: ["海印又一城购物中心"], category: "购物中心", districtId: "gz-panyu" },
  { id: "gz-mall-huadu", name: "广州融创茂", aliases: ["融创茂", "广州融创茂购物中心"], category: "购物中心", districtId: "gz-huadu" },
  { id: "gz-mall-nansha", name: "南沙万达广场", aliases: ["万达广场(广州南沙店)", "广州南沙万达广场"], category: "购物中心", districtId: "gz-nansha" },
  { id: "gz-mall-conghua", name: "欣荣宏国际商贸城", aliases: ["欣荣宏国际商贸城购物中心"], category: "购物中心", districtId: "gz-conghua" },
  { id: "gz-mall-zengcheng", name: "增城万达广场", aliases: ["万达广场(广州增城店)", "广州增城万达广场"], category: "购物中心", districtId: "gz-zengcheng" },
  { id: "gz-metro-science", name: "科学城地铁站", aliases: ["科学城"], category: "地铁站", districtId: "gz-huangpu" },
  { id: "gz-village-liede", name: "猎德村", aliases: [], category: "城中村", districtId: "gz-tianhe", areaName: "猎德街道" },
  { id: "gz-village-tangxia", name: "棠下村", aliases: [], category: "城中村", districtId: "gz-tianhe", areaName: "棠下街道" },
  { id: "gz-village-shijing", name: "石井村", aliases: [], category: "城中村", districtId: "gz-baiyun" },
  { id: "gz-estate-zehui", name: "泽晖苑", aliases: ["华景新城泽晖苑"], category: "住宅小区", districtId: "gz-tianhe", areaName: "华景新城" },
  { id: "gz-estate-dongfeng", name: "东风广场", aliases: [], category: "住宅小区", districtId: "gz-yuexiu" },
  { id: "gz-estate-guangda", name: "光大花园", aliases: [], category: "住宅小区", districtId: "gz-haizhu" },
  { id: "gz-estate-nansha-poly", name: "保利南沙天汇", aliases: ["保利天曦花园", "保利·南沙天汇", "南沙天汇"], category: "住宅小区", districtId: "gz-nansha", areaName: "黄阁镇" },
  { id: "gz-estate-qifu", name: "祈福新邨", aliases: ["祈福新村"], category: "住宅小区", districtId: "gz-panyu" },
];


// Keep verified housing records searchable under their public project name, even when the map uses an alias.
const existing = new Set(GUANGZHOU_PLACES.map(({ districtId, name }) => `${districtId}:${name}`));
for (const [districtId, name, areaName] of GUANGZHOU_SALES) {
  const key = `${districtId}:${name}`;
  if (existing.has(key)) continue;
  GUANGZHOU_PLACES.push({ id: `${districtId}-estate-${normalizeHousingName(name)}`, name, aliases: [], category: "住宅小区", districtId, areaName });
  existing.add(key);
}
