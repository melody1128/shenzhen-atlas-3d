"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight, ExternalLink, MapPinned } from "lucide-react";
import { useCity } from "@/components/CityContext";
import type { District, Street } from "@/types/atlas";

interface AreaNavigatorProps {
  selectedDistrictId: string | null;
  selectedStreetId?: string;
  onDistrictSelect: (district: District) => void;
  onStreetSelect: (district: District, street: Street) => void;
}

export function AreaNavigator({ selectedDistrictId, selectedStreetId, onDistrictSelect, onStreetSelect }: AreaNavigatorProps) {
  const city = useCity();
  const [expandedId, setExpandedId] = useState<string>(selectedDistrictId ?? city.homeDistrictId);
  const expandedDistrict = city.districtById.get(expandedId);

  return (
    <div className="area-navigator">
      <div className="panel-section-heading">
        <div><span className="eyebrow">ADMINISTRATIVE INDEX</span><h2>{city.name}区域目录</h2></div>
        {city.streets.length > 0 && <span className="count-badge">{city.streets.length} {city.unitLabel}</span>}
      </div>
      <div className="coverage-note"><MapPinned size={15} /><span>{city.overview}<br /><small>区划资料{city.districts[0]?.source.publishedAt && ` · ${city.districts[0].source.publishedAt}`}</small></span></div>
      <div className="district-list">
        {city.districts.map((district) => {
          const expanded = expandedId === district.id;
          const selected = selectedDistrictId === district.id;
          return (
            <div className={`district-group ${selected ? "selected" : ""}`} key={district.id}>
              <div className="district-row">
                <button
                  type="button"
                  className="district-main-button"
                  onClick={() => { if (district.streets.length) setExpandedId(district.id); onDistrictSelect(district); }}
                  aria-current={selected ? "true" : undefined}
                >
                  <span className="district-color" style={{ backgroundColor: district.color }} />
                  <span><strong>{district.name}</strong><small>{district.kind}{district.streets.length > 0 && ` · ${district.streets.length} 个${city.unitLabel}`}</small></span>
                </button>
                {district.streets.length > 0 && <button
                  type="button"
                  className="district-expand-button"
                  aria-label={`${expanded ? "收起" : "展开"}${district.name}`}
                  onClick={() => setExpandedId(expanded ? "" : district.id)}
                >
                  {expanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                </button>}
              </div>
              {expanded && (
                <div className="street-list">
                  {district.streets.map((street) => {
                    const count = city.communities(street)?.length ?? 0;
                    return (
                      <button
                        type="button"
                        key={street.id}
                        className={selectedStreetId === street.id ? "active" : ""}
                        onClick={() => onStreetSelect(district, street)}
                      >
                        <span>{street.name}</span>
                        <small>{count ? `${count} ${city.communityLabel}` : "边界暂缺"}</small>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
      {expandedDistrict?.id === "dapeng" && <p className="legal-note">点大鹏新区可定位到葵涌，也可进入各街道。</p>}
      <a className="source-link" href={city.districts[0]?.source.url} target="_blank" rel="noreferrer">
        查看{city.name}区划资料 <ExternalLink size={13} />
      </a>
    </div>
  );
}
