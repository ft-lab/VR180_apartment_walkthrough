// The "pointing hand" hotspot: a white disc with a blue ring and an outlined hand pointing up (index finger raised),
// floating where the next viewpoint is, bobbing gently and always turned to the viewer.
//   - hovered (the ray on it): turns orange and grows a little, and shows the place's name below it
//   - selected (the trigger pulled on it): filled orange with a white hand, larger still, until the next place is shown
import * as THREE from "three";
import { FONT } from "./fonts.js";

const STYLES = {
  normal: { disc: "#ffffff", ring: "#2a74e0", hand: "#1f5fbf" },
  hover: { disc: "#fff4d6", ring: "#f08a00", hand: "#e07800" },
  selected: { disc: "#f08a00", ring: "#ffffff", hand: "#ffffff" },
};
const SCALE = { normal: 1.0, hover: 1.25, selected: 1.45 };
const ICONS = {};

function drawHand(ctx, s, st) {
  // a hand pointing up, in outline (only the index finger raised; the other three fingers folded, their knuckles a
  // row of bumps; the thumb folded across; a cuff below - user's reference), drawn in the canvas's 256-unit space
  ctx.save();
  ctx.scale(s / 256, s / 256);
  ctx.translate(-5, -7); // (balanced in the disc: up - the back of the hand is long - and a little left, user)
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.lineWidth = 11;
  ctx.strokeStyle = st.hand;
  ctx.fillStyle = st.disc;
  ctx.beginPath();
  ctx.moveTo(104, 126);
  ctx.lineTo(104, 58);
  ctx.arc(116, 58, 12, Math.PI, 0); // the index finger's tip
  ctx.lineTo(128, 112);
  ctx.lineTo(128, 108);
  ctx.arc(138.5, 108, 10.5, Math.PI, 0); // the folded fingers: middle, ring, little
  ctx.lineTo(149, 114);
  ctx.arc(158.5, 114, 9.5, Math.PI, 0);
  ctx.lineTo(168, 122);
  ctx.arc(176, 122, 8, Math.PI, 0);
  ctx.lineTo(184, 172); // the back of the hand, long (user)
  ctx.quadraticCurveTo(184, 190, 166, 190);
  ctx.lineTo(120, 190);
  ctx.quadraticCurveTo(102, 190, 98, 174);
  ctx.lineTo(95, 152);
  ctx.quadraticCurveTo(80, 140, 74, 128); // the thumb, folded across, its tip out to the left
  ctx.quadraticCurveTo(70, 116, 82, 114);
  ctx.quadraticCurveTo(94, 114, 104, 126);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = 8; // the folded fingers' joints
  for (const [x, y0, y1] of [[128, 112, 126], [149, 114, 128], [168, 122, 134]]) {
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.lineTo(x, y1);
    ctx.stroke();
  }
  ctx.lineWidth = 11; // the cuff
  ctx.beginPath();
  ctx.roundRect(112, 202, 70, 20, 4);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function icon(state) {
  if (ICONS[state]) return ICONS[state];
  const st = STYLES[state];
  const s = 256;
  const cv = document.createElement("canvas");
  cv.width = cv.height = s;
  const ctx = cv.getContext("2d");
  ctx.beginPath();
  ctx.arc(s / 2, s / 2, s / 2 - 10, 0, Math.PI * 2);
  ctx.fillStyle = st.disc;
  ctx.fill();
  ctx.lineWidth = 16;
  ctx.strokeStyle = st.ring;
  ctx.stroke();
  drawHand(ctx, s, st);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  ICONS[state] = tex;
  return tex;
}

function labelMesh(text) {
  // the place's name on a dark rounded plate (1 unit = the icon's size)
  const font = `bold 44px ${FONT}`;
  const cv = document.createElement("canvas");
  const ctx = cv.getContext("2d");
  ctx.font = font;
  const w = Math.ceil(ctx.measureText(text).width) + 44;
  cv.width = w;
  cv.height = 68;
  ctx.font = font;
  ctx.fillStyle = "rgba(20, 20, 24, 0.78)";
  ctx.beginPath();
  ctx.roundRect(0, 0, w, 68, 18);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, w / 2, 36);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const h = 0.3;
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry((h * w) / 68, h),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, toneMapped: false })
  );
  m.position.y = -0.72;
  m.renderOrder = 11;
  m.visible = false;
  return m;
}

export class Hotspot {
  constructor(targetId, title, position, size) {
    this.targetId = targetId;
    const mat = new THREE.MeshBasicMaterial({ map: icon("normal"), transparent: true, depthTest: false, toneMapped: false });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    this.mesh.renderOrder = 10;
    this.size0 = size;
    this.mesh.scale.setScalar(size);
    this.mesh.userData.hotspot = this;
    this.base = position.clone();
    this.mesh.position.copy(position);
    this.phase = Math.random() * Math.PI * 2;
    this.title = title;
    this.label = labelMesh(title);
    this.mesh.add(this.label);
    this.hover = false;
    this.selected = false;
    this.k = 1.0; // the shown scale (eased towards the state's)
  }

  dispose() {
    this.mesh.material.dispose();
    this.mesh.geometry.dispose();
    this.label.material.map.dispose();
    this.label.material.dispose();
    this.label.geometry.dispose();
  }

  update(t, dt, viewer) {
    const state = this.selected ? "selected" : this.hover ? "hover" : "normal";
    const bob = this.selected ? 0 : 0.1 * this.size0 * Math.sin(t * 2.0 + this.phase); // (a gentle bob)
    this.mesh.position.set(this.base.x, this.base.y + bob, this.base.z);
    this.mesh.lookAt(viewer);
    if (this.mesh.material.map !== icon(state)) this.mesh.material.map = icon(state);
    this.mesh.material.opacity = state === "normal" ? 0.92 : 1.0;
    this.k += (SCALE[state] - this.k) * Math.min(1, dt * 14);
    this.mesh.scale.setScalar(this.size0 * this.k);
    this.label.visible = state !== "normal";
  }
}
