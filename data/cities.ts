import { COMMUNITY_SOURCE, communitiesOfStreet } from "@/data/communities";
import { DISTRICTS } from "@/data/districts";
import { GUANGZHOU_COMMUNITIES, GUANGZHOU_DISTRICTS, GANGWAN_SOURCE } from "@/data/guangzhou-districts";
import { GUANGZHOU_PLACES } from "@/data/guangzhou-places";
import { GUANGZHOU_METRO_LINES, GUANGZHOU_STATION_LOCATIONS, METRO_LINES, type MetroLine } from "@/data/metro-lines";
import { CURATED_PLACES } from "@/data/places";
import type { CityId, CuratedPlace, District, Street } from "@/types/atlas";

interface CityDefinition {
  id: CityId;
  name: string;
  englishName: string;
  path: string;
  subwayCode: string;
  metroSource: string;
  metroLines: [MetroLine, ...MetroLine[]];
  stationLocations?: Record<string, [number, number]>;
  center: [number, number];
  zoom: number;
  districts: District[];
  places: CuratedPlace[];
  homeDistrictId: string;
  overview: string;
  unitLabel: "街道" | "镇街";
  communityLabel: "社区" | "村居";
  communities: (street: Street) => string[] | null;
  communitySource: (street: Street) => typeof COMMUNITY_SOURCE;
  discoverIds: string[];
}

function defineCity(city: CityDefinition) {
  const streets = city.districts.flatMap((district) => district.streets);
  return {
    ...city, streets,
    districtById: new Map(city.districts.map((district) => [district.id, district])),
    streetById: new Map(streets.map((street) => [street.id, street])),
    placeById: new Map(city.places.map((place) => [place.id, place])),
    districtNames: new Set(city.districts.map((district) => district.name)),
  };
}

export type AtlasCity = ReturnType<typeof defineCity>;

export const CITIES: Record<CityId, AtlasCity> = {
  sz: defineCity({
    id: "sz", name: "深圳", englishName: "SHENZHEN", path: "/", subwayCode: "4403",
    metroSource: "https://www.szmc.net/map/", metroLines: METRO_LINES, center: [114.0579, 22.5431], zoom: 10.2,
    districts: DISTRICTS, places: CURATED_PLACES, homeDistrictId: "baoan", overview: "9 个行政区 + 1 个功能区",
    unitLabel: "街道", communityLabel: "社区", communities: (street) => communitiesOfStreet(street.name),
    communitySource: () => COMMUNITY_SOURCE,
    discoverIds: ["biz-fanshen", "biz-baoan-center", "biz-houhai", "biz-kejiyuan", "mall-yifangcheng", "village-gushu", "mall-mixc-world", "mall-sz-bay-mixc"],
  }),
  gz: defineCity({
    id: "gz", name: "广州", englishName: "GUANGZHOU", path: "/guangzhou", subwayCode: "4401",
    metroSource: "https://cs.gzmtr.com/ckfw/", metroLines: GUANGZHOU_METRO_LINES, stationLocations: GUANGZHOU_STATION_LOCATIONS, center: [113.407, 23.286], zoom: 9.4,
    districts: GUANGZHOU_DISTRICTS, places: GUANGZHOU_PLACES, homeDistrictId: "gz-tianhe", overview: "11 个行政区",
    unitLabel: "镇街", communityLabel: "村居", communities: (street) => GUANGZHOU_COMMUNITIES[street.id] ?? null,
    communitySource: (street) => street.id === "gz-nansha-gangwan" ? GANGWAN_SOURCE : COMMUNITY_SOURCE,
    discoverIds: ["gz-zhujiang-new-town", "gz-taikoo-hui", "gz-estate-zehui", "gz-village-liede", "gz-park-yuexiu", "gz-rail-south", "gz-mall-nansha", "gz-park-liwan"],
  }),
};
