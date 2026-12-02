import { COMMUNITY_SOURCE, communitiesOfStreet } from "@/data/communities";
import { DISTRICTS } from "@/data/districts";
import { GUANGZHOU_COMMUNITIES, GUANGZHOU_DISTRICTS, GANGWAN_SOURCE } from "@/data/guangzhou-districts";
import { GUANGZHOU_PLACES } from "@/data/guangzhou-places";
import { GUANGZHOU_METRO_LINES, GUANGZHOU_STATION_LOCATIONS, METRO_LINES, type MetroLine } from "@/data/metro-lines";
import { regionalDistricts, REGIONAL_COMMUNITIES } from "@/data/regional-districts";
import { REGIONAL_METRO } from "@/data/regional-metro";
import { regionalPlaces } from "@/data/regional-places";
import { CURATED_PLACES } from "@/data/places";
import type { CityId, CuratedPlace, District, Street } from "@/types/atlas";

interface CityDefinition {
  id: CityId;
  name: string;
  englishName: string;
  path: string;
  subwayCode: string;
  addressPrefix?: string;
  boundaryPath?: string;
  metroSource: string;
  metroLines: [MetroLine, ...MetroLine[]];
  stationLocations?: Record<string, [number, number]>;
  center: [number, number];
  zoom: number;
  districts: District[];
  places: CuratedPlace[];
  homeDistrictId: string;
  overview: string;
  unitLabel: "街道" | "镇街" | "片区";
  communityLabel: "社区" | "村居";
  communities: (street: Street) => string[] | null;
  communitySource: (street: Street) => typeof COMMUNITY_SOURCE;
  discoverIds: string[];
}

function defineCity(city: CityDefinition) {
  const streets = city.districts.flatMap((district) => district.streets);
  return {
    ...city, streets,
    addressPrefix: city.addressPrefix ?? `${city.name}市`,
    boundaryLabel: city.id === "dg" ? "市域边界" : city.id === "mo" ? "堂区和统计区边界" : "行政区边界",
    districtById: new Map(city.districts.map((district) => [district.id, district])),
    streetById: new Map(streets.map((street) => [street.id, street])),
    placeById: new Map(city.places.map((place) => [place.id, place])),
    districtNames: new Set(city.districts.map((district) => district.name)),
  };
}

export type AtlasCity = ReturnType<typeof defineCity>;

type RegionalCity = keyof typeof REGIONAL_METRO;
type RegionalSettings = Pick<CityDefinition, "name" | "englishName" | "path" | "subwayCode" | "metroSource" | "center" | "zoom" | "overview" | "addressPrefix">;

function defineRegionalCity(id: RegionalCity, settings: RegionalSettings) {
  const districts = regionalDistricts(id);
  const places = regionalPlaces(id);
  const hasTowns = id === "dg" || id === "fs";
  return defineCity({
    id, ...settings, boundaryPath: `/boundaries/${id}.json`,
    metroLines: REGIONAL_METRO[id].lines, stationLocations: REGIONAL_METRO[id].locations,
    districts, places, homeDistrictId: districts[0]?.id ?? "",
    unitLabel: hasTowns ? "镇街" : "片区", communityLabel: "村居",
    communities: (street) => REGIONAL_COMMUNITIES[street.id] ?? null,
    communitySource: () => COMMUNITY_SOURCE, discoverIds: places.slice(0, 8).map((place) => place.id),
  });
}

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
  hk: defineRegionalCity("hk", {
    name: "香港", englishName: "HONG KONG", path: "/hong-kong", subwayCode: "8100", addressPrefix: "香港",
    metroSource: "https://www.mtr.com.hk/ch/customer/services/system_map.html", center: [114.1219, 22.3606], zoom: 10,
    overview: "18 个行政区",
  }),
  mo: defineRegionalCity("mo", {
    name: "澳门", englishName: "MACAO", path: "/macao", subwayCode: "8200", addressPrefix: "澳门",
    metroSource: "https://www.mlm.com.mo/sc/route.html", center: [113.5507, 22.1683], zoom: 12.1,
    overview: "7 个堂区及路氹填海区",
  }),
  dg: defineRegionalCity("dg", {
    name: "东莞", englishName: "DONGGUAN", path: "/dongguan", subwayCode: "4419",
    metroSource: "https://gdjt.dg.gov.cn/xwzx/tpxw/content/mpost_4472271.html", center: [113.8855, 22.9471], zoom: 9.7,
    overview: "4 个街道 · 28 个镇",
  }),
  fs: defineRegionalCity("fs", {
    name: "佛山", englishName: "FOSHAN", path: "/foshan", subwayCode: "4406",
    metroSource: "https://www.fmetro.net/", center: [113.0259, 23.0289], zoom: 9.5,
    overview: "5 个行政区",
  }),
};
