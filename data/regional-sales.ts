import type { EstateSale } from "@/data/estate-sales";

// 单套公开成交；澳门来源按月公布，按来源顺序取最近月份的首笔住宅买卖。
export const REGIONAL_SALES: [string, EstateSale][] = [
  ["fs-chancheng",{"name":"岭南天地","areaName":"祖庙","date":"2026-09-26","total":191,"area":100.04,"source":"房天下","url":"https://m.fang.com/chengjiao/fs/EX_1616192.html"}],
  ["dg-dongguan",{"name":"观澜湖上堤洋房","areaName":"塘厦","date":"2026-10-20","total":180,"area":106,"source":"深圳中原地产","url":"https://sz.centanet.com/xiaoqu/xq-prrdsspwtt/cj/"}],
  ["dg-dongguan",{"name":"大运城邦四期","areaName":"凤岗","date":"2026-10-17","total":149,"area":97,"source":"深圳中原地产","url":"https://sz.centanet.com/xiaoqu/xq-prrdjjcfie/cj/"}],
  ["dg-dongguan",{"name":"观澜湖翡翠湾","areaName":"塘厦","date":"2026-09-29","total":2550,"area":293.62,"source":"深圳中原地产","url":"https://sz.centanet.com/xiaoqu/xq-prrdaajebg/cj/"}],
  ["hk-810004",{"name":"香港仔中心","areaName":"","date":"2026-11-26","total":528,"area":40.13411328,"currency":"HKD","areaBasis":"实用","source":"香港中原 · 土地注册处","url":"https://hk.centanet.com/estate/zh-cn/%E9%A6%99%E6%B8%AF%E4%BB%94%E4%B8%AD%E5%BF%83/2-TIXSIHNOHD"}],
  ["mo-820006",{"name":"濠尚","areaName":"氹仔中心区","date":"2026-11","total":688,"area":104.33011392,"areaBasis":"建筑","currency":"source-dollar","source":"澳门中原地产","url":"https://mo.centanet.com/project/BuildingDetails?id=12397"}],
  ["mo-820001",{"name":"海天居","areaName":"黑沙环新填海区","date":"2026-11","total":500,"area":77.01662016,"areaBasis":"建筑","currency":"source-dollar","source":"澳门中原地产","url":"https://mo.centanet.com/Project/BuildingDetails?id=252292"}],
];
