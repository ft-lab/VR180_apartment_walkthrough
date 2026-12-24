// Publish the VR180 images on Cloudflare Pages, then delete the older versions there (no history is kept).
//   npm run images            compare this PC's images with the published ones (changes nothing)
//   npm run images -- --yes   publish, check, delete the older versions
// Needs `npx wrangler login` first. The images are the ones named in resources/scenes.json.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CLOUD_BASE, CLOUD_PROJECT, cloudPath } from "../src/images.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const publish = process.argv.includes("--yes");
const MAX_FILE = 25 * 1024 * 1024; // (Cloudflare Pages' limit for one file)
const mb = (n) => (n / 1e6).toFixed(1) + " MB";
const fail = (msg) => { console.error(msg); process.exit(1); };

// run outside the Git repository: Wrangler would send the last commit's message along
const work = mkdtempSync(join(tmpdir(), "vr180-pages-"));
process.on("exit", () => rmSync(work, { recursive: true, force: true }));
function wrangler(...args) {
  const r = spawnSync(process.execPath, [join(root, "node_modules/wrangler/bin/wrangler.js"), ...args], {
    cwd: work, encoding: "utf8", timeout: 600000,
    env: { ...process.env, WRANGLER_HIDE_BANNER: "true", WRANGLER_SEND_METRICS: "false" },
  });
  if (r.status !== 0) throw new Error(`wrangler ${args.slice(0, 3).join(" ")}: ${r.stderr || r.stdout || r.error}`);
  return r.stdout;
}
const versions = () => JSON.parse(wrangler("pages", "deployment", "list", "--project-name", CLOUD_PROJECT, "--json"));

const sha256 = (data) => createHash("sha256").update(data).digest("hex");

// size of the published file (null: not published). GET without reading the body: a HEAD answer has no size there
async function publishedSize(path) {
  const r = await fetch(CLOUD_BASE + path);
  await r.body?.cancel();
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
  return Number(r.headers.get("content-length"));
}

// is the published file the same as this PC's, byte for byte?
async function isPublished(f) {
  try {
    const r = await fetch(CLOUD_BASE + f.path);
    if (r.ok) return sha256(Buffer.from(await r.arrayBuffer())) === sha256(readFileSync(f.file));
    await r.body?.cancel();
  } catch { /* try again */ }
  return false;
}

const { scenes } = JSON.parse(readFileSync(join(root, "resources/scenes.json"), "utf8"));
const files = [...new Set(Object.values(scenes).map((s) => s.image))].map((image) => {
  const file = join(root, image);
  if (!existsSync(file)) fail(`画像がありません: ${image}`);
  const size = statSync(file).size;
  if (size > MAX_FILE) fail(`25 MB を超えています: ${image}（${mb(size)}）`);
  return { file, size, path: cloudPath(image) };
});

const before = await Promise.all(files.map((f) => publishedSize(f.path)));
const added = files.filter((f, i) => before[i] === null);
const changed = files.filter((f, i) => before[i] !== null && before[i] !== f.size);
console.log(`公開先: ${CLOUD_BASE}`);
console.log(`画像 ${files.length} 枚、合計 ${mb(files.reduce((s, f) => s + f.size, 0))}`);
console.log(`  新しく公開: ${added.length} 枚、差し替え: ${changed.length} 枚、大きさが同じ: ${files.length - added.length - changed.length} 枚`);
for (const f of added) console.log(`  + ${f.path}（${mb(f.size)}）`);
for (const f of changed) console.log(`  * ${f.path}（${mb(f.size)}）`);
if (!publish) {
  console.log("確認だけで、何も変えていません。公開するときは npm run images -- --yes");
  process.exit(0);
}

const site = join(work, "site");
mkdirSync(site);
for (const name of ["_headers", "404.html"]) copyFileSync(join(root, "cloudflare", name), join(site, name));
for (const f of files) {
  mkdirSync(dirname(join(site, f.path)), { recursive: true });
  copyFileSync(f.file, join(site, f.path));
}
const old = versions().map((v) => v.Id);
console.log("アップロードしています…");
wrangler("pages", "deploy", site, "--project-name", CLOUD_PROJECT, "--branch", "main");

// the older versions go only once the new one is really being served
let wrong = files;
for (let i = 0; i < 10 && wrong.length; i++) {
  await new Promise((r) => setTimeout(r, 3000));
  const left = [];
  for (let k = 0; k < wrong.length; k += 6) {
    const part = wrong.slice(k, k + 6);
    const ok = await Promise.all(part.map(isPublished));
    left.push(...part.filter((f, j) => !ok[j]));
  }
  wrong = left;
}
if (wrong.length) fail(`公開した画像を確かめられません（古い版は消していません）:\n  ${wrong.map((f) => f.path).join("\n  ")}`);
console.log(`公開しました（${files.length} 枚とも、この PC の画像と中身が同じです）`);

for (const id of old) wrangler("pages", "deployment", "delete", id, "--project-name", CLOUD_PROJECT, "--force");
const left = versions().length;
console.log(`古い版を ${old.length} 個消しました。残っている版: ${left}`);
if (left !== 1) fail("古い版が残っています。もう一度実行するか、Cloudflare の画面で確かめてください");
