import type { CuratedPlace, PlaceCategory } from "@/types/atlas";

type NewCity = "hk" | "mo" | "dg" | "fs";
type PlaceRow = [id: string, name: string, category: PlaceCategory, districtId: string, aliases?: string[], locality?: string];

const rows: Record<NewCity, PlaceRow[]> = {
  hk: [
    ["ifc-mall", "国际金融中心商场", "购物中心", "hk-810001", ["國際金融中心商場", "ifc商场"], "中环"],
    ["ifc-office", "国际金融中心二期", "办公楼", "hk-810001", ["國際金融中心二期", "国金二期"], "中环"],
    ["harbour-city", "海港城", "购物中心", "hk-810005", [], "尖沙咀"],
    ["cityplaza", "太古城中心", "购物中心", "hk-810003", [], "太古"],
    ["taikoo", "太古城", "住宅小区", "hk-810003", [], "太古"],
    ["city-one", "沙田第一城", "住宅小区", "hk-810016", [], "沙田"],
    ["aberdeen-centre", "香港仔中心", "住宅小区", "hk-810004", [], "香港仔"],
    ["south-horizons", "海怡半岛", "住宅小区", "hk-810004", ["海怡半島"], "鸭脷洲"],
    ["kowloon-station", "香港西九龙站", "铁路车站", "hk-810005", ["香港西九龍站", "西九龙站"], "西九龙"],
    ["victoria-park", "维多利亚公园", "公园", "hk-810002", ["維多利亞公園", "维园"], "铜锣湾"],
  ],
  mo: [
    ["venetian", "澳门威尼斯人购物中心", "购物中心", "mo-820007", ["威尼斯人购物中心", "大运河购物中心", "大運河購物中心"], "路氹"],
    ["londoner", "伦敦人购物中心", "购物中心", "mo-820007", ["倫敦人購物中心"], "路氹"],
    ["one-central", "壹号湖畔", "住宅小区", "mo-820004", ["壹號湖畔"], "南湾"],
    ["la-marina", "海名居", "住宅小区", "mo-820001", [], "黑沙环"],
    ["le-port", "寰宇天下", "住宅小区", "mo-820001", [], "黑沙环"],
    ["haoshang", "濠尚", "住宅小区", "mo-820006", [], "氹仔中心区"],
    ["haitian", "海天居", "住宅小区", "mo-820001", [], "黑沙环"],
    ["science-centre", "澳门科学馆", "其他地点", "mo-820004", ["澳門科學館"], "澳门半岛"],
    ["garden", "白鸽巢公园", "公园", "mo-820002", ["白鴿巢公園"], "沙梨头"],
    ["barra", "妈阁站", "地铁站", "mo-820005", ["媽閣站", "妈阁", "妈阁轻轨站"], "妈阁"],
    ["taipa", "氹仔码头站", "地铁站", "mo-820006", ["氹仔碼頭站", "氹仔码头轻轨站"], "氹仔"],
  ],
  dg: [
    ["mall", "东莞国贸中心", "购物中心", "dg-dongguan", ["民盈·国贸城", "民盈国贸城"], "东城街道"],
    ["cbd", "东莞国际商务区", "商圈", "dg-dongguan", ["东莞CBD"], "南城街道"],
    ["civic", "东莞市民服务中心", "政务设施", "dg-dongguan", [], "南城街道"],
    ["rail", "东莞站", "铁路车站", "dg-dongguan", ["东莞火车站"], "石龙镇"],
    ["park", "旗峰公园", "公园", "dg-dongguan", ["黄旗山城市公园"], "东城街道"],
    ["lake", "松山湖中心公园", "公园", "dg-dongguan", [], "松山湖"],
    ["dayun4", "大运城邦四期", "住宅小区", "dg-dongguan", ["大运城邦4期"], "凤岗镇"],
    ["shangdi", "观澜湖上堤洋房", "住宅小区", "dg-dongguan", [], "塘厦镇"],
    ["feicui", "观澜湖翡翠湾", "住宅小区", "dg-dongguan", [], "塘厦镇"],
    ["jinyu", "万科金域华府", "住宅小区", "dg-dongguan", ["万科金域华府小区"], "南城街道"],
  ],
  fs: [
    ["lingnan-estate", "岭南天地", "住宅小区", "fs-chancheng", ["岭南天地住宅"], "祖庙街道"],
    ["lingnan", "岭南天地", "商圈", "fs-chancheng", ["佛山岭南天地"], "祖庙街道"],
    ["icc", "佛山国际金融中心", "办公楼", "fs-nanhai", ["佛山金融中心"], "桂城街道"],
    ["qiandeng", "千灯湖公园", "公园", "fs-nanhai", [], "桂城街道"],
    ["rail", "佛山西站", "铁路车站", "fs-nanhai", [], "狮山镇"],
    ["mall", "顺德欢乐海岸PLUS", "购物中心", "fs-shunde", ["欢乐海岸PLUS"], "大良街道"],
    ["rail-shunde", "顺德站", "铁路车站", "fs-shunde", ["顺德城轨站"], "伦教街道"],
    ["forest", "三水森林公园", "公园", "fs-sanshui", [], "云东海街道"],
    ["park-gaoming", "明湖公园", "公园", "fs-gaoming", [], "荷城街道"],
  ],
};

export function regionalPlaces(city: NewCity): CuratedPlace[] {
  return rows[city].map(([id, name, category, districtId, aliases = [], areaName]) =>
    ({ id: `${city}-place-${id}`, name, category, districtId, aliases, areaName }));
}
