// VR180 Apartment Walkthrough (the Doujunkai Daikanyama apartments): move through the estate from one VR180
// viewpoint to the next. Three maps (the estate - 野外 - and the 1F / 2F plans of building 15) with tabs on the
// sheet, drawn in world centimetres.
//   - hotspots ("pointing hand") float on the doors seen in the image: point and pull the trigger to go there
//     (hovered: orange and larger; selected: filled orange, larger still; a spinner while the next image loads)
//   - the image's centre is always straight ahead (the session's forward in VR): the VR180 is not turned to the
//     building's heading, so the dark half behind it stays behind the viewer
//   - B (right controller): back to the previous viewpoint
//   - the map in the left hand: red dots = viewpoints (point and pull the trigger to warp there), tabs 野外 / 1F / 2F
//     (point and pull the trigger to switch); X: the next map, Y: hide / show the map
//   - desktop: drag to look round, click to move, Backspace: back, M: the next map, H: hide / show the map
import * as THREE from "three";
import { VRButton } from "three/addons/webxr/VRButton.js";
import { Panorama } from "./panorama.js";
import { Hotspot } from "./hotspot.js";
import { MapBoard } from "./mapboard.js";
import { Spinner } from "./spinner.js";
import { loadFonts } from "./fonts.js";
import { imageUrl, pickImageSource } from "./images.js";

const MAX_DIST = 6.0; // m: hotspots farther than this are drawn along their direction at this distance
const DROP = 0.45; // m: hotspots float this far below the next viewpoint's eye height
const MIN_SELECT_MS = 280; // the selected hotspot stays shown at least this long (a cached image loads at once)

const titleEl = document.getElementById("title");
const loadingEl = document.getElementById("loading");

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType("local");
document.body.appendChild(renderer.domElement);
document.body.appendChild(VRButton.createButton(renderer));

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.01, 200);
camera.layers.enable(1); // (the desktop view shows the left eye's half)
scene.add(camera);

// the world of the current viewpoint (the panorama and the hotspots, in the building's axes around the viewer),
// turned by -yaw so that the image's centre is always at -Z (straight ahead)
const world = new THREE.Group();
scene.add(world);
const panorama = new Panorama(world, renderer);
const hotspotGroup = new THREE.Group();
world.add(hotspotGroup);

let data = null;
let current = null;
let imageSource = "local"; // (or "cloud": src/images.js)
const history = [];
let hotspots = [];
let busy = false;

const mapBoard = new MapBoard(null);
const spinner = new Spinner();
spinner.attach(camera);

// ---------------------------------------------------------------- navigation
const UP = new THREE.Vector3(0, 1, 0);

// where a link's hotspot floats, from the viewpoint, in the building's axes (m). A link is a scene id (at that
// viewpoint, DROP below its eyes) or {to, dir: [azimuth, elevation] (degrees in the image, + = left / up), dist}
function hotspotOffset(cur, link) {
  if (typeof link !== "string" && link.dir) {
    const az = THREE.MathUtils.degToRad(link.dir[0]);
    const el = THREE.MathUtils.degToRad(link.dir[1]);
    const v = new THREE.Vector3(-Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
    return v.multiplyScalar(link.dist || 3).applyAxisAngle(UP, THREE.MathUtils.degToRad(cur.yaw));
  }
  const tgt = data.scenes[typeof link === "string" ? link : link.to];
  const d = new THREE.Vector3(
    tgt.position[0] - cur.position[0],
    tgt.position[1] - DROP - cur.position[1],
    tgt.position[2] - cur.position[2]
  );
  const horiz = Math.hypot(d.x, d.z);
  if (horiz > MAX_DIST) d.multiplyScalar(MAX_DIST / horiz);
  return d;
}

function buildHotspots(id) {
  for (const h of hotspots) {
    hotspotGroup.remove(h.mesh);
    h.dispose();
  }
  hotspots = [];
  const cur = data.scenes[id];
  for (const link of cur.links) {
    const t = typeof link === "string" ? link : link.to;
    const d = hotspotOffset(cur, link);
    const size = THREE.MathUtils.clamp(0.1 * d.length(), 0.22, 0.55);
    const h = new Hotspot(t, data.scenes[t].title, d, size);
    hotspots.push(h);
    hotspotGroup.add(h.mesh);
  }
}

// the image's centre straight ahead: the world turned by -yaw (the panorama inside it by +yaw)
function faceForward(sc) {
  world.rotation.y = -THREE.MathUtils.degToRad(sc.yaw);
  if (!renderer.xr.isPresenting) {
    look.yaw = 0;
    look.pitch = 0;
    applyLook();
  }
}

// go to a viewpoint (from a hotspot: it shows as selected until the next image is up)
async function goTo(id, push = true, hotspot = null) {
  if (busy || !data.scenes[id]) return;
  busy = true;
  if (hotspot) hotspot.selected = true;
  loadingEl.style.display = "block";
  spinner.show(true);
  const t0 = performance.now();
  try {
    const sc = data.scenes[id];
    const tex = await panorama.fetch(imageUrl(sc.image, imageSource));
    const wait = MIN_SELECT_MS - (performance.now() - t0);
    if (hotspot && wait > 0) await new Promise((r) => setTimeout(r, wait));
    panorama.show(tex, sc.yaw);
    if (push && current) history.push(current);
    current = id;
    buildHotspots(id);
    faceForward(sc);
    titleEl.textContent = sc.title;
    mapBoard.setCurrent(id);
  } catch (e) {
    console.error(e);
    if (hotspot) hotspot.selected = false;
  } finally {
    busy = false;
    loadingEl.style.display = "none";
    spinner.show(false);
  }
}

function back() {
  if (history.length) goTo(history.pop(), false);
}

// ---------------------------------------------------------------- picking
const raycaster = new THREE.Raycaster();
const tmpM = new THREE.Matrix4();

function pickFrom(origin, dir) {
  raycaster.set(origin, dir);
  const targets = hotspots.map((h) => h.mesh);
  if (mapBoard.mesh && mapBoard.group.visible) targets.push(mapBoard.mesh, mapBoard.back);
  const hits = raycaster.intersectObjects(targets, false);
  if (!hits.length) return null;
  // the map in front of everything (it is held close); its blank back only blocks the ray
  const mapHit = hits.find((h) => h.object === mapBoard.mesh || h.object === mapBoard.back);
  if (mapHit && mapHit.object === mapBoard.back) return { map: true, id: null };
  if (mapHit) {
    const p = mapBoard.pick(mapHit.uv);
    return { map: true, id: p && p.id, tab: p && p.tab, uv: mapHit.uv };
  }
  return { hotspot: hits[0].object.userData.hotspot, id: hits[0].object.userData.hotspot.targetId };
}

function rayOf(obj) {
  tmpM.identity().extractRotation(obj.matrixWorld);
  const o = new THREE.Vector3().setFromMatrixPosition(obj.matrixWorld);
  const d = new THREE.Vector3(0, 0, -1).applyMatrix4(tmpM);
  return [o, d];
}

// ---------------------------------------------------------------- XR controllers
const rayGeom = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1)]);
const controllers = [0, 1].map((i) => {
  const c = renderer.xr.getController(i);
  const line = new THREE.Line(rayGeom, new THREE.LineBasicMaterial({ color: 0x66aaff }));
  line.scale.z = 4;
  line.visible = false;
  c.add(line);
  c.userData.line = line;
  c.addEventListener("connected", (e) => {
    c.userData.handedness = e.data.handedness;
    c.userData.source = e.data;
    line.visible = e.data.handedness !== "left"; // (the left hand holds the plan)
    if (e.data.handedness === "left") attachMap(i);
  });
  c.addEventListener("disconnected", () => {
    c.userData.source = null;
    line.visible = false;
  });
  c.addEventListener("selectstart", () => {
    if (c.userData.handedness === "left") return;
    const [o, d] = rayOf(c);
    const hit = pickFrom(o, d);
    if (hit && hit.tab) mapBoard.setFloor(hit.tab);
    else if (hit && hit.id) goTo(hit.id, true, hit.hotspot || null);
  });
  scene.add(c);
  return c;
});
const grips = [0, 1].map((i) => {
  const g = renderer.xr.getControllerGrip(i);
  scene.add(g);
  return g;
});

function attachMap(i) {
  // the sheet in the left hand: a little above and in front of the grip, tilted towards the eyes
  grips[i].add(mapBoard.group);
  mapBoard.group.position.set(0.02, 0.07, -0.1);
  mapBoard.group.rotation.set(-1.0, 0, 0);
}

function attachMapToCamera() {
  camera.add(mapBoard.group);
  mapBoard.group.position.set(-0.3, -0.2, -0.55);
  mapBoard.group.rotation.set(-0.25, 0.35, 0);
}

// (the 'local' space's forward is where the headset faced when the session started: the image's centre is there)
renderer.xr.addEventListener("sessionend", () => {
  attachMapToCamera();
  if (current) faceForward(data.scenes[current]);
});

// buttons (xr-standard mapping: 4 = A / X, 5 = B / Y)
const prevButtons = {};
function pollButtons() {
  const session = renderer.xr.getSession();
  if (!session) return;
  for (const src of session.inputSources) {
    const gp = src.gamepad;
    if (!gp) continue;
    const key = src.handedness;
    const prev = prevButtons[key] || [];
    const now = gp.buttons.map((b) => b.pressed);
    const edge = (k) => now[k] && !prev[k];
    if (key === "right" && edge(5)) back(); // B
    if (key === "left" && edge(4)) mapBoard.toggleFloor(); // X
    if (key === "left" && edge(5)) mapBoard.group.visible = !mapBoard.group.visible; // Y
    prevButtons[key] = now;
  }
}

// hover: the hotspot under the right controller's ray grows
function updateHover() {
  let ray = null;
  if (renderer.xr.isPresenting) {
    const c = controllers.find((k) => k.userData.source && k.userData.handedness !== "left");
    if (c) ray = rayOf(c);
  } else if (pointer.inside) {
    raycaster.setFromCamera(pointer.ndc, camera);
    ray = [raycaster.ray.origin.clone(), raycaster.ray.direction.clone()];
  }
  const hit = ray && !busy ? pickFrom(ray[0], ray[1]) : null;
  for (const h of hotspots) h.hover = !!(hit && hit.hotspot === h);
  mapBoard.setHover(hit && hit.map && (hit.id || hit.tab) ? { id: hit.id, tab: hit.tab } : null);
}

// ---------------------------------------------------------------- desktop look / click
const look = { yaw: 0, pitch: 0 };
function applyLook() {
  camera.rotation.set(look.pitch, look.yaw, 0, "YXZ");
}
const pointer = { ndc: new THREE.Vector2(), inside: false, down: null };
renderer.domElement.addEventListener("pointerdown", (e) => {
  pointer.ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  pointer.down = { x: e.clientX, y: e.clientY, yaw: look.yaw, pitch: look.pitch, moved: false };
});
renderer.domElement.addEventListener("pointermove", (e) => {
  pointer.ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  pointer.inside = true;
  if (!pointer.down) return;
  const dx = e.clientX - pointer.down.x;
  const dy = e.clientY - pointer.down.y;
  if (Math.hypot(dx, dy) > 4) pointer.down.moved = true;
  const k = THREE.MathUtils.degToRad(camera.fov) / window.innerHeight;
  look.yaw = pointer.down.yaw + dx * k;
  look.pitch = THREE.MathUtils.clamp(pointer.down.pitch + dy * k, -1.45, 1.45);
  applyLook();
});
renderer.domElement.addEventListener("pointerup", (e) => {
  const d = pointer.down;
  pointer.down = null;
  if (!d || d.moved || renderer.xr.isPresenting) return;
  raycaster.setFromCamera(pointer.ndc, camera);
  const hit = pickFrom(raycaster.ray.origin, raycaster.ray.direction);
  if (hit && hit.tab) mapBoard.setFloor(hit.tab);
  else if (hit && hit.id) goTo(hit.id, true, hit.hotspot || null);
});
renderer.domElement.addEventListener("pointerleave", () => (pointer.inside = false));
window.addEventListener("keydown", (e) => {
  if (e.key === "Backspace" || e.key === "b") back();
  if (e.key === "m" || e.key === "M") mapBoard.toggleFloor();
  if (e.key === "h" || e.key === "H") mapBoard.group.visible = !mapBoard.group.visible;
});
window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------------------------------------------------------------- start
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.1);
  const t = clock.elapsedTime;
  pollButtons();
  updateHover();
  const viewer = new THREE.Vector3(); // (world space: Object3D.lookAt takes a world position)
  (renderer.xr.isPresenting ? renderer.xr.getCamera() : camera).getWorldPosition(viewer);
  for (const h of hotspots) h.update(t, dt, viewer);
  spinner.update(dt);
  renderer.render(scene, camera);
});

// (for checking from the browser's console)
window.walkthrough = { goTo, back, mapBoard, camera, get imageSource() { return imageSource; }, get current() { return current; }, get data() { return data; } };

(async () => {
  await loadFonts(); // (before any canvas text: the plan's labels, the hotspots' names, the spinner)
  spinner.refreshText();
  data = await (await fetch("resources/scenes.json")).json();
  imageSource = await pickImageSource(data.scenes[data.start].image);
  mapBoard.data = data;
  await mapBoard.init();
  attachMapToCamera();
  const want = new URLSearchParams(location.search).get("scene"); // (?scene=P1A_Kitchen: start there)
  await goTo(data.scenes[want] ? want : data.start, false);
})();
