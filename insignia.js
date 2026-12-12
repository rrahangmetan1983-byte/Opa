import {
  BufferGeometry,
  Float32BufferAttribute,
  Mesh,
  MeshStandardMaterial,
  OrthographicCamera,
  Scene,
  DirectionalLight,
  HemisphereLight,
  WebGLRenderer,
} from "./vendor/three.module.min.js";

const palette = [
  [0.44, 0.22, 0.077],
  [0.88, 0.58, 0.28],
  [0.107, 0.046, 0.017],
  [0.015, 0.007, 0.003],
  [0.53, 0.024, 0.014],
  [0.72, 0.66, 0.51],
  [0.012, 0.037, 0.14],
  [0.34, 0.28, 0.22],
  [0.06, 0.046, 0.034],
  [0.69, 0.61, 0.49],
];
const models = new Map();
async function load(model) {
  const response = await fetch("assets/insignia/" + model + ".bin?v=3");
  if (!response.ok) throw Error("Model ontbreekt");
  const bytes = new DataView(await response.arrayBuffer());
  const points = [],
    normals = [],
    colors = [];
  // Blender export: xyz int16, surface normal int8, palette index uint8.
  for (let i = 0; i < bytes.byteLength; i += 10) {
    for (let k = 0; k < 3; k++) {
      points.push(bytes.getInt16(i + 2 * k, true) / 10000);
      normals.push(bytes.getInt8(i + 6 + k) / 127);
    }
    colors.push(...palette[bytes.getUint8(i + 9)]);
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(points, 3));
  geo.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  geo.setAttribute("color", new Float32BufferAttribute(colors, 3));
  return geo;
}
const scene = new Scene(),
  camera = new OrthographicCamera(-2.2, 2.2, 2.2, -2.2, 0.1, 20);
camera.position.z = 8;
const key = new DirectionalLight(0xfff6df, 3.8);
key.position.set(-2, 4, 5);
const rim = new DirectionalLight(0xffdda0, 3);
rim.position.set(3, -1, 2);
scene.add(key, rim, new HemisphereLight(0xffffff, 0x806848, 1.9));
const material = new MeshStandardMaterial({
  vertexColors: true,
  metalness: 0.47,
  roughness: 0.37,
});
const surface = document.createElement("canvas");
const context = surface.getContext("webgl2", { alpha: true, antialias: true });
const renderer =
  context &&
  new WebGLRenderer({ canvas: surface, context, alpha: true, antialias: true });
renderer?.setSize(480, 480);
class ArchiveBadge extends HTMLElement {
  async connectedCallback() {
    if (!renderer || this.mesh) return;
    const name = this.getAttribute("model");
    if (!models.has(name)) models.set(name, load(name));
    try {
      this.mesh = new Mesh(await models.get(name), material);
    } catch {
      return;
    }
    if (!this.isConnected) return;
    const c = document.createElement("canvas");
    c.width = c.height = 480;
    this.append(c);
    const ctx = c.getContext("2d");
    const draw = (angle = 0, tilt = 0) => {
      if (context.isContextLost()) {
        delete this.dataset.ready;
        return;
      }
      this.mesh.rotation.set(tilt, angle, 0);
      scene.add(this.mesh);
      renderer.render(scene, camera);
      scene.remove(this.mesh);
      ctx.clearRect(0, 0, 480, 480);
      ctx.drawImage(surface, 0, 0);
      this.dataset.ready = "true";
    };
    draw();
    if (
      matchMedia("(prefers-reduced-motion: reduce)").matches &&
      !this.hasAttribute("tabindex")
    )
      return;
    this.onpointermove = (e) => {
      const box = this.getBoundingClientRect();
      draw(
        ((e.clientX - box.left) / box.width - 0.5) * 1.5,
        ((e.clientY - box.top) / box.height - 0.5) * 0.8,
      );
    };
    this.onpointerleave = () => draw();
    this.onkeydown = (e) => {
      if (!["ArrowLeft", "ArrowRight", "Home"].includes(e.key)) return;
      e.preventDefault();
      draw(
        e.key === "Home"
          ? 0
          : Math.min(
              1.2,
              Math.max(
                -1.2,
                this.mesh.rotation.y + (e.key === "ArrowRight" ? 0.2 : -0.2),
              ),
            ),
      );
    };
  }
}
customElements.define("archive-badge", ArchiveBadge);

const detail = document.querySelector("#badgeDialog");
document.addEventListener("click", (e) => {
  const button = e.target.closest("[data-enlarge]");
  if (!button) return;
  const item = button.closest(".award-info").querySelector("archive-badge");
  const model = document.createElement("archive-badge");
  model.setAttribute("model", item.getAttribute("model"));
  model.setAttribute("role", "img");
  model.setAttribute("aria-label", item.getAttribute("aria-label"));
  model.tabIndex = 0;
  model.append(item.querySelector("img").cloneNode(true));
  detail.querySelector("h2").textContent =
    button.dataset.enlarge === "speld"
      ? "Demobilisatie-insigne KNIL"
      : "Ereteken voor Orde en Vrede";
  detail.querySelector(".badge-stage").replaceChildren(model);
  detail.showModal();
});
detail.onclick = (e) => {
  if (e.target === detail) detail.close();
};
