// The "loading" spinner: a turning arc with 読み込み中 under it, held in front of the viewer's eyes while the next
// VR180 image loads.
import * as THREE from "three";
import { FONT } from "./fonts.js";

function ringTexture() {
  const s = 256;
  const cv = document.createElement("canvas");
  cv.width = cv.height = s;
  const ctx = cv.getContext("2d");
  ctx.beginPath();
  ctx.arc(s / 2, s / 2, s / 2 - 20, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(15, 15, 20, 0.6)";
  ctx.fill();
  ctx.lineWidth = 22;
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
  ctx.beginPath();
  ctx.arc(s / 2, s / 2, s / 2 - 46, 0, Math.PI * 2);
  ctx.stroke();
  // the arc fading out along its tail
  const n = 24;
  for (let i = 0; i < n; i++) {
    const a0 = -Math.PI / 2 + (i / n) * Math.PI * 1.4;
    const a1 = -Math.PI / 2 + ((i + 1.15) / n) * Math.PI * 1.4;
    ctx.strokeStyle = `rgba(255, 170, 40, ${((i + 1) / n).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(s / 2, s / 2, s / 2 - 46, a0, a1);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function textTexture(text) {
  const cv = document.createElement("canvas");
  cv.width = 256;
  cv.height = 64;
  const ctx = cv.getContext("2d");
  ctx.fillStyle = "rgba(15, 15, 20, 0.6)";
  ctx.beginPath();
  ctx.roundRect(8, 6, 240, 52, 16);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = `bold 30px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 128, 33);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class Spinner {
  constructor(size = 0.09, distance = 0.8) {
    this.group = new THREE.Group();
    // a little below the line of sight (the selected hotspot and its name are usually near the centre)
    this.group.position.set(0, -0.17 * distance, -distance);
    const mat = (map) => new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
    this.ring = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat(ringTexture()));
    this.ring.renderOrder = 40;
    this.text = new THREE.Mesh(new THREE.PlaneGeometry(size * 1.1, size * 0.275), mat(textTexture("読み込み中")));
    this.text.position.y = -size * 0.72;
    this.text.renderOrder = 40;
    this.group.add(this.ring, this.text);
    this.group.visible = false;
  }

  // draw the text again (after the bundled font has loaded: fonts.js)
  refreshText() {
    const old = this.text.material.map;
    this.text.material.map = textTexture("読み込み中");
    this.text.material.needsUpdate = true;
    old.dispose();
  }

  // attach to the camera (it follows the head in VR and the view on the desktop)
  attach(camera) {
    camera.add(this.group);
  }

  show(on) {
    this.group.visible = on;
  }

  update(dt) {
    if (this.group.visible) this.ring.rotation.z -= dt * 5.0;
  }
}
