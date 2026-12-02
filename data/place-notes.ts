import { housingDistrictId } from "@/data/estate-sales";
import type { CityId, PlaceCategory } from "@/types/atlas";

const profiles = [
  {
    district: "mo-820006",
    names: ["濠尚"],
    category: "住宅小区",
    address: "澳门嘉模堂区氹仔广东大马路681号",
    summary: "氹仔广东大马路的住宅屋苑。",
    source: { name: "澳门中原屋苑资料", url: "https://mo.centanet.com/project/BuildingDetails?id=12397" },
  },
  {
    district: "hk-810004",
    names: ["香港仔中心"],
    category: "住宅小区",
    address: "香港南区香港仔南宁街",
    summary: "香港仔的住宅屋苑。",
    source: { name: "香港中原屋苑资料", url: "https://hk.centanet.com/estate/zh-cn/%E9%A6%99%E6%B8%AF%E4%BB%94%E4%B8%AD%E5%BF%83/2-TIXSIHNOHD" },
  },
  {
    district: "gz-nansha",
    names: ["保利南沙天汇", "保利·南沙天汇", "保利天曦花园"],
    category: "住宅小区",
    address: "广州市南沙区黄阁镇黄阁南路与进港大道交汇处西南侧",
    summary: "南沙黄阁的住宅小区。",
    source: { name: "房天下小区资料", url: "https://www.fang.com/xinfang/gz-2811175770/" },
  },
  {
    district: "gz-tianhe",
    names: ["广州太古汇", "太古汇", "太古汇购物商场"],
    category: "购物中心",
    address: "广州市天河区天河路383号",
    summary: "天河路商圈的综合商业项目，包含购物中心、写字楼和酒店，可由地铁石牌桥站前往。",
    source: { name: "太古地产", url: "https://www.swireproperties.com/zh-cn/portfolio/current-developments/taikoo-hui-guangzhou/" },
  },
  {
    district: "gz-tianhe",
    names: ["广州国际金融中心", "广州国际金融中心西塔", "广州西塔", "国际金融中心(西塔)"],
    category: "办公楼",
    address: "广州市天河区珠江西路5号广州国际金融中心",
    summary: "珠江新城商务区的办公建筑，也称广州西塔，天河中央商务区管理委员会在主塔设有服务点。",
    source: { name: "天河区人民政府", url: "https://www.thnet.gov.cn/gzjg/qzf/thzyswqgwh/lxfs/" },
  },
  {
    district: "baoan",
    names: ["宝安大仟里", "大仟里购物中心", "宝安大仟里购物中心"],
    category: "购物中心",
    address: "深圳市宝安区西乡街道宝安大道与海城路交汇处",
    summary: "宝安西乡的综合购物中心，集合购物、餐饮和休闲娱乐，可从地铁1号线坪洲站A口到达。",
    source: { name: "深圳前海管理局", url: "https://qh.sz.gov.cn/sygnan/qhzx/zthd_1/qhgnz/shzqh/xf/sqjd/content/post_12073733.html" },
  },
  {
    district: "baoan",
    names: ["麻布新村", "麻布邨", "麻布新村(西乡街道)"],
    requiredStreet: "西乡街道",
    category: "城中村",
    address: "深圳市宝安区西乡街道麻布新村",
    summary: "坪洲地铁站B口附近的居民村落，位于新湖路一带。",
    source: { name: "乐有家小区资料", url: "https://shenzhen.leyoujia.com/xq/detail/14789.html" },
  },
  {
    district: "baoan",
    names: ["高树围新村", "共乐高树围新村", "高树围村"],
    category: "城中村",
    address: "深圳市宝安区西乡街道高树围新村",
    summary: "宝安大道附近的西乡居民村落。平台资料将其物业类型列为自建房。",
    source: { name: "58同城爱房小区资料", url: "https://mfang.58.com/sz/xinfang/xq103124471/fangjia/" },
  },
  {
    district: "longgang",
    names: ["深圳布吉万象汇", "布吉万象汇"],
    category: "购物中心",
    address: "深圳市龙岗区布吉街道罗岗社区翔鸽路2号",
    summary: "布吉的大型购物中心，由华润万象生活运营，可从地铁5号线百鸽笼站C口到达。",
    source: { name: "龙岗政府在线", url: "https://www.lg.gov.cn/zjlg/qwlg/lg/content/post_12450104.html" },
  },
  {
    district: "longgang",
    names: ["大芬村", "大芬油画村"],
    category: "城中村",
    address: "深圳市龙岗区布吉街道大芬社区大芬油画村",
    summary: "由大芬村发展形成的油画艺术街区，聚集了画廊和画室，也是深圳特色文化街区。",
    source: { name: "龙岗区文化广电旅游体育局", url: "https://www.lg.gov.cn/bmzz/wtlyj/xxgk/qt/whcyjjkjhzdwhqy/content/post_8335285.html" },
  },
];

const categoryIntros: Record<PlaceCategory, string> = {
  "住宅小区": "住宅小区。下方房价参考以最近一笔可核实的单套公开成交折算。",
  "购物中心": "综合商业场所，标注对应商场整体。",
  "商圈": "商业活动相对集中的街区，可在地图上浏览周边主要地标。",
  "城中村": "城市中的村落地名，定位对应村落整体。",
  "办公楼": "具名商务建筑，常见用途为办公及企业入驻。",
  "律师事务所": "律师提供法律咨询、代理等服务的执业机构。",
  "企业总部": "地图名录中标注为总部、总部园区或总行的办公地点。",
  "银行": "银行营业网点或银行办公建筑。",
  "政务设施": "政府机构或公共服务设施。",
  "派出所": "辖区公安派出所。",
  "地铁站": "地铁站点或对应的站外出入口。",
  "铁路车站": "铁路客运站。",
  "幼儿园": "学前教育园区。",
  "学校": "学校或高校校园。",
  "医院": "医疗机构。",
  "公园": "公共游憩场所。",
  "其他地点": "高德地图名录中的地点。",
};

export function knownPlaceProfile(name: string, districtName: string, category: string, streetName?: string, city: CityId = "sz") {
  const district = housingDistrictId(districtName, streetName, city);
  const key = name.normalize("NFKC");
  return profiles.find((profile) => profile.district === district && profile.category === category && profile.names.includes(key) &&
    (!profile.requiredStreet || profile.requiredStreet === streetName));
}

export function placeIntro(category: string, name: string, locality?: string, rawType?: string) {
  const general = categoryIntros[category as PlaceCategory];
  if (!general) return undefined;

  if (category === "政务设施") {
    if (/税务局|办税服务厅/.test(name)) return "税务机关或办税服务地点，可办理相关涉税事项。";
    if (/公积金/.test(name)) return "住房公积金管理或业务办理地点。";
    if (/街道办事处/.test(name)) return "街道办事处，负责辖区的基层行政工作。";
    if (/社区工作站|居委会|居民委员会/.test(name)) return "社区基层服务机构，面向所在社区居民。";
  }
  if (category === "学校") {
    const schoolType = rawType?.split(/[;|]/).find((type) => ["小学", "中学", "高等院校", "职业技术学校"].includes(type));
    if (schoolType) return `高德地图标注的${schoolType}校址。`;
  }
  if (category === "银行" && /大厦|总部/.test(name)) return "银行办公建筑，高德地图以该楼名标注。";
  if (locality && ["购物中心", "办公楼", "企业总部", "幼儿园", "城中村"].includes(category)) {
    return `位于${locality}。${general}`;
  }
  return general;
}
