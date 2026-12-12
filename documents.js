import { Scene, PerspectiveCamera } from "./vendor/three.core.min.js";
import { CSS3DObject, CSS3DRenderer } from "./vendor/CSS3DRenderer.js";

class SourceDeck extends HTMLElement {
  connectedCallback() {
    this.innerHTML =
      '<button aria-label="Vorige bron">←</button><div class="deck-stage"></div><button aria-label="Volgende bron">→</button>';
    this.stage = this.querySelector(".deck-stage");
    this.renderer = new CSS3DRenderer();
    this.stage.append(this.renderer.domElement);
    this.camera = new PerspectiveCamera(38, 1, 1, 2000);
    this.camera.position.z = 500;
    this.scene = new Scene();
    [this.prev, this.next] = this.querySelectorAll("button");
    this.prev.onclick = () => this.pick(-1);
    this.next.onclick = () => this.pick(1);
    this.onkeydown = (e) => {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        this.pick(e.key === "ArrowLeft" ? -1 : 1);
      }
    };
    let start;
    this.stage.ontouchstart = (e) => (start = e.touches[0].clientX);
    this.stage.ontouchend = (e) => {
      const dx = start - e.changedTouches[0].clientX;
      if (Math.abs(dx) > 40) {
        e.preventDefault();
        this.pick(Math.sign(dx));
      }
    };
    this.observer = new ResizeObserver(() => this.draw());
    this.observer.observe(this.stage);
    if (Object.hasOwn(this, "collection")) {
      const initial = this.collection;
      delete this.collection;
      this.collection = initial;
    }
  }
  disconnectedCallback() {
    this.observer.disconnect();
    cancelAnimationFrame(this.frame);
  }
  pick(offset) {
    if (offset === 0) {
      document
        .querySelector("#sourceReader")
        .scrollIntoView({ block: "start" });
      return;
    }
    const source = this.list[this.at + offset];
    if (source)
      this.dispatchEvent(
        new CustomEvent("deckchange", { bubbles: true, detail: source.id }),
      );
  }
  set collection({ list, id }) {
    cancelAnimationFrame(this.frame);
    const index = list.findIndex((s) => s.id === id);
    const direction =
      this.list?.length === list.length ? Math.sign(index - this.at) : 0;
    this.list = list;
    this.at = index;
    this.hidden = index < 0;
    this.scene.clear();
    if (this.hidden) return;
    this.prev.disabled = index === 0;
    this.next.disabled = index === list.length - 1;
    for (let i = -2; i <= 2; i++) {
      const s = list[index + i];
      if (!s) continue;
      const button = document.createElement("button");
      button.className = "folio";
      button.setAttribute("aria-label", (i ? "Selecteer " : "Lees ") + s.title);
      button.setAttribute("aria-pressed", String(!i));
      button.onclick = () => this.pick(i);
      const src =
        KNIL_RESEARCH.source_details[s.id]?.crop ||
        KNIL_RESEARCH.source_images[s.id];
      if (src) {
        const img = new Image();
        img.src = src;
        img.alt = "";
        img.draggable = false;
        button.append(img);
      } else {
        const label = document.createElement("span");
        label.textContent = "Bronverwijzing";
        button.append(label);
      }
      const title = document.createElement("strong");
      title.textContent = s.id + " · " + s.title;
      button.append(title);
      const page = new CSS3DObject(button);
      page.userData.offset = i;
      this.scene.add(page);
    }
    const start = performance.now();
    const animate =
      direction && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    const turn = (now) => {
      const t = animate ? Math.min(1, Math.max(0, (now - start) / 300)) : 1;
      this.shift = direction * (1 - t) ** 3;
      this.draw();
      if (t < 1) this.frame = requestAnimationFrame(turn);
    };
    turn(start);
  }
  draw() {
    const w = this.stage.clientWidth,
      h = this.stage.clientHeight;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    const spacing = Math.min(345, Math.max(200, (w / h) * 84));
    for (const page of this.scene.children) {
      const offset = page.userData.offset + (this.shift || 0);
      page.position.set(offset * spacing, 0, -Math.abs(offset) * 128);
      page.rotation.y =
        -Math.sign(offset) * Math.min(0.78, Math.abs(offset) * 0.78);
      page.element.style.opacity = Math.max(0.15, 1 - Math.abs(offset) * 0.24);
      page.element.style.zIndex = String(5 - Math.abs(page.userData.offset));
    }
    this.renderer.render(this.scene, this.camera);
  }
}
customElements.define("source-deck", SourceDeck);
