"use client";

import { useMemo, useRef, useState } from "react";
import { Building2, ChevronRight, LoaderCircle, MapPin, Search } from "lucide-react";
import { useCity } from "@/components/CityContext";
import { searchLocalEntries, type SearchEntry } from "@/lib/search/search";
import type { AtlasPlace } from "@/types/atlas";

interface SearchBoxProps {
  mapReady: boolean;
  onSelect: (entry: SearchEntry) => void;
  onPlaceSelect: (place: AtlasPlace) => void;
  onRemoteSearch: (query: string) => Promise<AtlasPlace[]>;
}

export function SearchBox({ mapReady, onSelect, onPlaceSelect, onRemoteSearch }: SearchBoxProps) {
  const city = useCity();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [remotePlaces, setRemotePlaces] = useState<AtlasPlace[]>([]);
  const [loading, setLoading] = useState(false);
  const [remoteError, setRemoteError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const searchRequest = useRef(0);
  const localResults = useMemo(() => searchLocalEntries(query, 12, city.id), [query, city.id]);

  const submit = async () => {
    if (!query.trim()) return;
    setOpen(true);
    inputRef.current?.blur();
    if (!mapReady) {
      setRemoteError("地图服务尚未连接。可以先使用目录中的结果。");
      return;
    }
    const request = ++searchRequest.current;
    setLoading(true);
    setRemoteError("");
    try {
      const places = await onRemoteSearch(query.trim());
      if (request !== searchRequest.current) return;
      setRemotePlaces(places);
      if (!places.length && !localResults.length) setRemoteError("未找到匹配地点，请尝试更完整的名称。");
    } catch (error) {
      if (request === searchRequest.current) setRemoteError(error instanceof Error ? error.message : "搜索暂时不可用");
    } finally {
      if (request === searchRequest.current) setLoading(false);
    }
  };

  const chooseLocal = (entry: SearchEntry) => {
    onSelect(entry);
    setOpen(false);
    setQuery(entry.title);
  };

  const chooseRemote = (place: AtlasPlace) => {
    onPlaceSelect(place);
    setOpen(false);
    setQuery(place.name);
  };

  return (
    <div className="global-search">
      <form
        className="search-field"
        onSubmit={(event) => { event.preventDefault(); void submit(); }}
        role="search"
      >
        <Search size={17} aria-hidden="true" />
        <input
          ref={inputRef}
          value={query}
          onChange={(event) => {
            searchRequest.current += 1;
            setQuery(event.target.value);
            setRemotePlaces([]);
            setRemoteError("");
            setLoading(false);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(event) => { if (event.key === "Escape") { setOpen(false); inputRef.current?.blur(); } }}
          placeholder={`搜索全${city.name}的小区、村、商场…`}
          enterKeyHint="search"
          role="combobox"
          aria-autocomplete="list"
          aria-label="全局地点搜索"
          aria-expanded={open}
          aria-controls="search-results"
        />
        <button className="search-submit" type="submit" disabled={!query.trim() || loading} aria-label={`搜索全${city.name}`}>
          {loading ? <LoaderCircle className="spin" size={15} /> : "搜索"}
        </button>
      </form>
      {open && query.trim() && (
        <div className="search-results" id="search-results">
          <div className="search-results-head">
            <span>{remotePlaces.length ? "地图检索结果" : `${city.name}目录`}</span>
            <small>{remotePlaces.length + localResults.length} 个结果</small>
          </div>
          {localResults.map((entry) => (
            <button key={`${entry.kind}-${entry.id}`} type="button" className="search-result" onClick={() => chooseLocal(entry)}>
              <span className="result-icon">{entry.kind === "curated" ? <Building2 size={16} /> : <MapPin size={16} />}</span>
              <span><strong>{entry.title}</strong><small>{entry.subtitle}</small></span>
              <ChevronRight size={15} />
            </button>
          ))}
          {remotePlaces.map((place) => (
            <button key={place.id} type="button" className="search-result" onClick={() => chooseRemote(place)}>
              <span className="result-icon"><MapPin size={16} /></span>
              <span><strong>{place.name}</strong><small>{place.districtName} · {place.address || "地图服务检索结果"}</small></span>
              <ChevronRight size={15} />
            </button>
          ))}
          {(remoteError || (!localResults.length && !remotePlaces.length && !loading)) && (
            <div className="search-empty">
              <p>{remoteError || `点「搜索」查询${city.name}地图`}</p>
              {!mapReady && !remoteError && <small>当前仅搜索官方区划与内置真实地名线索。</small>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
