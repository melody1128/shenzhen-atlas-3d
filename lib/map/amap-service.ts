import type { AtlasCity } from "@/data/cities";
import { DAPENG_FOCUS, DAPENG_STREET_NAMES } from "@/data/districts";
import { isNamedVillage } from "@/data/villages";
import { LAYER_DEFINITIONS } from "@/data/layers";
import { placeText } from "@/lib/map/place-text.mjs";
import { normalizeHousingName } from "@/lib/housing/estate-name.mjs";
import { straightLineDistance } from "@/lib/geo/distance";
import { loadAMap } from "@/lib/map/amap-loader";
import { classifyPlace, PLACE_BADGES } from "@/lib/map/places";
import type { AtlasPlace, Coordinate, CuratedPlace, District, LayerId, NearbyPlace, PlaceCategory, Street } from "@/types/atlas";

export type BaseMapMode = "standard" | "satellite" | "night";

type BoundaryBackup = { adcode: string; name: string; center: AMap.LngLatTuple; paths: AMap.LngLatTuple[][][] };

const AMAP_SOURCE = { name: "高德地图 JS API 2.0", url: "https://lbs.amap.com/" };

function createMarkerElement(place: AtlasPlace, selected = false): HTMLElement {
  const element = document.createElement(selected ? "div" : "button");
  if (element instanceof HTMLButtonElement) element.type = "button";
  element.className = selected ? "atlas-selection-marker" : "atlas-poi-marker";
  const badge = PLACE_BADGES[place.category];
  element.setAttribute("aria-label", `${place.category} · ${place.name}`);
  element.style.setProperty("--poi-color", badge.color);
  const dot = document.createElement("span");
  dot.className = "atlas-marker-glyph";
  dot.textContent = badge.glyph;
  dot.setAttribute("aria-hidden", "true");
  const label = document.createElement("span");
  label.className = "atlas-marker-label";
  label.textContent = place.name;
  element.append(dot, label);
  return element;
}

/** 地图服务适配器：所有高德原始结构都在此处转换为统一地点模型。 */
export class AtlasMapService {
  private readonly map: AMap.Map;
  private readonly districtPolygons = new Map<string, AMap.Polygon[]>();
  private readonly districtCenters = new Map<string, [number, number]>();
  private markers: AMap.Marker[] = [];
  private viewportRequest = 0;
  private destroyed = false;
  private geographicAreas: BoundaryBackup[] = [];
  private pendingDistrict: string | null = null;
  private selectedPlaceId: string | null = null;
  private readonly resolvedAddresses = new Map<string, Promise<AtlasPlace>>();
  private readonly onPlaceSelect: (place: AtlasPlace) => void;
  private readonly container: HTMLElement;
  private readonly baseLayers: AMap.TileLayer[];
  private selectionMarker: AMap.Marker | null = null;
  private is3D = true;
  private satellite: AMap.TileLayer.Satellite | null = null;
  private buildingLayer: AMap.Buildings | null = null;
  private baseMode: BaseMapMode = "standard";
  private buildingsEnabled = true;

  private constructor(map: AMap.Map, container: HTMLElement, private readonly city: AtlasCity, onPlaceSelect: (place: AtlasPlace) => void) {
    this.map = map;
    this.container = container;
    this.baseLayers = [...map.getLayers()];
    this.onPlaceSelect = onPlaceSelect;
  }

  static async create(container: HTMLElement, city: AtlasCity, onPlaceSelect: (place: AtlasPlace) => void): Promise<AtlasMapService> {
    const api = await loadAMap();
    const map = new api.Map(container, {
      center: city.center,
      zoom: city.zoom,
      viewMode: "3D",
      pitch: 46,
      rotation: 0,
      mapStyle: "amap://styles/darkblue",
      features: ["bg", "road"],
      showLabel: false,
      showBuildingBlock: false,
      showIndoorMap: false,
      resizeEnable: true,
    });
    api.plugin("AMap.Scale", () => map.add(new api.Scale()));
    return new AtlasMapService(map, container, city, onPlaceSelect);
  }

  getZoom(): number {
    return this.map.getZoom();
  }

  onViewportChange(callback: () => void): () => void {
    this.map.on("moveend", callback);
    this.map.on("zoomend", callback);
    return () => {
      this.map.off("moveend", callback);
      this.map.off("zoomend", callback);
    };
  }

  setViewMode(mode: "2D" | "3D"): void {
    this.is3D = mode === "3D";
    this.map.setStatus({ pitchEnable: this.is3D, rotateEnable: this.is3D });
    this.map.setPitch(this.is3D ? this.preferredPitch() : 0, false, 450);
    if (!this.is3D) this.resetNorth();
    this.updateBuildings();
  }

  setBaseMode(mode: BaseMapMode, theme: "dark" | "light"): void {
    const wasSatellite = this.baseMode === "satellite";
    this.baseMode = mode;
    if (this.is3D && wasSatellite !== (mode === "satellite")) this.map.setPitch(this.preferredPitch(), false, 450);
    if (mode === "satellite") {
      this.updateBuildings();
      if (!this.satellite) this.satellite = new AMap.TileLayer.Satellite();
      if (!wasSatellite) this.map.setLayers([this.satellite]);
      return;
    }
    if (wasSatellite) this.map.setLayers(this.baseLayers);
    this.map.setMapStyle(mode === "night" ? "amap://styles/darkblue" : theme === "light" ? "amap://styles/whitesmoke" : "amap://styles/normal");
    this.updateBuildings();
  }

  setBuildingsVisible(visible: boolean): void {
    this.buildingsEnabled = visible;
    this.updateBuildings();
  }

  private updateBuildings(): void {
    const visible = this.buildingsEnabled && this.is3D && this.baseMode !== "satellite";
    if (visible && !this.buildingLayer && typeof AMap.Buildings === "function") {
      this.buildingLayer = new AMap.Buildings({
        zooms: [16.8, 20],
        roofColor: "#e0ddd4",
        wallColor: "#a9b0b2",
        heightFactor: 1,
      });
    }
    this.buildingLayer?.setMap(visible ? this.map : null);
  }

  private preferredPitch(): number {
    return this.baseMode === "satellite" ? 31 : 43;
  }

  resetNorth(): void {
    this.map.setRotation(0, false, 400);
  }

  resetView(): void {
    this.pendingDistrict = null;
    this.map.setZoomAndCenter(this.city.zoom, this.city.center, false, 800);
    this.map.setRotation(0, false, 500);
    this.map.setPitch(this.is3D ? this.preferredPitch() : 0, false, 600);
  }

  private queryDistrict(district: District): Promise<AMap.District | null> {
    return new Promise((resolve, reject) => {
      const search = new AMap.DistrictSearch({ level: "district", extensions: "all", subdistrict: 0 });
      const timer = window.setTimeout(() => reject(new Error(`${district.name}边界查询超时`)), 20_000);
      search.search(district.adcode ?? district.name, (status, result) => {
        window.clearTimeout(timer);
        if (status === "complete") {
          const match = result.districtList?.find((entry) => district.adcode
            ? String(entry.adcode) === district.adcode
            : entry.name === district.name);
          resolve(match ?? null);
        } else if (status === "no_data") resolve(null);
        else reject(new Error(`${district.name}边界查询失败：${result.info ?? status}`));
      });
    });
  }

  async loadDistrictBoundaries(onSelect: (districtId: string) => void) {
    const unavailable: string[] = [];
    let loaded = 0;
    let backedUp = 0;
    const districts = this.city.districts.filter(({ adcode }) => adcode);
    const path = this.city.boundaryPath ?? (this.city.id === "gz" ? "/boundaries/guangzhou.json" : undefined);
    const localOnly = Boolean(this.city.boundaryPath);
    const backup: Promise<BoundaryBackup[]> = path
      ? fetch(path, { signal: AbortSignal.timeout(5000) })
        .then(async (response) => {
          if (!response.ok) return [];
          const { districts } = (await response.json()) as { districts: BoundaryBackup[] };
          this.geographicAreas = districts;
          return districts;
        })
        .catch(() => [])
      : Promise.resolve([]);
    const loadBoundary = async (district: District) => {
      const result = localOnly ? null : await this.queryDistrict(district).catch(() => null);
      if (this.destroyed) return;
      if (result?.center) this.districtCenters.set(district.id, [result.center.getLng(), result.center.getLat()]);
      let paths = result?.boundaries?.map((path) => [path]) ?? [];
      if (!paths.length) {
        const fallback = (await backup).find((item) => item.adcode === district.adcode && item.name === district.name);
        if (this.destroyed) return;
        if (fallback?.paths.length) {
          this.districtCenters.set(district.id, fallback.center);
          paths = fallback.paths.map((polygon) => polygon.map((ring) => ring.map(([lng, lat]) => new AMap.LngLat(lng, lat))));
          if (!localOnly) backedUp += 1;
        }
      }
      if (!paths.length) {
        unavailable.push(district.name);
      } else {
        const polygons = paths.map((path) => {
          const polygon = new AMap.Polygon({
            path,
            strokeColor: district.color,
            strokeWeight: 1,
            strokeOpacity: 0.75,
            fillColor: district.color,
            fillOpacity: 0.07,
            bubble: true,
            cursor: "default",
            zIndex: 12,
          });
          polygon.on("click", () => {
            if (this.getZoom() < 12) onSelect(district.id);
          });
          this.map.add(polygon);
          return polygon;
        });
        this.districtPolygons.set(district.id, polygons);
        loaded += 1;
      }
      if (this.pendingDistrict === district.id) this.flyToDistrict(district.id);
    };

    // Limit simultaneous requests so district queries leave capacity for POI lookups.
    const batchSize = 3;
    for (let start = 0; start < districts.length && !this.destroyed; start += batchSize) {
      await Promise.all(districts.slice(start, start + batchSize).map(loadBoundary));
    }
    return { loaded, unavailable, backedUp };
  }

  setDistrictBoundariesVisible(visible: boolean): void {
    this.districtPolygons.forEach((polygons) => polygons.forEach((polygon) => polygon.setMap(visible ? this.map : null)));
  }

  highlightDistrict(districtId: string | null): void {
    this.districtPolygons.forEach((polygons, id) => {
      const district = this.city.districtById.get(id);
      if (!district) return;
      const selected = id === districtId;
      polygons.forEach((polygon) => polygon.setOptions({
        strokeColor: selected ? "#b9fff0" : district.color,
        strokeWeight: selected ? 2.5 : 1,
        strokeOpacity: districtId && !selected ? 0.22 : 0.82,
        fillOpacity: selected ? 0.2 : districtId ? 0.025 : 0.07,
        zIndex: selected ? 22 : 12,
      }));
    });
  }

  flyToDistrict(districtId: string): boolean {
    this.pendingDistrict = null;
    const polygons = this.districtPolygons.get(districtId);
    if (polygons?.length) {
      this.map.setFitView(polygons, false, [72, 72, 72, 72], 13);
      if (this.is3D) this.map.setPitch(this.preferredPitch(), false, 650);
      return true;
    }
    const center = this.districtCenters.get(districtId);
    if (center) {
      this.map.setZoomAndCenter(12, center, false, 700);
      return true;
    }
    if (districtId === "dapeng") {
      this.map.setZoomAndCenter(12, [DAPENG_FOCUS.lng, DAPENG_FOCUS.lat], false, 700);
      return true;
    }
    this.pendingDistrict = districtId;
    return false;
  }

  private withoutCity(address: string) {
    return address.replace(/^广东省/, "").replace(new RegExp(`^${this.city.name}(?:市|特别行政区)?`), "");
  }

  private locateDistrictName(lng: number, lat: number, provider?: string) {
    const name = typeof provider === "string" ? placeText(provider) : "";
    if (this.city.districtNames.has(name)) return name;
    const exact = this.city.districts.find((district) => district.name.replace(/(?:区|市)$/, "") === name);
    if (exact) return exact.name;
    if (this.city.id === "dg") return "东莞市";
    const insideRing = (ring: AMap.LngLatTuple[]) => {
      let inside = false;
      let previous = ring.at(-1);
      for (const point of ring) {
        if (previous && (point[1] > lat) !== (previous[1] > lat) &&
          lng < (previous[0] - point[0]) * (lat - point[1]) / (previous[1] - point[1]) + point[0]) inside = !inside;
        previous = point;
      }
      return inside;
    };
    const area = this.geographicAreas.find(({ paths }) => paths.some(([outer, ...holes]) =>
      outer && insideRing(outer) && !holes.some(insideRing)));
    return area?.name ?? name;
  }

  private addressOf(city: string, district: string, rest: string) {
    const suffix = rest.replace(/^广东省/, "");
    const withoutCity = city === this.city.addressPrefix ? this.withoutCity(suffix)
      : suffix.replace(new RegExp(`^${city}`), "");
    return `${city}${district === city || withoutCity.startsWith(district) ? "" : district}${withoutCity}`;
  }

  private convertPoi(poi: AMap.Poi, category: PlaceCategory): AtlasPlace | null {
    const lng = poi.location?.getLng();
    const lat = poi.location?.getLat();
    if (lng === undefined || lat === undefined || !Number.isFinite(lng) || !Number.isFinite(lat)) return null;

    const districtName = this.locateDistrictName(lng, lat, poi.adname);
    const providerAddress = typeof poi.address === "string" ? poi.address.trim() : "";
    const isLineName = category === "地铁站" && /号线|罗宝线/.test(providerAddress) && !/路|大道|街道/.test(providerAddress);
    const road = isLineName ? "" : providerAddress;
    const vendorCity = typeof poi.cityname === "string" ? placeText(poi.cityname) : "";
    const areaCity = vendorCity && !vendorCity.startsWith(this.city.name) ? vendorCity : this.city.addressPrefix;
    const address = this.addressOf(areaCity, districtName, road || poi.name);
    return {
      id: `amap-${poi.id}`,
      cityId: this.city.id,
      name: poi.name,
      category,
      address,
      districtName,
      location: { lng, lat },
      coordinateSystem: "GCJ-02",
      source: AMAP_SOURCE,
      updatedAt: new Date().toISOString(),
      confidence: "地图服务检索",
      rawType: poi.type,
      phone: typeof poi.tel === "string" ? poi.tel : undefined,
    };
  }

  private queryPlaces(
    keyword: string,
    options: { types?: string; center?: AMap.LngLatTuple; radius?: number; pageSize?: number; includeNeighborCities?: boolean } = {},
  ): Promise<AMap.Poi[]> {
    const search = new AMap.PlaceSearch({
      city: this.city.name, citylimit: !options.includeNeighborCities, pageSize: options.pageSize ?? 25, extensions: "base",
      ...(options.types ? { type: options.types } : {}),
    });
    return new Promise((resolve, reject) => {
      const timer = window.setTimeout(() => reject(new Error("地点检索超时")), 18_000);
      const complete = (status: string, result: AMap.PlaceSearchResult) => {
        window.clearTimeout(timer);
        if (status === "no_data") resolve([]);
        else if (status === "complete") resolve(result.poiList?.pois ?? []);
        else reject(new Error(result.info ?? "地点检索失败"));
      };
      if (options.center) search.searchNearBy(keyword, options.center, options.radius ?? 1500, complete);
      else search.search(keyword, complete);
    });
  }

  private async searchPlaces(keyword: string, category: PlaceCategory) {
    const pois = await this.queryPlaces(keyword);
    return pois.map((poi) => this.convertPoi(poi, category)).filter((place) => place !== null);
  }

  async searchGlobal(keyword: string): Promise<AtlasPlace[]> {
    const pois = await this.queryPlaces(keyword);
    return pois.flatMap((poi) => {
      const category = classifyPlace(poi, this.city.id);
      const place = category && this.convertPoi(poi, category);
      return place ? [place] : [];
    });
  }

  describePlace(place: AtlasPlace): Promise<AtlasPlace> {
    if (place.streetName || typeof AMap.Geocoder !== "function") return Promise.resolve(place);
    const cached = this.resolvedAddresses.get(place.id);
    if (cached) return cached;

    const baseAddress = place.address === place.name ? place.name : this.withoutCity(place.address);
    const addressWithoutDistrict = place.districtName && baseAddress.startsWith(place.districtName)
      ? baseAddress.slice(place.districtName.length) : baseAddress;
    const hasAddress = Boolean(addressWithoutDistrict && addressWithoutDistrict !== place.name);
    const needsDetail = !hasAddress || (["购物中心", "办公楼", "企业总部", "律师事务所", "银行", "政务设施", "幼儿园", "学校"].includes(place.category) &&
      !/\d+号/.test(addressWithoutDistrict));
    const poiDetail = needsDetail && place.id.startsWith("amap-")
      ? new Promise<AMap.Poi | undefined>((resolve) => {
        const timer = window.setTimeout(() => resolve(undefined), 4400);
        new AMap.PlaceSearch({ city: this.city.name, citylimit: true, pageSize: 1 }).getDetails(place.id.slice(5), (status, result) => {
          window.clearTimeout(timer);
          resolve(status === "complete" ? result?.poiList?.pois?.find((poi) => `amap-${poi.id}` === place.id) : undefined);
        });
      }).catch(() => undefined)
      : Promise.resolve(undefined);

    const lookup = new Promise<AtlasPlace>((resolve) => {
      const timer = window.setTimeout(() => {
        this.resolvedAddresses.delete(place.id);
        resolve(place);
      }, 8500);
      new AMap.Geocoder({ city: this.city.name }).getAddress([place.location.lng, place.location.lat], async (status, response) => {
        const detail = await poiDetail;
        window.clearTimeout(timer);
        const component = status === "complete" ? response?.regeocode?.addressComponent : undefined;
        const streetName = component?.township || undefined;
        const providerDistrict = this.locateDistrictName(place.location.lng, place.location.lat,
          component?.district || detail?.adname || place.districtName);
        const districtName = this.city.id === "sz" && streetName && DAPENG_STREET_NAMES.has(streetName) ? "大鹏新区" : providerDistrict;
        if ((!component && !detail) || !districtName) {
          this.resolvedAddresses.delete(place.id);
          resolve(place);
          return;
        }
        const detailAddress = typeof detail?.address === "string" ? detail.address.trim() : "";
        const nearbyRoad = typeof component?.streetNumber?.street === "string" ? component.streetNumber.street : "";
        let rest = detailAddress || (hasAddress ? addressWithoutDistrict : nearbyRoad ? `${nearbyRoad}附近 · ${place.name}` : place.name);
        if (rest !== place.name) rest = this.withoutCity(rest);
        if (place.districtName && rest.startsWith(place.districtName)) rest = rest.slice(place.districtName.length);
        if (providerDistrict && rest.startsWith(providerDistrict)) rest = rest.slice(providerDistrict.length);
        if (rest.startsWith(districtName)) rest = rest.slice(districtName.length);
        const streetPrefix = streetName && !rest.startsWith(streetName) ? streetName : "";
        const category = place.category === "住宅小区" && isNamedVillage(place.name, districtName, streetName, this.city.id)
          ? "城中村" : place.category;
        resolve({
          ...place,
          category,
          districtName,
          streetName,
          address: this.addressOf(
            typeof component?.city === "string" && component.city && !placeText(component.city).startsWith(this.city.name)
              ? component.city : this.city.addressPrefix, districtName, streetPrefix + (rest || place.name)),

          rawType: detail?.type || place.rawType,
        });
      });
    });
    this.resolvedAddresses.set(place.id, lookup);
    return lookup;
  }

  async locateMetroStation(station: string, location?: Coordinate): Promise<AtlasPlace | null> {
    const name = station.replace(/(?:地铁)?站$/, "");
    const normalize = (value: string) => placeText(value).replace(/[\s()·-]/g, "").toUpperCase();
    const plainName = name.replace(/[（(][^）)]+[）)]$/, "");
    const prefixes = new Set([normalize(name), normalize(plainName)]);
    const nearby = location
      ? { center: [location.lng, location.lat] as AMap.LngLatTuple, radius: 1100, includeNeighborCities: true }
      : {};
    const distance = (poi: AMap.Poi) => location && poi.location
      ? straightLineDistance(location, { lng: poi.location.getLng(), lat: poi.location.getLat() }) : 0;
    const isExit = (poi: AMap.Poi) => {
      if (poi.typecode !== "150501" && !placeText(poi.type ?? "").includes("出入口")) return false;
      if (location && distance(poi) > 1100) return false;
      const name = normalize(poi.name.replace(/[（(][^）)]+[）)](?=(?:地铁)?站)/, ""))
        .replace(/^(?:深圳|广州|佛山|东莞|香港|澳门)?(?:地铁|港铁|轻轨)/, "");
      return [...prefixes].some((prefix) => name.startsWith(prefix) &&
        /^(?:地铁|港铁|轻轨)?站?[A-Z][0-9]?(?:出入口|出口|口)$/.test(name.slice(prefix.length)));
    };
    const exitResults = await this.queryPlaces(location ? plainName : `${plainName}地铁站A口`, {
      types: "150501", pageSize: 24, ...nearby,
    }).catch(() => []);
    const exits = exitResults.filter(isExit).sort((a, b) => distance(a) - distance(b));
    const exit = exits.find((poi) => /A(?:出入口|出口|口)$/.test(poi.name)) ??
      exits[0] ?? (await this.queryPlaces(`${plainName}地铁站`, { types: "150501", pageSize: 18, ...nearby }).catch(() => [])).find(isExit);
    if (exit) return this.convertPoi(exit, "地铁站");
    if (location) {
      // The rail provider also supplies a station point for places without searchable exit POI.
      const stationName = station.endsWith("站") ? station : `${station}站`;
      const districtName = this.locateDistrictName(location.lng, location.lat);
      return {
        id: `metro-${this.city.id}-${station}`, name: stationName, cityId: this.city.id,
        category: "地铁站", address: stationName, districtName,
        location, coordinateSystem: "GCJ-02", source: AMAP_SOURCE,
        updatedAt: new Date().toISOString(), confidence: "地图服务检索",
      };
    }
    const stations = await this.queryPlaces(`${plainName}地铁站`, { types: "150500", pageSize: 15 }).catch(() => []);
    const exact = stations.find((poi) => classifyPlace(poi, this.city.id) === "地铁站" &&
      [...prefixes].some((prefix) => [prefix, `${prefix}站`, `${prefix}地铁站`].includes(normalize(poi.name))));
    return exact ? this.convertPoi(exact, "地铁站") : null;
  }

  async locateCurated(curated: CuratedPlace): Promise<AtlasPlace | null> {
    const district = this.city.districtById.get(curated.districtId);
    const aliases = [curated.name, ...curated.aliases];
    const placeKey = (name: string) => normalizeHousingName(placeText(name));
    const nameKeys = new Set(aliases.map(placeKey));
    const districtMatches = (place: AtlasPlace) => !district || !place.districtName || place.districtName === district.name;
    const keyword = curated.requiredStreet ? `${curated.requiredStreet}${curated.name}` : curated.name;
    const pois = await this.queryPlaces(keyword);
    const exact = (items: AMap.Poi[]) => items.filter((poi) => nameKeys.has(placeKey(poi.name)));
    let matches = exact(pois);
    if (!matches.length && curated.aliases[0]) {
      const alias = curated.aliases[0];
      const fallbackKeyword = curated.requiredStreet ? `${curated.requiredStreet}${alias}` : alias;
      matches = exact(await this.queryPlaces(fallbackKeyword).catch(() => []));
    }
    const landmarks = matches.length || curated.requiredStreet
      ? matches
      : pois.filter((poi) => poi.name.includes(curated.name) && classifyPlace(poi, this.city.id) === curated.category);
    for (const poi of landmarks.slice(0, 3)) {
      const place = this.convertPoi(poi, curated.category);
      if (!place || !districtMatches(place)) continue;
      const resolved = await this.describePlace(place);
      if (!districtMatches(resolved)) continue;
      if (!curated.requiredStreet || curated.requiredStreet === resolved.streetName) return resolved;
    }
    return null;
  }

  async locateStreet(district: District, street: Street): Promise<AtlasPlace | null> {
    const streetBase = street.name.replace(/(?:街道|镇)$/, "");
    const office = street.name.endsWith("镇") ? "人民政府" : "办事处";
    const results = await this.searchPlaces(`${district.name}${street.name}${office}`, "政务设施");
    const districtShortName = district.name.replace(/区|新区/g, "");
    return results.find((place) => place.name.includes(streetBase) && (!place.districtName || !districtShortName || place.districtName.includes(districtShortName)))
      ?? results.find((place) => place.name.includes(streetBase))
      ?? null;
  }

  flyToPlace(place: AtlasPlace): void {
    if (this.destroyed) return;
    this.pendingDistrict = null;
    this.selectionMarker?.setMap(null);
    this.selectedPlaceId = place.id;
    this.selectionMarker = new AMap.Marker({
      position: [place.location.lng, place.location.lat],
      content: createMarkerElement(place, true),
      title: place.name,
      anchor: "bottom-center",
      zIndex: 120,
    });
    this.map.add(this.selectionMarker);
    const zoom = Math.max(this.getZoom(), place.category === "地铁站" ? 17.2 : 15.8);
    this.map.setZoomAndCenter(zoom, [place.location.lng, place.location.lat], false, 650);
    if (this.is3D) this.map.setPitch(this.preferredPitch(), false, 550);
  }

  async syncViewportPlaces(layers: Record<LayerId, boolean>): Promise<Partial<Record<LayerId, number>> | null> {
    const request = ++this.viewportRequest;
    const zoom = this.getZoom();
    const bounds = this.map.getBounds();
    const center = this.map.getCenter();
    const heading: AMap.LngLatTuple = [center.getLng(), center.getLat()];
    const northEast = bounds.getNorthEast();
    const radius = Math.round(Math.max(200, Math.min(5000, straightLineDistance(
      { lng: heading[0], lat: heading[1] },
      { lng: northEast.getLng(), lat: northEast.getLat() },
    ))));
    const counts: Partial<Record<LayerId, number>> = {};
    const definitions = LAYER_DEFINITIONS.filter(({ id, poiTypes, minZoom }) => {
      if (!poiTypes || !layers[id]) return false;
      counts[id] = zoom >= minZoom ? 0 : -1;
      return zoom >= minZoom;
    });
    const groups: LayerId[][] = [
      ["metro", "railway", "malls", "business"],
      ["residential", "villages"],
      ["offices", "banks", "kindergartens", "schools", "government", "police", "parks", "hospitals"],
    ];
    const results = await Promise.all(groups.map((ids) => {
      const types = definitions.filter(({ id }) => ids.includes(id)).map(({ poiTypes }) => poiTypes).join("|");
      return types ? this.queryPlaces("", { types, center: heading, radius, pageSize: 45 }).catch(() => []) : [];
    }));
    if (request !== this.viewportRequest) return null;

    this.markers.forEach((marker) => marker.setMap(null));
    this.markers = [];
    const names = new Set<string>();
    const shown: { x: number; y: number }[] = [];
    const { clientWidth, clientHeight } = this.container;
    // Interleave the query groups so a dense housing cluster cannot hide all the public landmarks.
    const maxGroupSize = Math.max(...results.map((group) => group.length));
    for (let index = 0; index < maxGroupSize && this.markers.length < 24; index += 1) {
      for (const group of results) {
        const poi = group[index];
        if (!poi || this.markers.length >= 24) continue;
        const category = classifyPlace(poi, this.city.id);
        const definition = definitions.find((layer) => layer.category === category ||
          (layer.id === "offices" && category === "企业总部"));
        if (!category || !definition) continue;
        const place = this.convertPoi(poi, category);
        if (!place || place.id === this.selectedPlaceId) continue;
        const position: AMap.LngLatTuple = [place.location.lng, place.location.lat];
        if (!bounds.contains(position)) continue;
        const name = `${place.category}:${place.name.replace(/地铁站|购物中心|\s/g, "")}`;
        if (names.has(name)) continue;

        const point = this.map.lngLatToContainer(position);
        const x = point.getX();
        const y = point.getY();
        if (x < 63 || x > clientWidth - 63 || y < 55 || y > clientHeight - 36) continue;
        if (shown.some((item) => Math.abs(item.x - x) < 99 && Math.abs(item.y - y) < 28)) continue;

        shown.push({ x, y });
        names.add(name);
        counts[definition.id] = (counts[definition.id] ?? 0) + 1;
        const marker = new AMap.Marker({
          position, content: createMarkerElement(place), anchor: "bottom-center", zIndex: 60,
        });
        marker.on("click", () => this.onPlaceSelect(place));
        this.map.add(marker);
        this.markers.push(marker);
      }
    }
    return counts;
  }

  async searchNearby(origin: AtlasPlace, keyword: string, category: PlaceCategory, radius = 1500): Promise<NearbyPlace[]> {
    const types = LAYER_DEFINITIONS.find((definition) => definition.category === category)?.poiTypes;
    const pois = await this.queryPlaces(keyword, {
      types, center: [origin.location.lng, origin.location.lat], radius,
    });
    return pois
      .filter((poi) => classifyPlace(poi, this.city.id) === category)
      .map((poi) => this.convertPoi(poi, category))
      .filter((place): place is AtlasPlace => place !== null && place.id !== origin.id)
      .map((place) => ({ place, straightLineDistance: straightLineDistance(origin.location, place.location) }))
      .sort((a, b) => a.straightLineDistance - b.straightLineDistance)
      .slice(0, 6);
  }

  destroy(): void {
    this.destroyed = true;
    this.viewportRequest += 1;
    this.markers.forEach((marker) => marker.setMap(null));
    this.selectionMarker?.setMap(null);
    this.map.destroy();
  }
}
