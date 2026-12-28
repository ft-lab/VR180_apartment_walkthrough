// The map held in the left hand: one sheet of old paper with a map printed on it - the whole estate ("site", 野外)
// or the 1F / 2F plan of building 15 - a red dot on every viewpoint shown on that map (point at one with the right
// controller and pull the trigger to go there) and a blue mark where the viewer is now. Three tabs in the bottom right
// corner of the sheet (野外 / 1F / 2F) switch the map; X on the left controller (M on the desktop) steps through them.
// Arriving at an indoor viewpoint turns the sheet to its floor; an outdoor viewpoint keeps the map shown if it is on
// it (the viewpoints around building 15 are on both the site map and the 1F plan), else turns to the site map.
// The back of the sheet is blank: coarse straw paper (わら半紙), a little soiled, drawn for each sheet size.
// Each map is baked once into a canvas at the start (the paper with the SVG multiplied onto it: drawing an SVG - its
// text is glyph outlines, no fonts needed - is the slow part); a redraw then only copies that bitmap and draws the dots,
// the tabs and the text. The SVGs are drawn in world centimetres (svg x = X, svg y = Z, no rotation: the estate's map
// as in the modelling repository), so a viewpoint lands at ((X - viewBox left) * scale, (Z - viewBox top) * scale).
// Each map has its own sheet size (the width is fixed, the height follows its viewBox); 1F and 2F share one viewBox.
import * as THREE from "three";
import { FONT } from "./fonts.js";

const CANVAS_W = 2048;
const SHEET_W = 0.34; // m (about A4's long side)
// the dots' radius and the pick radius (px on the canvas): smaller on the site map, where the viewpoints around building
// 15 are only 30 px apart (they are also on the 1F plan); on the plans the indoor viewpoints in the 土間 are 28 px apart
const DOT = { site: [17, 30], plan: [20, 30] };

function rand(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function agedPaper(w, h, seed) {
  // yellowed paper: a warm base, fibres and grain, a few stains and foxing spots, darkened edges, two old folds
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext("2d");
  const r = rand(seed);
  ctx.fillStyle = "#e7d9b8";
  ctx.fillRect(0, 0, w, h);
  // large soft blotches of uneven yellowing
  for (let i = 0; i < 18; i++) {
    const x = r() * w;
    const y = r() * h;
    const rad = (0.08 + r() * 0.25) * w;
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    const a = 0.05 + r() * 0.08;
    g.addColorStop(0, `rgba(170, 130, 70, ${a})`);
    g.addColorStop(1, "rgba(170, 130, 70, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  // grain
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (r() - 0.5) * 14;
    d[i] += n;
    d[i + 1] += n;
    d[i + 2] += n * 0.8;
  }
  ctx.putImageData(img, 0, 0);
  // fibres
  ctx.lineWidth = 1;
  for (let i = 0; i < 900; i++) {
    const x = r() * w;
    const y = r() * h;
    const a = r() * Math.PI;
    const l = 4 + r() * 14;
    ctx.strokeStyle = `rgba(120, 95, 60, ${0.05 + r() * 0.08})`;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    ctx.stroke();
  }
  // water stains with darker rims, foxing spots
  for (let i = 0; i < 5; i++) {
    const x = r() * w;
    const y = r() * h;
    const rad = (0.03 + r() * 0.07) * w;
    // (faint: dark rims read as drawn circles, user)
    ctx.fillStyle = `rgba(150, 110, 60, ${0.015 + r() * 0.02})`;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(120, 80, 40, ${0.025 + r() * 0.025})`;
    ctx.lineWidth = 1.5 + r() * 2;
    ctx.stroke();
  }
  for (let i = 0; i < 70; i++) {
    ctx.fillStyle = `rgba(130, 85, 40, ${0.1 + r() * 0.25})`;
    ctx.beginPath();
    ctx.arc(r() * w, r() * h, 1 + r() * 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // folds: a light ridge beside a dark crease
  for (const [x0, y0, x1, y1] of [[w / 2, 0, w / 2, h], [0, h / 2, w, h / 2]]) {
    ctx.strokeStyle = "rgba(90, 65, 35, 0.22)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255, 250, 235, 0.35)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x0 + (x0 === x1 ? 4 : 0), y0 + (y0 === y1 ? 4 : 0));
    ctx.lineTo(x1 + (x0 === x1 ? 4 : 0), y1 + (y0 === y1 ? 4 : 0));
    ctx.stroke();
  }
  // darkened, burnt-looking edges
  const e = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.72);
  e.addColorStop(0, "rgba(110, 70, 30, 0)");
  e.addColorStop(1, "rgba(110, 70, 30, 0.45)");
  ctx.fillStyle = e;
  ctx.fillRect(0, 0, w, h);
  return cv;
}

// a small canvas of random greys, scaled up smoothly: the uneven thickness of cheap paper
function clouds(ctx, w, h, cell, alpha, r) {
  const c = document.createElement("canvas");
  c.width = Math.ceil(w / cell) + 1;
  c.height = Math.ceil(h / cell) + 1;
  const cc = c.getContext("2d");
  const img = cc.createImageData(c.width, c.height);
  for (let i = 0; i < img.data.length; i += 4) {
    const dark = r() < 0.5;
    img.data[i] = dark ? 96 : 255;
    img.data[i + 1] = dark ? 82 : 250;
    img.data[i + 2] = dark ? 56 : 232;
    img.data[i + 3] = r() * 255 * alpha;
  }
  cc.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(c, 0, 0, c.width * cell, c.height * cell);
}

function strawPaper(w, h, seed) {
  // わら半紙: greyish brown, rough and uneven, with short bits of straw in it; plain, lightly soiled by handling
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext("2d");
  const r = rand(seed);
  const u = w / 1536; // sizes below are for a sheet 1536 px wide (45 px = 1 cm)
  const area = (w * h) / (1536 * 1536);
  ctx.fillStyle = "#c9bb99";
  ctx.fillRect(0, 0, w, h);
  clouds(ctx, w, h, 190 * u, 0.16, r);
  clouds(ctx, w, h, 46 * u, 0.13, r);
  clouds(ctx, w, h, 13 * u, 0.12, r);
  clouds(ctx, w, h, 5 * u, 0.2, r);
  // coarse grain
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (r() - 0.5) * 30;
    d[i] += n;
    d[i + 1] += n;
    d[i + 2] += n * 0.9;
  }
  ctx.putImageData(img, 0, 0);
  // pulp fibres (fine, bent) and bits of straw (short, thicker, some pale and some dark)
  ctx.lineCap = "round";
  const fibre = (n, l0, l1, w0, w1, colour) => {
    for (let i = 0; i < n * area; i++) {
      const x = r() * w;
      const y = r() * h;
      const a = r() * Math.PI * 2;
      const l = (l0 + r() * (l1 - l0)) * u;
      const b = a + (r() - 0.5) * 1.3;
      ctx.strokeStyle = colour();
      ctx.lineWidth = (w0 + r() * (w1 - w0)) * u;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + Math.cos(a) * l * 0.5, y + Math.sin(a) * l * 0.5, x + Math.cos(b) * l, y + Math.sin(b) * l);
      ctx.stroke();
    }
  };
  fibre(9000, 8, 34, 0.7, 1.3, () => `rgba(96, 78, 48, ${0.06 + r() * 0.13})`);
  fibre(6000, 8, 30, 0.7, 1.4, () => `rgba(250, 240, 212, ${0.08 + r() * 0.16})`);
  fibre(620, 5, 20, 1.4, 3.0, () => `rgba(122, 92, 44, ${0.22 + r() * 0.3})`);
  fibre(300, 5, 17, 1.4, 3.0, () => `rgba(232, 212, 158, ${0.35 + r() * 0.35})`);
  fibre(130, 2, 7, 1.4, 2.8, () => `rgba(62, 48, 30, ${0.35 + r() * 0.3})`);
  // light handling dirt: soft grey-brown smudges, mostly near the edges where the sheet is held
  for (let i = 0; i < 34; i++) {
    const edge = r() < 0.75;
    const x = (edge ? (r() < 0.5 ? r() * 0.14 : 1 - r() * 0.14) : r()) * w;
    const y = r() * h;
    const rad = (0.02 + r() * 0.06) * w;
    const a = 0.07 + r() * 0.1;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(r() * Math.PI);
    ctx.scale(1, 0.4 + r() * 0.5);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rad);
    g.addColorStop(0, `rgba(70, 58, 42, ${a})`);
    g.addColorStop(0.5, `rgba(70, 58, 42, ${a * 0.55})`);
    g.addColorStop(1, "rgba(70, 58, 42, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(-rad, -rad, rad * 2, rad * 2);
    ctx.restore();
  }
  // the folds of the front, seen from behind (the ridge and the crease change places)
  for (const [x, y, fw, fh] of [[w / 2, 0, 2.5 * u, h], [0, h / 2, w, 2.5 * u]]) {
    ctx.fillStyle = "rgba(255, 248, 226, 0.34)";
    ctx.fillRect(x, y, fw, fh);
    ctx.fillStyle = "rgba(80, 62, 38, 0.2)";
    ctx.fillRect(x + (fw < fh ? fw : 0), y + (fw < fh ? 0 : fh), fw, fh);
  }
  // edges browned by light and air: a narrow band along each side
  for (const [x0, y0, x1, y1] of [[0, 0, 1, 0], [w, 0, -1, 0], [0, 0, 0, 1], [0, h, 0, -1]]) {
    const b = 70 * u;
    const g = ctx.createLinearGradient(x0, y0, x0 + x1 * b, y0 + y1 * b);
    g.addColorStop(0, "rgba(112, 78, 38, 0.3)");
    g.addColorStop(0.35, "rgba(112, 78, 38, 0.1)");
    g.addColorStop(1, "rgba(112, 78, 38, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  return cv;
}

async function loadPlan(url) {
  const text = await (await fetch(url)).text();
  const doc = new DOMParser().parseFromString(text, "image/svg+xml");
  const svg = doc.documentElement;
  const vb = svg.getAttribute("viewBox").split(/\s+/).map(Number);
  const plan = { vbX: vb[0], vbY: vb[1], vbW: vb[2], vbH: vb[3] };
  if (svg.getAttribute("data-units") !== "cm" || svg.getAttribute("data-axes") !== "x=X,y=Z") {
    console.warn(url, "is not drawn in world centimetres (data-units / data-axes): the dots may be misplaced");
  }
  const blob = new Blob([text], { type: "image/svg+xml" });
  const img = new Image();
  img.src = URL.createObjectURL(blob);
  await img.decode();
  plan.image = img;
  return plan;
}

const ORDER = ["site", "1F", "2F"];
const TAB_NAME = { site: "野外", "1F": "1F", "2F": "2F" };
const TAB_W = 150;
const TAB_H = 72;
const TAB_GAP = 18;
const MARGIN = 60;

export class MapBoard {
  constructor(data) {
    this.data = data;
    this.floor = "site";
    this.plans = {}; // floor -> {vbX, vbY, vbW, vbH, image, w, h, scale, sheet, canvas, texture, backTexture}
    this.currentId = null;
    this.group = new THREE.Group();
    this.mesh = null; // the front (the map)
    this.back = null; // the blank back (straw paper)
    this.dots = []; // [{id, x, y}] on the canvas of the map shown
    this.tabs = []; // [{floor, x, y, w, h}]
    this.hover = null; // {id} or {tab}
  }

  async init() {
    const floors = ORDER.filter((f) => this.data.plans[f]);
    this.order = floors;
    let seed = 1931;
    for (const f of floors) {
      const p = await loadPlan(this.data.plans[f]);
      p.w = CANVAS_W;
      p.h = Math.round((CANVAS_W * p.vbH) / p.vbW);
      p.scale = CANVAS_W / p.vbW; // canvas px per cm
      // the map printed on the paper: multiplied, a little faded and warm
      const sheet = agedPaper(p.w, p.h, seed++);
      const c = sheet.getContext("2d");
      c.globalCompositeOperation = "multiply";
      c.globalAlpha = 0.86;
      c.drawImage(p.image, 0, 0, p.w, p.h);
      p.sheet = sheet;
      p.canvas = document.createElement("canvas");
      p.canvas.width = p.w;
      p.canvas.height = p.h;
      p.texture = new THREE.CanvasTexture(p.canvas);
      p.texture.colorSpace = THREE.SRGBColorSpace;
      p.texture.anisotropy = 8;
      // the back, in the sheet's own proportions (1F and 2F are the same size and share one)
      const same = Object.values(this.plans).find((q) => q.h === p.h);
      if (same) {
        p.backTexture = same.backTexture;
      } else {
        const bw = 1536;
        p.backTexture = new THREE.CanvasTexture(strawPaper(bw, Math.round((bw * p.h) / p.w), 2207 + seed));
        p.backTexture.colorSpace = THREE.SRGBColorSpace;
        p.backTexture.anisotropy = 8;
      }
      this.plans[f] = p;
    }
    // one unit plane scaled to the sheet shown. The front (the map) and the back (blank straw paper): each one-sided,
    // so a ray only picks the face it meets (transparent, though opaque: drawn in the transparent pass after the
    // hotspots - renderOrder 20 > 10 - which are transparent and skip the depth test, so the sheet held in the hand
    // covers the hotspots behind it)
    const geom = new THREE.PlaneGeometry(1, 1);
    const mat = new THREE.MeshBasicMaterial({ side: THREE.FrontSide, toneMapped: false, transparent: true });
    this.mesh = new THREE.Mesh(geom, mat);
    this.mesh.userData.mapboard = this;
    this.mesh.renderOrder = 20;
    this.group.add(this.mesh);
    this.back = new THREE.Mesh(geom, new THREE.MeshBasicMaterial({ side: THREE.FrontSide, toneMapped: false, transparent: true }));
    this.back.rotation.y = Math.PI;
    this.back.renderOrder = 20;
    this.group.add(this.back);
    this.setFloor(this.order[0]);
  }

  // world metres -> canvas px of a map (svg x = X, svg y = Z, in cm)
  toCanvas(floor, pos) {
    const p = this.plans[floor];
    return [(pos[0] * 100 - p.vbX) * p.scale, (pos[2] * 100 - p.vbY) * p.scale];
  }

  // the maps a viewpoint is shown on: its floor, and any listed in "maps" (outdoor viewpoints inside the 1F plan)
  mapsOf(sc) {
    return sc.maps || [sc.floor];
  }

  setCurrent(id) {
    this.currentId = id;
    const sc = this.data.scenes[id];
    if (sc) {
      // indoors: that floor's plan; outdoors: keep the map shown if the viewpoint is on it, else the site map
      if (sc.floor !== "site" || !this.mapsOf(sc).includes(this.floor)) this.floor = sc.floor;
    }
    this.setFloor(this.floor);
  }

  setFloor(floor) {
    if (!this.plans[floor]) return;
    this.floor = floor;
    const p = this.plans[floor];
    this.mesh.material.map = p.texture;
    this.mesh.material.needsUpdate = true;
    this.mesh.scale.set(SHEET_W, (SHEET_W * p.h) / p.w, 1);
    this.back.material.map = p.backTexture;
    this.back.material.needsUpdate = true;
    this.back.scale.copy(this.mesh.scale);
    this.draw();
  }

  setHover(h) {
    const key = (q) => (q ? `${q.id || ""}|${q.tab || ""}` : "");
    if (key(h) === key(this.hover)) return;
    this.hover = h;
    this.draw();
  }

  toggleFloor() {
    const i = this.order.indexOf(this.floor);
    this.setFloor(this.order[(i + 1) % this.order.length]);
  }

  draw() {
    const p = this.plans[this.floor];
    const DOT_R = (DOT[this.floor] || DOT.plan)[0];
    const ctx = p.canvas.getContext("2d");
    const W = p.w;
    const H = p.h;
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.drawImage(p.sheet, 0, 0); // (the paper with the map, baked in init)
    // the viewpoints on this map: red dots; the current one: a blue ring with its heading
    this.dots = [];
    for (const [id, sc] of Object.entries(this.data.scenes)) {
      if (!this.mapsOf(sc).includes(this.floor)) continue;
      const [x, y] = this.toCanvas(this.floor, sc.position);
      if (x < 0 || y < 0 || x > W || y > H) continue;
      this.dots.push({ id, x, y });
    }
    const cur = this.dots.find((d) => d.id === this.currentId);
    for (const d of this.dots) {
      if (d === cur) continue;
      ctx.beginPath();
      ctx.arc(d.x, d.y, DOT_R, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(200, 25, 25, 0.88)";
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = "#6a0a0a";
      ctx.stroke();
    }
    if (cur) {
      // heading: the yaw's forward (-Z turned by yaw about +Y) on the map (x = X, y = Z)
      const sc = this.data.scenes[cur.id];
      const a = THREE.MathUtils.degToRad(sc.yaw);
      const dx = -Math.sin(a);
      const dy = -Math.cos(a);
      ctx.beginPath();
      ctx.moveTo(cur.x + dx * DOT_R * 2.6, cur.y + dy * DOT_R * 2.6);
      ctx.lineTo(cur.x - dy * DOT_R * 0.9, cur.y + dx * DOT_R * 0.9);
      ctx.lineTo(cur.x + dy * DOT_R * 0.9, cur.y - dx * DOT_R * 0.9);
      ctx.closePath();
      ctx.fillStyle = "rgba(30, 90, 210, 0.75)";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cur.x, cur.y, DOT_R, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(30, 90, 210, 0.95)";
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = "#0b2f80";
      ctx.stroke();
    }
    // the dot under the ray: a ring and the viewpoint's name
    const hv = this.hover && this.hover.id ? this.dots.find((d) => d.id === this.hover.id) : null;
    if (hv) {
      ctx.beginPath();
      ctx.arc(hv.x, hv.y, DOT_R * 1.8, 0, Math.PI * 2);
      ctx.lineWidth = 7;
      ctx.strokeStyle = "rgba(200, 25, 25, 0.95)";
      ctx.stroke();
      ctx.font = `bold 44px ${FONT}`;
      ctx.textAlign = "center";
      const label = this.data.scenes[hv.id].title;
      const tw = ctx.measureText(label).width;
      const lx = Math.min(Math.max(hv.x, tw / 2 + 20), W - tw / 2 - 20);
      const ly = hv.y - DOT_R * 2.6 > 60 ? hv.y - DOT_R * 2.6 : hv.y + DOT_R * 2.6 + 44;
      ctx.fillStyle = "rgba(255, 250, 235, 0.92)";
      ctx.fillRect(lx - tw / 2 - 14, ly - 44, tw + 28, 60);
      ctx.fillStyle = "#3a1d08";
      ctx.fillText(label, lx, ly);
    }
    // the bottom right corner (left blank on every map): the tabs, a hint and where the viewer is
    this.tabs = [];
    const n = this.order.length;
    const x0 = W - MARGIN - n * TAB_W - (n - 1) * TAB_GAP;
    const y0 = H - 190;
    this.order.forEach((f, i) => {
      const x = x0 + i * (TAB_W + TAB_GAP);
      const on = f === this.floor;
      const hov = this.hover && this.hover.tab === f;
      this.tabs.push({ floor: f, x, y: y0, w: TAB_W, h: TAB_H });
      ctx.beginPath();
      ctx.roundRect(x, y0, TAB_W, TAB_H, 12);
      ctx.fillStyle = on ? "rgba(60, 35, 15, 0.9)" : hov ? "rgba(240, 138, 0, 0.35)" : "rgba(255, 250, 235, 0.55)";
      ctx.fill();
      ctx.lineWidth = hov ? 7 : 4;
      ctx.strokeStyle = hov ? "#e07800" : "rgba(60, 35, 15, 0.9)";
      ctx.stroke();
      ctx.font = `bold 44px ${FONT}`;
      ctx.textAlign = "center";
      ctx.fillStyle = on ? "#fff8e8" : "rgba(60, 35, 15, 0.95)";
      ctx.fillText(TAB_NAME[f], x + TAB_W / 2, y0 + 53);
    });
    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(60, 35, 15, 0.9)";
    ctx.font = `30px ${FONT}`;
    ctx.fillText("X：図の切り替え", x0 - 24, y0 + 48);
    ctx.font = `bold 44px ${FONT}`;
    const sc = this.data.scenes[this.currentId];
    if (sc) ctx.fillText(`現在地：${sc.title}`, W - MARGIN, H - 42);
    p.texture.needsUpdate = true;
  }

  // what is under a point of the sheet (uv from a raycast): {tab}, {id} or null
  pick(uv) {
    const p = this.plans[this.floor];
    const PICK_R = (DOT[this.floor] || DOT.plan)[1];
    const x = uv.x * p.w;
    const y = (1 - uv.y) * p.h;
    const t = this.tabs.find((q) => x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h);
    if (t) return { tab: t.floor };
    let best = null;
    let bd = PICK_R;
    for (const d of this.dots) {
      const dd = Math.hypot(d.x - x, d.y - y);
      if (dd < bd) {
        bd = dd;
        best = d.id;
      }
    }
    return best ? { id: best } : null;
  }
}
