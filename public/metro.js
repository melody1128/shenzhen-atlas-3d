const networks = {
  "4401": { code: "4401", slug: "guangzhou", name: "广州" },
  "4403": { code: "4403", slug: "shenzhen", name: "深圳" },
  "4406": { code: "4406", slug: "foshan", name: "佛山" },
  "4419": { code: "4419", slug: "dongguan", name: "东莞" },
  "8100": { code: "8100", slug: "xianggang", name: "香港" },
  "8200": { code: "8200", slug: "aomen", name: "澳门" },
};
const code = new URLSearchParams(location.search).get("city");
const city = Object.hasOwn(networks, code) ? networks[code] : networks["4403"];
document.title = `${city.name}地铁线路图`;
const map = document.getElementById("subway-map");
const report = (message) => parent.postMessage({ type: "atlas:metro", city: city.code, ...message }, location.origin);

const timeout = setTimeout(() => report({ status: "error" }), 12_000);
const failed = () => {
  clearTimeout(timeout);
  report({ status: "error" });
};

const data = fetch(`https://webapi.amap.com/subway/data/${city.code}_drw_${city.slug}.json`, { signal: AbortSignal.timeout(7000) })
  .then((response) => {
    if (!response.ok) throw new Error("Line data unavailable");
    return response.json();
  })
  .then((network) => {
    if (network.i !== city.code || !Array.isArray(network.l)) return null;
    const locations = Object.create(null);
    const lines = network.l.flatMap((line) => {
      if (line.su === "0" || typeof line.ls !== "string" || typeof line.ln !== "string" || !Array.isArray(line.st)) return [];
      let name = line.ln.replace(/\/(?!\d+号线$).+$/, "");
      const stations = [...new Set(line.st.flatMap((station) =>
        typeof station.n === "string" && station.n && station.su !== "0" ? [station.n] : []))];
      if (name === "1号线" && stations[0] === "罗湖") stations.reverse();
      if (stations.length < 2) return [];
      if (network.l.some((other) => other !== line && other.ln === line.ln && other.su !== "0")) {
        name += ` · ${stations[0]}–${stations.at(-1)}`;
      }
      for (const station of line.st) {
        if (!stations.includes(station.n) || typeof station.sl !== "string") continue;
        const coords = station.sl.split(",").map(Number);
        if (coords.length === 2 && coords.every(Number.isFinite)) locations[station.n] = coords;
      }
      const color = /^[0-9a-f]{6}$/i.test(line.cl) ? `#${line.cl}` : "#81d58c";
      return [{ id: line.ls, name, color, stations }];
    });
    if (lines.length) report({ lines, locations });
    return lines.length ? network : null;
  })
  .catch(() => null);

window.__shenzhenMetroReady = () => {
  if (typeof window.subway !== "function") {
    failed();
    return;
  }
  try {
    const minScale = 0.06;
    const maxScale = 1.8;
    const view = window.subway("subway-map", { theme: "colorful", minScale, minTmpScale: minScale, maxScale });
    let zoomTimer;
    const getDrawing = () => map.querySelector("#svg-g");
    const control = (action) => {
      const drawing = getDrawing();
      if (!drawing) return;
      const scale = drawing.getCTM()?.a;
      const bounds = drawing.getBBox();
      if (!scale || !bounds.width || !bounds.height) return;
      const fit = Math.min((map.clientWidth - 20) / bounds.width, (map.clientHeight - 20) / bounds.height);
      const target = Math.max(minScale, Math.min(maxScale, action === "fit" ? fit : scale * (action === "in" ? 1.35 : 1 / 1.35)));
      if (zoomTimer) return;
      const center = () => {
        const rect = drawing.getBoundingClientRect();
        view.setCenter({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }, { animate: false });
      };
      if (Math.abs(target - scale) < 0.001) {
        if (action === "fit") center();
        return;
      }

      view.scale(target);
      // The SDK commits its animated zoom on the drag handle's transition end.
      const handle = map.querySelector("#drag_handle");
      const finish = () => {
        clearTimeout(zoomTimer);
        zoomTimer = undefined;
        handle?.removeEventListener("transitionend", finish);
        if (action === "fit") requestAnimationFrame(center);
      };
      handle?.addEventListener("transitionend", finish);
      zoomTimer = setTimeout(finish, 450);
    };

    view.event.on("subway.complete", (_event, result) => {
      if (result?.info === "error" || result?.status === 0) {
        failed();
        return;
      }
      clearTimeout(timeout);
      requestAnimationFrame(() => control("fit"));
      report({ status: "ready" });
    });
    const stationClick = (_event, station) => {
      const name = station?.name ?? station?.n;
      if (typeof name === "string" && name.length > 0) report({ station: name });
    };
    view.event.on("station.touch", stationClick);
    view.event.on("stationName.touch", stationClick);
    window.addEventListener("message", (event) => {
      if (event.origin !== location.origin || event.source !== parent || event.data?.type !== "atlas:metro-view") return;
      const { action } = event.data;
      if (["in", "out", "fit"].includes(action)) control(action);
    });

    map.addEventListener("wheel", (event) => {
      if (!event.deltaY) return;
      event.preventDefault();
      control(event.deltaY < 0 ? "in" : "out");
    }, { passive: false });

    void data.then((network) => {
      if (network) view.setData(network);
      else view.setAdcode(Number(city.code));
    }).catch(failed);
  } catch {
    failed();
  }
};

fetch("/atlas-config.json", { cache: "no-store" })
  .then((response) => response.json())
  .then(({ amapKey }) => {
    if (!amapKey) throw new Error("Missing web key");
    const script = document.createElement("script");
    script.src = "https://webapi.amap.com/subway?" + new URLSearchParams({
      v: "1.0", key: amapKey, callback: "__shenzhenMetroReady",
    });
    script.onerror = failed;
    document.head.appendChild(script);
  })
  .catch(failed);
