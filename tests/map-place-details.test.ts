import { describe, expect, it } from "vitest";
import { centalineSearchUrl, latestEstateSale } from "@/data/estate-sales";
import { DISTRICT_SALE_ROWS } from "@/data/city-estate-sales";
import { estatePriceReference, villagePriceReference } from "@/data/housing-references";
import { DISTRICTS } from "@/data/districts";
import { knownPlaceProfile } from "@/data/place-notes";
import { classifyPlace } from "@/lib/map/places";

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

describe("place-level price references", () => {
  it("uses the exact Bao'an community and price per square metre from one sale", () => {
    const sale = latestEstateSale("圣淘沙骏园", "宝安区");
    expect(sale?.perSquareMetre).toBeCloseTo(6.39, 2);
    expect(sale?.date).toBe("2026-05-24");
    expect(latestEstateSale("圣淘沙骏园", "南山区")).toBeUndefined();
    expect(latestEstateSale("碧海富通城", "宝安区")).toBeUndefined();
    expect(latestEstateSale("碧海富通城（五期）", "宝安区")?.total).toBe(457);
  });

  it("keeps village references separate from estate transactions", () => {
    expect(villagePriceReference("麻布新村", "宝安区", "西乡街道")?.sqm).toBe(14_847);
    expect(villagePriceReference("麻布新村", "宝安区", "石岩街道")).toBeUndefined();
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

  it("supports independent price references and district-specific source links", () => {
    expect(villagePriceReference("大芬村", "龙岗区")?.sqm).toBe(10_908);
    expect(villagePriceReference("大芬油画村", "龙岗区")?.sqm).toBe(10_908);
    expect(villagePriceReference("大芬村", "福田区")).toBeUndefined();
    expect(estatePriceReference("益田村", "福田区")?.source).toBe("深圳乐有家");
    const url = new URL(centalineSearchUrl("承翰半山海", "dapeng"));
    expect(url.pathname).toBe("/chengjiao/dapengxinqu/");
    expect(url.searchParams.get("key")).toBe("承翰半山海");
  });
});
