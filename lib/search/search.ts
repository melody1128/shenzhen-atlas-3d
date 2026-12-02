import { CITIES, type AtlasCity } from "@/data/cities";
import type { CuratedPlace, District, Street } from "@/types/atlas";

export type SearchEntry =
  | { kind: "district"; id: string; title: string; subtitle: string; keywords: string[]; data: District }
  | { kind: "street"; id: string; title: string; subtitle: string; keywords: string[]; data: Street }
  | { kind: "curated"; id: string; title: string; subtitle: string; keywords: string[]; data: CuratedPlace };

function entriesForCity(city: AtlasCity): SearchEntry[] {
  return [
    ...city.districts.map((district): SearchEntry => ({
      kind: "district",
      id: district.id,
      title: district.name,
      subtitle: `${district.kind} · ${district.streets.length} 个${city.unitLabel}`,
      keywords: [district.name, district.name.replace(/区|新区/g, ""), district.id],
      data: district,
    })),
    ...city.districts.flatMap((district): SearchEntry[] => district.streets.map((street) => ({
      kind: "street",
      id: street.id,
      title: street.name,
      subtitle: `${district.name} · ${street.name.endsWith("镇") ? "镇" : "街道"}`,
      keywords: [street.name, street.name.replace(/(?:街道|镇)$/, ""), district.name],
      data: street,
    }))),
    ...city.places.map((place): SearchEntry => {
      const district = city.districtById.get(place.districtId);
      return {
        kind: "curated",
        id: place.id,
        title: place.name,
        subtitle: `${district?.name ?? city.name} · ${place.category}`,
        keywords: [place.name, ...place.aliases, place.areaName ?? "", district?.name ?? ""],
        data: place,
      };
    }),
  ];
}

const entriesByCity = { sz: entriesForCity(CITIES.sz), gz: entriesForCity(CITIES.gz) };
export const SEARCH_ENTRIES = entriesByCity.sz;

/** 本地目录搜索不伪造联想内容；远程 POI 检索由地图服务另行完成。 */
export function searchLocalEntries(query: string, limit = 12, cityId: keyof typeof entriesByCity = "sz"): SearchEntry[] {
  const normalized = query.trim().toLocaleLowerCase();
  if (!normalized) return [];
  return entriesByCity[cityId]
    .map((entry) => {
      const title = entry.title.toLocaleLowerCase();
      const matched = entry.keywords.some((keyword) => keyword.toLocaleLowerCase().includes(normalized));
      const score = title === normalized ? 0 : title.startsWith(normalized) ? 1 : matched ? 2 : 99;
      return { entry, score };
    })
    .filter(({ score }) => score < 99)
    .sort((a, b) => a.score - b.score || a.entry.title.length - b.entry.title.length)
    .slice(0, limit)
    .map(({ entry }) => entry);
}
