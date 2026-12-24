// Copy the parts of three.js the app uses from node_modules into vendor/three (served locally on the LAN).
// For the published (GitHub) version the import map in index.html points at a CDN instead - see README.md.
import { cpSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "node_modules", "three");
const dst = join(root, "vendor", "three");
if (!existsSync(src)) {
  console.error("three is not installed: run `npm install` first");
  process.exit(1);
}
const files = [
  "build/three.module.js",
  "build/three.module.min.js",
  "examples/jsm/webxr/VRButton.js",
  "LICENSE",
  "package.json",
];
for (const f of files) {
  mkdirSync(dirname(join(dst, f)), { recursive: true });
  cpSync(join(src, f), join(dst, f));
  console.log("copied", f);
}
