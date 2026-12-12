import {
  PerspectiveCamera,
  Vector3,
  CatmullRomCurve3,
  MathUtils,
} from "./vendor/three.core.min.js";

// The axis advances by event, so undated records never acquire a fabricated date.
class TimeTrack extends HTMLElement {
  connectedCallback() {
    this.innerHTML = `
      <div class="rail"><canvas aria-hidden="true"></canvas><div class="milestones"></div></div>
      <div class="scrub">
        <button aria-label="Vorige op de tijdlijn">←</button>
        <input aria-label="Schuif door de gebeurtenissen" type="range" min="0" step="1">
        <button aria-label="Volgende op de tijdlijn">→</button>
        <output></output>
      </div>`;
    this.rail = this.querySelector(".rail");
    this.canvas = this.querySelector("canvas");
    this.labels = this.querySelector(".milestones");
    this.range = this.querySelector("input");
    const [prev, next] = this.querySelectorAll(".scrub button");
    this.prev = prev;
    this.next = next;
    prev.onclick = () => this.choose(this.index - 1);
    next.onclick = () => this.choose(this.index + 1);
    this.range.oninput = () => this.choose(this.range.valueAsNumber);
    let drag;
    this.canvas.onclick = (e) => {
      const bounds = this.canvas.getBoundingClientRect();
      const hit = this.nodes.find(
        (n) =>
          Math.hypot(
            n.x - e.clientX + bounds.left,
            n.y - e.clientY + bounds.top,
          ) < 22,
      );
      if (hit) this.choose(hit.i);
    };
    this.rail.onpointerdown = (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      drag = { x: e.clientX, at: this.index };
    };
    this.rail.onpointermove = (e) => {
      if (!drag || !e.isPrimary) return;
      const dx = drag.x - e.clientX;
      if (Math.abs(dx) > 7) this.rail.setPointerCapture(e.pointerId);
      if (this.rail.hasPointerCapture(e.pointerId))
        this.choose(
          MathUtils.clamp(
            drag.at + Math.round(dx / Math.min(96, this.rail.clientWidth / 5)),
            0,
            this.items.length - 1,
          ),
        );
    };
    this.rail.onpointerup = this.rail.onpointercancel = () => (drag = null);
    this.observer = new ResizeObserver(() => this.draw());
    this.observer.observe(this.rail);
    // Upgrade the selection assigned by app.js before the module was loaded.
    if (Object.hasOwn(this, "selection")) {
      const initial = this.selection;
      delete this.selection;
      this.selection = initial;
    }
  }
  disconnectedCallback() {
    this.observer.disconnect();
    cancelAnimationFrame(this.frame);
  }
  choose(i) {
    if (!this.items[i] || i === this.index) return;
    this.dispatchEvent(
      new CustomEvent("momentselect", {
        bubbles: true,
        detail: this.items[i].id,
      }),
    );
  }
  set selection({ visible, id }) {
    const same =
      this.items?.map((e) => e.id).join() === visible.map((e) => e.id).join();
    this.items = visible;
    this.index = visible.findIndex((e) => e.id === id);
    this.hidden = !visible.length;
    cancelAnimationFrame(this.frame);
    if (this.hidden) return;
    if (!same) {
      this.labels.replaceChildren(
        ...visible.map((e, i) => {
          const b = document.createElement("button");
          const date = KNIL_APP.dateLabel(e);
          b.textContent = e.date ? date.split(" – ")[0] : "Ongedateerd";
          b.title = e.title;
          b.setAttribute("aria-label", date + " · " + e.title);
          b.onclick = () => this.choose(i);
          return b;
        }),
      );
    }
    const last = visible.length - 1;
    this.prev.disabled = this.index === 0;
    this.next.disabled = this.index === last;
    this.range.max = last;
    this.range.disabled = !last;
    this.range.value = this.index;
    this.range.setAttribute(
      "aria-valuetext",
      KNIL_APP.dateLabel(visible[this.index]) +
        " · " +
        visible[this.index].title,
    );
    this.querySelector("output").textContent =
      this.index + 1 + " / " + visible.length;
    const start = performance.now(),
      from = this.cursor ?? this.index;
    const animate =
      same &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches &&
      Math.abs(from - this.index) < 5;
    const move = (now) => {
      const t = animate ? MathUtils.clamp((now - start) / 280, 0, 1) : 1;
      this.cursor = MathUtils.lerp(from, this.index, 1 - (1 - t) ** 3);
      this.draw();
      if (t < 1) this.frame = requestAnimationFrame(move);
    };
    move(start);
  }
  draw() {
    const w = this.rail.clientWidth,
      h = this.rail.clientHeight;
    if (!w || !h || !this.items?.length) return;
    const ctx = this.canvas.getContext("2d"),
      dpr = Math.min(devicePixelRatio, 2);
    this.canvas.width = w * dpr;
    this.canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const camera = new PerspectiveCamera(35, w / h, 0.1, 100);
    camera.position.set(0, 5, 8);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    const screen = (v) => {
      const p = v.clone().project(camera);
      return [((p.x + 1) * w) / 2, ((1 - p.y) * h) / 2];
    };
    const stroke = (points, color, width) => {
      ctx.beginPath();
      for (const v of points) ctx.lineTo(...screen(v));
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.stroke();
    };
    const count = w < 560 ? 3 : w < 900 ? 5 : 7;
    const n = this.items.length;
    const center =
      n <= count
        ? (n - 1) / 2
        : MathUtils.clamp(
            this.cursor,
            (count - 1) / 2,
            n - 1 - (count - 1) / 2,
          );
    const spacing = (5.65 * w) / h / count;
    // Perspective grid slides under a curved path in world coordinates.
    for (let i = -45; i <= 45; i++) {
      const x = (i - (center % 1)) * 0.8;
      stroke(
        [new Vector3(x, -0.48, -5), new Vector3(x, -0.48, 3)],
        "#8acde51c",
        0.7,
      );
    }
    for (let z = -5; z <= 3; z += 0.75)
      stroke(
        [new Vector3(-60, -0.48, z), new Vector3(60, -0.48, z)],
        "#8acde51c",
        0.7,
      );
    const at = (i) =>
      new Vector3((i - center) * spacing, 0, 1.05 * Math.cos(i * 0.94 - 1.6));
    const path = new CatmullRomCurve3(
      Array.from({ length: n + 2 }, (_, i) => at(i - 1)),
    );
    const points = path.getPoints(12 * (n + 1));
    stroke(points, "#86bfd43b", 10);
    stroke(points, "#90bed2", 2);
    stroke(points.slice(0, 12 * (this.index + 1) + 1), "#ffd085", 3);
    this.nodes = [];
    for (let i = 0; i < n; i++) {
      const b = this.labels.children[i];
      const p = at(i),
        [x, y] = screen(p);
      const active = i === this.index;
      b.hidden = x < 0 || x > w || Math.abs(i - center) > count / 2;
      if (b.hidden) continue;
      this.nodes.push({ x, y, i });
      b.setAttribute("aria-pressed", String(active));
      const above = i % 2 === 0;
      const top = above ? 24 : h - 24;
      b.style.left =
        MathUtils.clamp(
          x,
          Math.min(w / count / 2, 80),
          w - Math.min(w / count / 2, 80),
        ) + "px";
      b.style.top = top + "px";
      b.style.width = Math.min(175, w / count + 16) + "px";
      ctx.strokeStyle = active ? "#ecc78a" : "#739ab2";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(parseFloat(b.style.left), top + (above ? 19 : -19));
      ctx.stroke();
      const r = (active ? 10 : 6) * (1 + p.z * 0.1);
      const lit = ctx.createRadialGradient(
        x - r * 0.35,
        y - r * 0.4,
        0.1,
        x,
        y,
        r,
      );
      lit.addColorStop(0, "#fff");
      lit.addColorStop(0.4, i <= this.index ? "#ffcf85" : "#96c3d6");
      lit.addColorStop(1, i <= this.index ? "#99591c" : "#34576e");
      ctx.fillStyle = lit;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      if (active) {
        ctx.strokeStyle = "#ffce7e";
        ctx.shadowColor = "#ffbf5b";
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(x, y, r + 5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.shadowBlur = 0;
      }
    }
  }
}
customElements.define("time-track", TimeTrack);
