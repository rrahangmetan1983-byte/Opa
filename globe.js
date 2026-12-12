import { sphereLayers } from "./layers.js";
// Three.js point cloud with a lightweight canvas renderer for devices without WebGL.
import {
  Vector3,
  Object3D,
  OrthographicCamera,
  Matrix4,
  MathUtils,
} from "./vendor/three.core.min.js";

const atlas = document.querySelector("#atlas");
const canvas = atlas.querySelector("canvas");
const ctx = canvas.getContext("2d");
const rad = MathUtils.degToRad;
const earth = new Object3D();
const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
camera.position.z = 3;
camera.updateMatrixWorld();
const transform = new Matrix4();
const projected = new Vector3();
const point = (lon, lat) =>
  new Vector3().setFromSphericalCoords(1, rad(90 - lat), rad(lon));
const cities = [...atlas.querySelectorAll("a")].map((link) => {
  const event = KNIL_APP.events.find((e) => e.id === link.hash.split("/")[1]);
  const [lat, lon] = KNIL_APP.coords(event);
  return { link, position: point(lon, lat) };
});
const grid = [];
for (let lon = 0; lon < 360; lon += 15)
  grid.push(Array.from({ length: 91 }, (_, i) => point(lon, 2 * i - 90)));
for (let lat = -75; lat <= 75; lat += 15)
  grid.push(Array.from({ length: 181 }, (_, i) => point(2 * i, lat)));

const focusLink = document.createElement("a");
focusLink.hidden = true;
atlas.append(focusLink);
let target = null,
  zoom = 1,
  flight = 0;
const land = [];
const home = [-2, 118];
const tiles = sphereLayers(atlas, requestDraw);
let yaw = home[1],
  pitch = home[0],
  frame;
function requestDraw() {
  if (!frame) frame = requestAnimationFrame(draw);
}
function draw() {
  frame = 0;
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (!w || !h) return;
  const scale = Math.min(2, devicePixelRatio);
  const tracking = KNIL_APP.state.page !== "kaart";
  const r = tracking
    ? Math.min(w * 0.42, h * 0.46) * zoom
    : Math.min(w * 0.415, h * 0.76) * zoom;
  const cx = w * (tracking ? 0.5 : 0.47),
    cy = h * (tracking ? 0.5 : 0.53);
  canvas.width = w * scale;
  canvas.height = h * scale;
  ctx.setTransform(scale, 0, 0, scale, cx, cy);
  earth.rotation.set(rad(pitch), -rad(yaw), 0, "ZXY");
  earth.updateMatrixWorld();
  transform
    .multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    .multiply(earth.matrixWorld);
  const project = (p) => projected.copy(p).applyMatrix4(transform);
  const center = project(earth.position).z;
  const ocean = ctx.createRadialGradient(-r * 0.2, -r * 0.45, 0, 0, 0, r);
  ocean.addColorStop(0, "#1c4960");
  ocean.addColorStop(0.85, "#0c283d");
  ocean.addColorStop(1, "#153f56");
  if (r > Math.hypot(w, h)) {
    ctx.fillStyle = "#113247";
    ctx.fillRect(-cx, -cy, w, h);
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, 2 * Math.PI);
    ctx.fillStyle = ocean;
    ctx.shadowColor = "#4888a688";
    ctx.shadowBlur = 40;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#709aae";
    ctx.stroke();
  }
  ctx.beginPath();
  for (const line of grid) {
    let visible = false;
    for (const v of line) {
      const { x, y, z } = project(v);
      if (z < center) ctx[visible ? "lineTo" : "moveTo"](x * r, -y * r);
      visible = z < center;
    }
  }
  ctx.strokeStyle = "#80b7cc40";
  ctx.lineWidth = 0.7;
  ctx.stroke();
  ctx.fillStyle = "#8eb9c4";
  for (const v of land) {
    const { x, y, z } = project(v);
    if (z >= center) continue;
    const size = Math.min(5, Math.max(1, r * 0.006));
    ctx.globalAlpha = 0.25 + 2.6 * (center - z);
    ctx.fillRect(x * r - size / 2, -y * r - size / 2, size, size);
  }
  ctx.globalAlpha = 1;
  tiles(ctx, {
    w,
    h,
    cx,
    cy,
    r,
    lat: pitch,
    lon: yaw,
    matrix: earth.matrixWorld.clone(),
  });
  atlas.dataset.zoom = zoom.toFixed(2);
  atlas.dataset.center = [
    pitch.toFixed(4),
    MathUtils.euclideanModulo(yaw + 180, 360) - 180,
  ].join(",");
  if (tracking) cities.forEach(({ link }) => (link.hidden = true));
  focusLink.hidden = true;
  for (const { link, position } of tracking
    ? target
      ? [target]
      : []
    : cities) {
    const { x, y, z } = project(position);
    const left = cx + x * r,
      top = cy - y * r;
    link.hidden =
      left < 8 || left > w - 8 || z >= center || top < 15 || top > h - 15;
    if (link.hidden) continue;
    link.style.left = MathUtils.clamp(left, 48, w - 48) + "px";
    link.style.top = top + "px";
    link.classList.toggle(
      "above",
      top > h - 54 || (top > 55 && link.hash.endsWith("004")),
    );
    ctx.beginPath();
    ctx.arc(x * r, -y * r, 5, 0, Math.PI * 2);
    ctx.fillStyle = "#ffd38b";
    ctx.shadowColor = "#ffbf5b";
    ctx.shadowBlur = 12;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(x * r, -y * r, 10, 0, Math.PI * 2);
    ctx.strokeStyle = "#ffe0a6";
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}
function follow(instant = false, overview = false) {
  cancelAnimationFrame(flight);
  const tracking = KNIL_APP.state.page !== "kaart";
  const chapter = Number(
    document.querySelector("#chapterGlobe")?.dataset.chapter,
  );
  const context = Number(
    document.querySelector("#contextGlobe")?.dataset.period,
  );
  const id =
    KNIL_APP.state.page === "tijdlijn"
      ? KNIL_APP.state.event
      : [null, "E004", "E017", "E032", "E037"][chapter] ||
        ["C001", "E022", "E034"][context];
  const event = KNIL_APP.events.find((e) => e.id === id);
  const coords = event && KNIL_APP.coords(event);
  const [lat, lon] = (!overview && coords) || home;
  target = null;
  if (coords) {
    focusLink.href = "#kaart/" + event.id;
    focusLink.textContent = KNIL_APP.locations
      .get(event.map_location_id || event.location_id)
      .label.split(" (")[0];
    target = { link: focusLink, position: point(coords[1], coords[0]) };
  }
  const startTime = performance.now(),
    fromYaw = yaw,
    fromPitch = pitch,
    fromZoom = zoom;
  const delta = MathUtils.euclideanModulo(lon - yaw + 180, 360) - 180;
  const goal =
    !overview && coords
      ? atlas.querySelector("select").value === "Archief"
        ? 3
        : Math.min(zoom > 12 ? zoom : 12, 256)
      : 1;
  const duration =
    instant ||
    !tracking ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
      ? 0
      : 680;
  function step(now) {
    const t = duration
      ? MathUtils.clamp((now - startTime) / duration, 0, 1)
      : 1;
    const k = t * t * (3 - 2 * t);
    yaw = fromYaw + delta * k;
    pitch = MathUtils.lerp(fromPitch, lat, k);
    zoom = Math.exp(
      MathUtils.lerp(Math.log(fromZoom), Math.log(goal), k) *
        (1 - Math.min(1, Math.abs(delta) / 60) * Math.sin(Math.PI * k)),
    );
    requestDraw();
    if (t < 1) flight = requestAnimationFrame(step);
  }
  step(startTime);
}
function reset() {
  follow(true, true);
}
window.addEventListener("journeychange", () => follow());
follow(true);
document.querySelector("#resetGlobe").onclick = reset;
function magnify(factor) {
  cancelAnimationFrame(flight);
  zoom = MathUtils.clamp(zoom * factor, 1, 65536);
  if (zoom === 1 && factor < 1) {
    reset();
    return;
  }
  requestDraw();
}
document.getElementById("closer").onclick = () => magnify(2);
document.getElementById("farther").onclick = () => magnify(0.5);
canvas.addEventListener(
  "wheel",
  (e) => {
    e.preventDefault();
    magnify(Math.exp(-MathUtils.clamp(e.deltaY, -150, 150) * 0.004));
  },
  { passive: false },
);
canvas.ondblclick = () => magnify(2);
canvas.onkeydown = (e) => {
  if (e.key === "+" || e.key === "=") return magnify(2);
  if (e.key === "-") return magnify(0.5);
  if (e.key === "Home") return reset();
  if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key))
    return;
  e.preventDefault();
  cancelAnimationFrame(flight);
  yaw += (e.key === "ArrowRight" ? 10 : e.key === "ArrowLeft" ? -10 : 0) / zoom;
  pitch = MathUtils.clamp(
    pitch + (e.key === "ArrowUp" ? 10 : e.key === "ArrowDown" ? -10 : 0) / zoom,
    -85,
    85,
  );
  requestDraw();
};
const pointers = new Map();
const span = () => {
  const [a, b] = pointers.values();
  return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
};
canvas.onpointerdown = (e) => {
  cancelAnimationFrame(flight);
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
};
canvas.onpointermove = (e) => {
  const last = pointers.get(e.pointerId);
  if (!last) return;
  const before = pointers.size === 2 ? span() : 0;
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (before) {
    magnify(span() / before);
    return;
  }
  const radius =
    zoom *
    Math.min(
      canvas.clientWidth * 0.42,
      canvas.clientHeight * (KNIL_APP.state.page === "kaart" ? 0.76 : 0.46),
    );
  const degrees = 180 / (Math.PI * radius);
  yaw -=
    ((e.clientX - last.x) * degrees) / Math.max(0.09, Math.cos(rad(pitch)));
  pitch = MathUtils.clamp(pitch + (e.clientY - last.y) * degrees, -85, 85);
  requestDraw();
};
canvas.onlostpointercapture =
  canvas.onpointerup =
  canvas.onpointercancel =
    (e) => pointers.delete(e.pointerId);
fetch("./assets/land.json")
  .then((res) => res.json())
  .then((data) => {
    for (let i = 0; i < data.length; i += 2)
      land.push(point(data[i] / 10, data[i + 1] / 10));
    atlas.hidden = false;
    new ResizeObserver(requestDraw).observe(canvas);
  })
  .catch(() => {
    atlas.hidden = true;
  });
