"use client";

import { useEffect, useState } from "react";
import { CircleDollarSign, ExternalLink } from "lucide-react";
import { useCity } from "@/components/CityContext";
import { isRecentPublishedSale } from "@/lib/housing/sale-date.mjs";
import { openShenzhenLookupUrl } from "@/lib/housing/sale-sources.mjs";
import { centalineSearchUrl, fangSearchUrl, type EstateSale } from "@/data/estate-sales";

const pendingSales = new Map<string, Promise<EstateSale | null>>();

function lookupRecentSale(query: string) {
  const existing = pendingSales.get(query);
  if (existing) return existing;

  const lookup = fetch(`/api/housing-sale?${query}`)
    .then(async (response) => {
      if (!response.ok) throw new Error("公开成交查询暂未连接");
      return await response.json() as EstateSale | null;
    })
    .finally(() => { pendingSales.delete(query); });
  pendingSales.set(query, lookup);
  return lookup;
}

export function HousingSalePrice({ name, district, street, isVillage, knownSale }: {
  name: string;
  district?: string;
  street?: string;
  isVillage: boolean;
  knownSale?: EstateSale;
}) {
  const city = useCity();
  const [lastLookup, setLastLookup] = useState<{ query: string; sale?: EstateSale | null; unavailable?: true }>();
  const query = city.id !== "mo" && district && new URLSearchParams({ city: city.id, name, district, street: street ?? "" }).toString();

  useEffect(() => {
    if (!query) return;
    let active = true;
    void lookupRecentSale(query).then(
      (sale) => { if (active) setLastLookup({ query, sale }); },
      () => { if (active) setLastLookup({ query, unavailable: true }); },
    );
    return () => { active = false; };
  }, [query]);

  const lookup = lastLookup?.query === query ? lastLookup : undefined;
  const sale = [lookup?.sale, knownSale].reduce<EstateSale | undefined>((best, item) =>
    item && isRecentPublishedSale(item.date) && (!best || item.date > best.date) ? item : best, undefined);

  const currency = sale?.currency === "HKD" ? "港元" : sale?.currency === "MOP" ? "澳门元"
    : sale?.currency === "source-dollar" ? "" : "元";

  return (
    <section className="detail-section price-section">
      <div className="section-title-row"><h2>{isVillage ? "村内近半年公开成交" : "小区近半年公开成交"}</h2><CircleDollarSign size={17} /></div>
      {sale ? (
        <>
          <strong className="price-value">约 {sale.currency === "source-dollar" ? "$" : ""}{(sale.total / sale.area).toFixed(2)} 万{currency}/㎡</strong>
          <p>{sale.date.length === 7 ? "成交月份" : "成交日期"} · {sale.date}</p>
          <p>{sale.currency === "source-dollar" ? "$" : ""}{sale.total} 万{currency} ÷ {Number(sale.area.toFixed(2))} ㎡{sale.areaBasis ? `（${sale.areaBasis}面积）` : ""}</p>
          {sale.currency === "source-dollar" && <p>来源以 $ 公布，币种未注明。</p>}
          <a className="estate-price-source" href={sale.url} target="_blank" rel="noreferrer">{sale.source} · 单套成交记录 <ExternalLink size={12} /></a>
        </>
      ) : (
        <p role="status">
          {city.id === "mo" ? "该屋苑暂未收录可核验的近半年单套成交。" : query && !lookup ? "正在查询公开成交…" : lookup?.unavailable ? "部分来源暂不可用，目前没有可核验的近半年成交。"
            : "暂未查到近半年内同时公开日期、总价和面积的成交。"}
        </p>
      )}
      {!sale && <div className="price-lookup-links">
        {city.id === "sz" && <a className="estate-price-source" href={centalineSearchUrl(name, district)} target="_blank" rel="noreferrer">查中原成交 <ExternalLink size={12} /></a>}
        {city.id === "hk" || city.id === "mo"
          ? <a className="estate-price-source" href={city.id === "hk" ? "https://hk.centanet.com/estate/zh-cn/index" : "https://mo.centanet.com/Transaction"} target="_blank" rel="noreferrer">查当地公开成交 <ExternalLink size={12} /></a>
          : <a className="estate-price-source" href={fangSearchUrl(name, city.id)} target="_blank" rel="noreferrer">查房天下小区 <ExternalLink size={12} /></a>}
        {city.id === "dg" && <a className="estate-price-source" href={centalineSearchUrl(name, "dongwan")} target="_blank" rel="noreferrer">查中原成交 <ExternalLink size={12} /></a>}
        {city.id === "sz" && <a className="estate-price-source" href={openShenzhenLookupUrl(name).href} target="_blank" rel="noreferrer">查深楼市成交 <ExternalLink size={12} /></a>}
      </div>}
    </section>
  );
}
