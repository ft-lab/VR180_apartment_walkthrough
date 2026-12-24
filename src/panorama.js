// VR180 side-by-side (left eye | right eye, each 180 x 180 deg equirectangular) shown around the viewer.
// Each eye gets its own hemisphere on its own layer: three.js's WebXR cameras see layer 1 (left eye) / layer 2
// (right eye); the desktop camera enables layer 1 (the left eye's half).
import * as THREE from "three";

const RADIUS = 40; // m (far beyond the hotspots and the map)

function hemisphere(eye, seg = 96) {
  // longitude -90 .. 90 across, latitude -90 .. 90 up, in the camera's frame (forward -Z, right +X, up +Y)
  const pos = [];
  const uv = [];
  const idx = [];
  for (let j = 0; j <= seg; j++) {
    const lat = -Math.PI / 2 + (Math.PI * j) / seg;
    for (let i = 0; i <= seg; i++) {
      const lon = -Math.PI / 2 + (Math.PI * i) / seg;
      pos.push(
        RADIUS * Math.sin(lon) * Math.cos(lat),
        RADIUS * Math.sin(lat),
        -RADIUS * Math.cos(lon) * Math.cos(lat)
      );
      uv.push(0.5 * eye + (0.5 * i) / seg, j / seg); // (the texture's v = 1 is the image's top)
    }
  }
  const row = seg + 1;
  for (let j = 0; j < seg; j++) {
    for (let i = 0; i < seg; i++) {
      const a = j * row + i;
      // wound counter-clockwise as seen from the centre (the viewer is inside)
      idx.push(a, a + 1, a + row, a + 1, a + row + 1, a + row);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

export class Panorama {
  constructor(scene, renderer) {
    this.renderer = renderer;
    this.group = new THREE.Group();
    this.materials = [0, 1].map(() => new THREE.MeshBasicMaterial({ side: THREE.FrontSide, toneMapped: false }));
    [0, 1].forEach((eye) => {
      const m = new THREE.Mesh(hemisphere(eye), this.materials[eye]);
      m.layers.set(eye + 1);
      this.group.add(m);
    });
    // behind the VR180's half: a dark backdrop so the viewer sees "nothing", not the void
    const back = new THREE.Mesh(
      new THREE.SphereGeometry(RADIUS * 1.05, 32, 16),
      new THREE.MeshBasicMaterial({ color: 0x0b0b0d, side: THREE.BackSide })
    );
    scene.add(back);
    scene.add(this.group);
    this.loader = new THREE.TextureLoader();
    this.texture = null;
  }

  // load an image (not shown yet)
  async fetch(url) {
    const tex = await this.loader.loadAsync(url);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    return tex;
  }

  async load(url, yawDeg) {
    this.show(await this.fetch(url), yawDeg);
  }

  // show a loaded image, its centre turned to yaw (in the parent's axes)
  show(tex, yawDeg) {
    for (const m of this.materials) {
      m.map = tex;
      m.needsUpdate = true;
    }
    if (this.texture) this.texture.dispose();
    this.texture = tex;
    // the image's centre faces the camera's heading: rotateY(yaw) as on the Omniverse stage (main.js turns the
    // world by -yaw, so it ends up straight ahead)
    this.group.rotation.y = THREE.MathUtils.degToRad(yawDeg);
  }
}
