"use client";

import { useEffect, useState } from "react";
import { CircleDollarSign, ExternalLink } from "lucide-react";
import { centalineSearchUrl, fangSearchUrl, type EstateSale } from "@/data/estate-sales";

const pendingSales = new Map<string, Promise<EstateSale | null>>();

function lookupFangSale(query: string) {
  const existing = pendingSales.get(query);
  if (existing) return existing;

  const lookup = fetch(`/api/housing-sale?${query}`)
    .then(async (response) => {
      if (!response.ok) throw new Error("房天下公开成交查询暂未连接");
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
  const [lastLookup, setLastLookup] = useState<{ query: string; sale?: EstateSale | null; unavailable?: true }>();
  const query = district && new URLSearchParams({ name, district, street: street ?? "" }).toString();

  useEffect(() => {
    if (!query) return;
    let active = true;
    void lookupFangSale(query).then(
      (sale) => { if (active) setLastLookup({ query, sale }); },
      () => { if (active) setLastLookup({ query, unavailable: true }); },
    );
    return () => { active = false; };
  }, [query]);

  const lookup = lastLookup?.query === query ? lastLookup : undefined;
  const remoteSale = lookup?.sale;
  const sale = remoteSale && (!knownSale || remoteSale.date > knownSale.date) ? remoteSale : knownSale;

  return (
    <section className="detail-section price-section">
      <div className="section-title-row"><h2>{isVillage ? "村内最近公开成交" : "小区最近公开成交"}</h2><CircleDollarSign size={17} /></div>
      {sale ? (
        <>
          <strong className="price-value">约 {(sale.total / sale.area).toFixed(2)} 万元/㎡</strong>
          <p>签约日期 · {sale.date}</p>
          <p>{sale.total} 万元 ÷ {sale.area} ㎡</p>
          <a className="estate-price-source" href={sale.url} target="_blank" rel="noreferrer">{sale.source} · 单套成交记录 <ExternalLink size={12} /></a>
        </>
      ) : (
        <p role="status">
          {query && !lookup ? "正在查房天下公开成交…" : lookup?.unavailable ? "房天下暂未返回可核验记录，可去原站查看。"
            : "暂未查到含日期、总价和面积的公开成交。"}
        </p>
      )}
      {!sale && <div className="price-lookup-links">
        <a className="estate-price-source" href={centalineSearchUrl(name, district)} target="_blank" rel="noreferrer">查中原成交 <ExternalLink size={12} /></a>
        <a className="estate-price-source" href={fangSearchUrl(name)} target="_blank" rel="noreferrer">查房天下小区 <ExternalLink size={12} /></a>
      </div>}
    </section>
  );
}
