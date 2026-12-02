"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ChevronLeft, ChevronRight, ExternalLink, LoaderCircle, Minus, Plus, TrainFront, X } from "lucide-react";
import { useCity } from "@/components/CityContext";
import type { MetroLine } from "@/data/metro-lines";
import type { Coordinate } from "@/types/atlas";

interface Props {
  onClose: () => void;
  onStation: (name: string, location?: Coordinate) => Promise<boolean>;
}

export function MetroDialog({ onClose, onStation }: Props) {
  const city = useCity();
  const railName = city.id === "mo" ? "轻轨" : city.id === "hk" ? "港铁" : "地铁";
  const locationRef = useRef(city.stationLocations);
  const frame = useRef<HTMLIFrameElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const requestRef = useRef(0);
  const onStationRef = useRef(onStation);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [lines, setLines] = useState<MetroLine[]>(city.metroLines);
  const [lineId, setLineId] = useState(city.metroLines[0].id);
  const [edges, setEdges] = useState({ start: true, end: false });
  const [pending, setPending] = useState("");
  const [message, setMessage] = useState("");
  const line = lines.find((item) => item.id === lineId) ?? city.metroLines[0];

  useEffect(() => { onStationRef.current = onStation; }, [onStation]);

  const selectStation = async (station: string) => {
    const request = ++requestRef.current;
    const label = station.endsWith("站") ? station : `${station}站`;
    setPending(label);
    setMessage("");
    const coords = locationRef.current?.[station];
    const location = Array.isArray(coords) && Number.isFinite(coords[0]) && Number.isFinite(coords[1])
      ? { lng: coords[0], lat: coords[1] } : undefined;
    const found = await onStationRef.current(station, location).catch(() => false);
    if (request !== requestRef.current) return;
    setPending("");
    if (!found) setMessage(`暂时无法定位${label}，请稍后再试。`);
  };

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    const receive = (event: MessageEvent) => {
      if (event.origin !== location.origin || event.source !== frame.current?.contentWindow || event.data?.type !== "atlas:metro" ||
        event.data.city !== city.subwayCode) return;
      if (event.data.status === "ready" || event.data.status === "error") setState(event.data.status);
      if (Array.isArray(event.data.lines) && event.data.lines.length) setLines(event.data.lines as MetroLine[]);
      if (event.data.locations && typeof event.data.locations === "object") {
        locationRef.current = event.data.locations;
      }
      if (typeof event.data.station === "string" && event.data.station.length <= 40) void selectStation(event.data.station);
    };
    window.addEventListener("message", receive);
    return () => {
      requestRef.current += 1;
      dialog?.close();
      window.removeEventListener("message", receive);
    };
  }, [city.subwayCode]);

  const updateEdges = () => {
    if (!strip.current) return;
    const { scrollLeft, clientWidth, scrollWidth } = strip.current;
    setEdges({ start: scrollLeft <= 1, end: scrollLeft + clientWidth >= scrollWidth - 1 });
  };

  useEffect(() => {
    const scroller = strip.current;
    if (!scroller) return;
    scroller.scrollLeft = 0;
    const resize = new ResizeObserver(updateEdges);
    resize.observe(scroller);
    if (scroller.firstElementChild) resize.observe(scroller.firstElementChild);
    return () => resize.disconnect();
  }, [line.id]);

  const pageStations = (direction: number) => {
    const scroller = strip.current;
    if (!scroller) return;
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth";
    scroller.scrollBy({ left: direction * scroller.clientWidth * 0.85, behavior });
  };

  const controlOverview = (action: "in" | "out" | "fit") => {
    frame.current?.contentWindow?.postMessage({ type: "atlas:metro-view", action }, location.origin);
  };

  return (
    <dialog className="metro-dialog" ref={dialogRef} aria-labelledby="metro-title" onCancel={(event) => { event.preventDefault(); onClose(); }}>
      <header className="metro-heading">
        <div><TrainFront size={19} /><h2 id="metro-title">{city.name}{railName}线路图</h2></div>
        <button className="icon-button" type="button" onClick={onClose} aria-label="关闭地铁线路图"><X size={18} /></button>
      </header>
      <p className="metro-instruction">点站名跳到地图，优先定位一个出入口。</p>
      <section aria-labelledby="metro-overview" className="metro-overview">
        <div className="metro-section-bar">
          <h3 id="metro-overview">全市线网 <span>可拖动、缩放</span></h3>
          <div className="metro-controls" aria-label="线网缩放">
            <button type="button" disabled={state !== "ready"} onClick={() => controlOverview("out")} aria-label="缩小线网"><Minus size={17} /></button>
            <button type="button" disabled={state !== "ready"} onClick={() => controlOverview("in")} aria-label="放大线网"><Plus size={17} /></button>
            <button type="button" disabled={state !== "ready"} onClick={() => controlOverview("fit")}>恢复全览</button>
          </div>
        </div>
        <div className="metro-frame-wrap">
          <iframe ref={frame} src={`/metro.html?city=${city.subwayCode}`} title={`高德${city.name}地铁全市线网`} />
          {state !== "ready" && <p className="metro-frame-status" role="status">{state === "loading" ? "正在加载全市地铁线网…" : "总览暂未加载，可点下方线路和站名。"}</p>}
        </div>
      </section>
      <section className="metro-line" aria-labelledby="metro-line-title" style={{ "--metro-line-color": line.color } as CSSProperties}>
        <div className="metro-section-bar">
          <label id="metro-line-title" className="metro-line-picker">
            分线路
            <select aria-label="切换地铁线路" value={line.id} onChange={(event) => { setLineId(event.target.value); setMessage(""); }}>
              {lines.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
          <div className="metro-controls" aria-label="翻看站点">
            <button type="button" disabled={edges.start} onClick={() => pageStations(-1)} aria-label="查看前面的站点"><ChevronLeft size={18} /></button>
            <button type="button" disabled={edges.end} onClick={() => pageStations(1)} aria-label="查看后面的站点"><ChevronRight size={18} /></button>
          </div>
        </div>
        <p className="metro-line-info"><span>{line.stations[0]} ↔ {line.stations.at(-1)} · {line.stations.length} 站</span><small>左右滑动看全线</small></p>
        <div className="metro-stations" ref={strip} onScroll={updateEdges} aria-label={`${line.name}站点，可横向滚动`} tabIndex={0}>
          <div className="metro-station-track">
            {line.stations.map((name) => (
              <button type="button" key={name} onClick={() => void selectStation(name)} aria-label={name.endsWith("站") ? name : `${name}站`}>
                <span aria-hidden="true" />{name}
              </button>
            ))}
          </div>
        </div>
      </section>
      {pending && <p className="metro-feedback" role="status"><LoaderCircle size={15} className="spin" />正在查找{pending}出入口…</p>}
      {message && <p className="metro-feedback" role="status">{message}</p>}
      <a className="metro-source" href={city.metroSource} target="_blank" rel="noreferrer">{city.name}{railName}官方线网 <ExternalLink size={12} /></a>
    </dialog>
  );
}
