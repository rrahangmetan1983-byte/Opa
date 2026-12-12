// Inverse projection of visible Web Mercator tiles onto the Three.js sphere.
// Tiles are sampled only for the current viewport, after movement settles.
import { Matrix4 } from "./vendor/three.core.min.js";
const sources = {
  Wegenkaart: (z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`,
  Satelliet: (z, x, y) =>
    `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`,
  Topografisch: (z, x, y) =>
    `https://a.tile.opentopomap.org/${z}/${x}/${y}.png`,
};
const credits = {
  Wegenkaart: "© OpenStreetMap-bijdragers",
  Satelliet: "© Esri, Maxar, Earthstar Geographics e.a.",
  Topografisch: "© OpenStreetMap · SRTM · OpenTopoMap (CC BY-SA)",
};
const cache = new Map();
async function pixels(url, street, signal) {
  if (cache.has(url)) return cache.get(url);
  const response = await fetch(url, { signal });
  if (!response.ok) throw Error(response.status);
  const img = await createImageBitmap(await response.blob());
  const tile = document.createElement("canvas");
  tile.width = tile.height = 256;
  const c = tile.getContext("2d");
  if (street)
    c.filter =
      "grayscale(1) invert(1) sepia(1) hue-rotate(155deg) saturate(2) contrast(.79)";
  c.drawImage(img, 0, 0, 256, 256);
  img.close();
  const data = new Uint32Array(c.getImageData(0, 0, 256, 256).data.buffer);
  if (cache.size >= 80) cache.delete(cache.keys().next().value);
  cache.set(url, data);
  return data;
}

export function sphereLayers(atlas, redraw) {
  const select = atlas.querySelector("select");
  const credit = atlas.querySelector(".globe-credit");
  const status = atlas.querySelector(".globe-status");
  const texture = document.createElement("canvas");
  const previous = document.createElement("canvas");
  let lastView, preview;
  let timer,
    key,
    controller,
    ready = false;
  try {
    const saved = localStorage.getItem("opa-globe");
    if (saved in credits || saved === "Archief") select.value = saved;
  } catch {}
  select.onchange = () => {
    try {
      localStorage.setItem("opa-globe", select.value);
    } catch {}
    redraw();
  };
  async function render(
    { w, h, cx, cy, r, matrix, layer, scale, lat },
    signal,
  ) {
    const W = Math.round(w * scale),
      H = Math.round(h * scale);
    texture.width = W;
    texture.height = H;
    const ctx = texture.getContext("2d");
    const data = ctx.createImageData(W, H),
      buffer = new Uint32Array(data.data.buffer);
    const inverse = new Matrix4().copy(matrix).invert().elements;
    const z = Math.max(
      1,
      Math.min(
        layer === "Topografisch" ? 17 : 19,
        Math.round(
          Math.log2((2 * Math.PI * r * Math.cos((lat * Math.PI) / 180)) / 256),
        ),
      ),
    );
    const n = 2 ** z,
      keys = new Map(),
      jobs = [];
    const lookup = new Uint32Array(W * H);
    // Map a screen pixel back to the front hemisphere, then into a tile.
    for (let j = 0; j < H; j++) {
      const b = (cy - (j + 0.5) / scale) / r;
      for (let i = 0; i < W; i++) {
        const a = ((i + 0.5) / scale - cx) / r;
        const d = 1 - a * a - b * b;
        if (d <= 0) continue;
        const c = Math.sqrt(d);
        const x = inverse[0] * a + inverse[4] * b + inverse[8] * c;
        const y = inverse[1] * a + inverse[5] * b + inverse[9] * c;
        const zz = inverse[2] * a + inverse[6] * b + inverse[10] * c;
        const u = (0.5 + Math.atan2(x, zz) / (2 * Math.PI)) * n;
        const v = (0.5 - Math.atanh(y) / (2 * Math.PI)) * n;
        if (!(v >= 0 && v < n)) continue;
        const tx = Math.floor(u) % n,
          ty = Math.floor(v),
          id = ty * n + tx;
        let slot = keys.get(id);
        if (slot === undefined) {
          slot = jobs.length + 1;
          keys.set(id, slot);
          jobs.push({ url: sources[layer](z, tx, ty), slot, d });
        }
        lookup[j * W + i] =
          slot * 65536 + (((v * 256) & 255) << 8) + ((u * 256) & 255);
      }
    }
    jobs.sort((a, b) => b.d - a.d);
    let loaded = 0,
      failed = 0;
    async function worker() {
      while (jobs.length && !signal.aborted) {
        const { url, slot } = jobs.shift();
        try {
          const tile = await pixels(url, layer === "Wegenkaart", signal);
          if (signal.aborted) return;
          for (let i = 0; i < lookup.length; i++)
            if (lookup[i] >>> 16 === slot) buffer[i] = tile[lookup[i] & 65535];
          loaded++;
          ctx.putImageData(data, 0, 0);
          ready = true;
          redraw();
        } catch {
          if (signal.aborted) return;
          failed++;
        }
      }
    }
    await Promise.all(Array.from({ length: 4 }, worker));
    if (signal.aborted) return;
    status.textContent = failed
      ? loaded
        ? "Kaart deels geladen"
        : "Kaartlaag niet beschikbaar"
      : "";
    atlas.dataset.tiles = String(loaded);
  }
  return (ctx, params) => {
    const { w, h, cx, cy, r, lat, lon } = params;
    const layer = select.value;
    const next = [w, h, r, lat, lon, layer, cx, cy].join("/");
    if (next !== key) {
      key = next;
      if (ready && lastView) {
        previous.width = texture.width;
        previous.height = texture.height;
        previous.getContext("2d").drawImage(texture, 0, 0);
        preview = lastView;
      }
      ready = false;
      lastView = { ...params, layer };
      clearTimeout(timer);
      controller?.abort();
      credit.textContent = credits[layer] || "";
      status.textContent = "";
      atlas.dataset.tiles = "0";
      if (sources[layer]) {
        controller = new AbortController();
        const signal = controller.signal;
        timer = setTimeout(() => {
          status.textContent = "Kaart laden…";
          render(
            { ...params, layer, scale: Math.min(devicePixelRatio, 1.5) },
            signal,
          ).catch(() => {
            if (!signal.aborted)
              status.textContent = "Kaartlaag niet beschikbaar";
          });
        }, 160);
      }
    }
    // Keep the latest imagery under the pointer while adjacent tiles arrive.
    if (!ready && preview?.layer === layer && r > Math.max(w, h)) {
      const ratio = r / preview.r;
      const x =
        (((preview.lon - lon) * Math.PI) / 180) *
        r *
        Math.cos((lat * Math.PI) / 180);
      const y = (((lat - preview.lat) * Math.PI) / 180) * r;
      if (ratio > 0.4 && ratio < 3 && Math.abs(x) < w && Math.abs(y) < h)
        ctx.drawImage(
          previous,
          x - preview.cx * ratio,
          y - preview.cy * ratio,
          preview.w * ratio,
          preview.h * ratio,
        );
    }
    if (ready) ctx.drawImage(texture, -cx, -cy, w, h);
  };
}
