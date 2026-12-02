import { describe, expect, it } from "vitest";
import { centalineSearchUrl, latestEstateSale } from "@/data/estate-sales";
import { DISTRICT_SALE_ROWS } from "@/data/city-estate-sales";
import { isNamedVillage } from "@/data/villages";
import { DISTRICTS } from "@/data/districts";
import { knownPlaceProfile } from "@/data/place-notes";
import { readOpenShenzhenSale } from "@/lib/housing/sale-sources.mjs";
import { isRecentSaleDate } from "@/lib/housing/sale-date.mjs";
import { classifyPlace } from "@/lib/map/places";
import { findFangEstate, readFangDesktopSale, readFangSale } from "@/lib/housing/fang-sales.mjs";

describe("map landmarks", () => {
  it("keeps named landmarks and villages while excluding numbered blocks and shops", () => {
    expect(classifyPlace({ name: "经济大厦C座", type: "商务住宅;楼宇;商务写字楼", typecode: "120201" })).toBe("办公楼");
    expect(classifyPlace({ name: "合正汇一城2栋B座", type: "商务住宅;楼宇;商务写字楼", typecode: "120201" })).toBeNull();
    expect(classifyPlace({ name: "瑞幸咖啡(大仟里店)", type: "餐饮服务;咖啡厅", typecode: "050500" })).toBeNull();
    expect(classifyPlace({ name: "宝安大仟里", type: "购物服务;商场;普通商场", typecode: "060102|060101" })).toBe("购物中心");
    expect(classifyPlace({ name: "共乐高树围新村", type: "商务住宅;住宅区;住宅小区", typecode: "120302" })).toBe("城中村");
    expect(classifyPlace({ name: "园岭新村", type: "", typecode: "120302", adname: "福田区" })).toBe("住宅小区");
    expect(classifyPlace({ name: "新木新村", type: "", typecode: "120302", adname: "龙岗区" })).toBe("城中村");
    expect(classifyPlace({ name: "清湖新村", type: "", typecode: "120302" })).toBe("城中村");
  });
});

describe("institutions with mixed POI categories", () => {
  it("recognizes law firms even when the provider also returns a residential code", () => {
    const residential = "商务住宅;住宅区;住宅小区";
    expect(classifyPlace({ name: "上海中联（深圳）律师事务所", type: residential, typecode: "120302", adname: "福田区" })).toBe("律师事务所");
    expect(classifyPlace({ name: "中联深圳办公室", type: "", typecode: "120302|070701" })).toBe("律师事务所");
    expect(classifyPlace({ name: "测试科技有限公司", type: residential, typecode: "120302" })).toBeNull();
    expect(classifyPlace({ name: "某测试地点", type: "公司企业;公司|商务住宅;住宅区;住宅小区", typecode: "170200|120302" })).toBeNull();
  });
});

describe("place-level price references", () => {
  it("enforces a rolling six-calendar-month window including month-end and future dates", () => {
    expect(isRecentSaleDate("2026-02-28", "2026-08-31")).toBe(true);
    expect(isRecentSaleDate("2026-02-27", "2026-08-31")).toBe(false);
    expect(isRecentSaleDate("2026-12-04", "2026-12-03")).toBe(false);
    expect(isRecentSaleDate("2026-11-31", "2026-12-03")).toBe(false);
    expect(latestEstateSale("圣淘沙骏园", "宝安区", undefined, "", "2026-12-03")?.date).not.toBe("2026-05-24");
  });

  it("uses the exact Bao'an community and price per square metre from one sale", () => {
    const sale = latestEstateSale("圣淘沙骏园", "宝安区", undefined, "", "2026-06-01");
    expect(sale?.perSquareMetre).toBeCloseTo(6.39, 2);
    expect(sale?.date).toBe("2026-05-24");
    expect(latestEstateSale("圣淘沙骏园", "南山区")).toBeUndefined();
    expect(latestEstateSale("碧海富通城", "宝安区")).toBeUndefined();
    expect(latestEstateSale("碧海富通城（五期）", "宝安区", undefined, "", "2026-06-01")?.total).toBe(457);
  });

  it("keeps village names and verified estate sales independent", () => {
    expect(isNamedVillage("麻布新村", "宝安区")).toBe(true);
    expect(knownPlaceProfile("麻布新村", "宝安区", "城中村", "石岩街道")).toBeUndefined();
    expect(latestEstateSale("麻布新村", "宝安区")).toBeUndefined();
  });

  it("finds a valid exact-name sale in every Shenzhen district and Dapeng", () => {
    for (const { id, name } of DISTRICTS) {
      const estate = DISTRICT_SALE_ROWS[id === "dapeng" ? "dapengxinqu" : id]?.[0]?.[0];
      expect(estate && latestEstateSale(estate, name)?.perSquareMetre).toBeGreaterThan(0);
    }
    expect(latestEstateSale("承翰半山海", "龙岗区", "大鹏街道")?.date).toBe("2026-11-05");
    expect(latestEstateSale("鹏兴花园2期", "罗湖区")?.total).toBe(420);
    expect(latestEstateSale("鹏兴花园3期", "盐田区")).toBeUndefined();
    expect(latestEstateSale("俊峰丽舍", "南山区")?.total).toBe(550);
  });

  it("keeps alias and district matching for a second transaction source", () => {
    expect(isNamedVillage("大芬油画村", "龙岗区")).toBe(true);
    expect(isNamedVillage("大芬村", "福田区")).toBe(false);
    expect(latestEstateSale("卓越蔚蓝铂樾府", "龙岗区", "葵涌街道")?.source).toBe("房天下");
    expect(latestEstateSale("益田村", "福田区")).toMatchObject({ date: "2026-10-19", total: 430, area: 75.66, source: "房天下" });
    const url = new URL(centalineSearchUrl("承翰半山海", "dapeng"));
    expect(url.pathname).toBe("/chengjiao/dapengxinqu/");
    expect(url.searchParams.get("key")).toBe("承翰半山海");
  });

  it("matches the same district and retains phase numbers for public sale lookup", () => {
    const html = `<a href="/xiaoqu/sz/2810000001.html"><h3>春光花园一期</h3><p class="x-intro"><span>罗湖-东门</span></p></a>
      <a href="/xiaoqu/sz/2810000002.html"><h3>春光花园一期</h3><p class="x-intro"><span>福田-福保</span></p></a>
      <a href="/xiaoqu/sz/2810000003.html"><h3>春光花园二期</h3><p class="x-intro"><span>福田-福保</span></p></a>`;
    expect(findFangEstate(html, "春光花园(第1期)", "futian")?.id).toBe("2810000002");
    expect(findFangEstate(html, "春光花园", "futian")).toBeUndefined();
  });

  it("checks the district and individual phase when reading the second public source", () => {
    const row = (title: string, region: string, date: string, total: string) =>
      `<tr><td>${date}</td><td>${region} · 西乡</td><td><strong>${title}</strong></td><td>3室 / 100㎡</td><td>—</td><td>${total}</td></tr>`;
    const html = `<tbody>${row("测试花园二期", "宝安", "2026-11-09", "380万")}
      ${row("测试花园一期", "南山", "2026-11-09", "370万")}
      ${row("测试花园一期", "宝安", "2026-11-08", "3**万")}
      ${row("测试花园一期", "宝安", "2026-10-28", "360万")}</tbody>`;
    expect(readOpenShenzhenSale(html, "测试花园（一期）", "baoan", "西乡街道", "2026-12-03"))
      .toMatchObject({ date: "2026-10-28", total: 360, area: 100 });
  });

  it("uses the same freshness rule for Guangzhou and matches the exact property", () => {
    const html = `<h3 class="tit_con">泽晖苑成交记录</h3><div><table>
      <tr><td>112.05㎡</td><td>2026-09-05</td><td>418万</td></tr>
      <tr><td>80㎡</td><td>2026-11-08</td><td>4**万</td></tr>
      </table></div>`;
    const estate = { id: "2811007649", title: "泽晖苑" };
    expect(readFangDesktopSale(html, estate, "2026-12-03")).toMatchObject({ date: "2026-09-05", area: 112.05, total: 418 });
    expect(readFangDesktopSale(html, estate, "2027-04-01")).toBeUndefined();
    expect(latestEstateSale("泽晖苑", "天河区", undefined, "", "2026-12-03", "gz")).toMatchObject({ date: "2026-09-05", total: 418 });
    expect(latestEstateSale("泽晖苑", "天河区", undefined, "", "2026-12-03")).toBeUndefined();
  });

  it("uses the latest complete transaction and ignores masked prices, listings, and other phases", () => {
    const row = (name: string, date: string, price: string) => `<li><h3>${name}</h3><p>100㎡</p><p>签约时间：${date}</p><em>${price}</em>万</li>`;
    const html = `<p>挂牌价 <em>999</em>万</p><div class="houseList2 esf esfhistory"><ul>
      ${row("春光花园一期", "2025-11-01", "380")}
      ${row("春光花园一期", "2025-12-01", "400")}
      ${row("春光花园一期", "2025-12-02", "4**")}
      ${row("春光花园二期", "2025-12-03", "600")}
      </ul></div>`;
    expect(readFangSale(html, { id: "2810000001", title: "春光花园一期" }, "sz", "2025-12-05")).toMatchObject({
      date: "2025-12-01", total: 400, area: 100, source: "房天下",
    });
  });
});

describe("city-specific sale records", () => {
  it("matches Hong Kong names in traditional Chinese and retains HKD and usable floor area", () => {
    expect(latestEstateSale("香港仔中心", "南區", undefined, "", "2026-12-03", "hk")).toMatchObject({
      date: "2026-11-26", total: 528, currency: "HKD", areaBasis: "实用",
    });
    expect(latestEstateSale("香港仔中心", "北區", undefined, "", "2026-12-03", "hk")).toBeUndefined();
  });

  it("preserves publication precision and excludes months that overlap the expiry cutoff", () => {
    const sale = latestEstateSale("濠尚", "嘉模堂区", undefined, "", "2026-12-03", "mo");
    expect(sale).toMatchObject({ date: "2026-11", currency: "source-dollar", areaBasis: "建筑" });
    expect(latestEstateSale("濠尚", "嘉模堂区", undefined, "", "2027-05-03", "mo")).toBeUndefined();
  });

  it("scopes Dongguan records by town when the map provides it", () => {
    expect(latestEstateSale("大运城邦四期", "东莞市", "凤岗镇", "", "2026-12-03", "dg")?.total).toBe(149);
    expect(latestEstateSale("大运城邦四期", "东莞市", "塘厦镇", "", "2026-12-03", "dg")).toBeUndefined();
  });
});
