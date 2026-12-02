"use client";

import { ArrowUpRight, Compass, MapPin } from "lucide-react";
import { useCity } from "@/components/CityContext";
import { CITIES, type AtlasCity } from "@/data/cities";
import type { CuratedPlace } from "@/types/atlas";

export function dailyRecommendation(city: AtlasCity = CITIES.sz): CuratedPlace {
  const date = new Date().toISOString().slice(0, 10);
  const score = Array.from(date).reduce((total, character) => total + character.charCodeAt(0), 0);
  return city.places[score % city.places.length] ?? city.places[0]!;
}

export function DiscoverPanel({ onSelect }: { onSelect: (place: CuratedPlace) => void }) {
  const city = useCity();
  const recommendation = dailyRecommendation(city);
  const priority = city.discoverIds.map((id) => city.placeById.get(id)).filter((place): place is CuratedPlace => Boolean(place));
  return (
    <div className="discover-panel">
      <div className="panel-section-heading"><div><span className="eyebrow">CITY FIELD NOTES</span><h2>发现{city.name}</h2></div><Compass size={20} /></div>
      <button className="daily-card" type="button" onClick={() => onSelect(recommendation)}>
        <span className="eyebrow">今天探索一个地方</span>
        <strong>{recommendation.name}</strong>
        <span>{city.districtById.get(recommendation.districtId)?.name} · {recommendation.category}</span>
        <div>打开真实地点检索 <ArrowUpRight size={16} /></div>
      </button>
      <section className="priority-section"><h3>城市地标</h3></section>
      <div className="discovery-grid">
        {priority.map((place) => (
          <button type="button" key={place.id} onClick={() => onSelect(place)}>
            <MapPin size={15} />
            <strong>{place.name}</strong><small>{place.areaName ?? city.districtById.get(place.districtId)?.name} · {place.category}</small>
          </button>
        ))}
      </div>
      <div className="coverage-note"><Compass size={15} /><span>推荐来自项目内已录入的真实地名目录<br /><small>不使用 AI 临时编造地点</small></span></div>
    </div>
  );
}
