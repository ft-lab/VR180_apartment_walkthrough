// Local HTTPS static server for the LAN (Quest 3 browser -> https://<this PC's IP>:8443/).
// node scripts/server.mjs [port]          (certificate: npm run cert)
// node scripts/server.mjs --http [port]   plain HTTP for checking on this PC (http://localhost is a secure context too;
//                                 the Quest needs HTTPS)
import { createServer as createHttps } from "node:https";
import { createServer as createHttp } from "node:http";
import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import { networkInterfaces } from "node:os";
import { dirname, extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const http = args.includes("--http");
const port = Number(args.find((a) => /^\d+$/.test(a)) || process.env.PORT || (http ? 8080 : 8443));
const keyPath = join(root, "certs", "key.pem");
const certPath = join(root, "certs", "cert.pem");
if (!http && (!existsSync(keyPath) || !existsSync(certPath))) {
  console.error("No certificate: run `npm run cert` first");
  process.exit(1);
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
};
const DENY = ["certs", "node_modules", ".git"];

const handler = (req, res) => {
  let path = decodeURIComponent(new URL(req.url, "https://x").pathname);
  if (path.endsWith("/")) path += "index.html";
  const file = normalize(join(root, path));
  const rel = file.slice(root.length + 1);
  if (!file.startsWith(root + sep) || DENY.some((d) => rel === d || rel.startsWith(d + sep))) {
    res.writeHead(403).end("forbidden");
    return;
  }
  if (!existsSync(file) || !statSync(file).isFile()) {
    res.writeHead(404).end("not found");
    return;
  }
  res.writeHead(200, {
    "Content-Type": MIME[extname(file).toLowerCase()] || "application/octet-stream",
    "Content-Length": statSync(file).size,
    "Cache-Control": "no-cache",
  });
  createReadStream(file).pipe(res);
  console.log(new Date().toLocaleTimeString(), req.socket.remoteAddress, path);
};
const server = http ? createHttp(handler) : createHttps({ key: readFileSync(keyPath), cert: readFileSync(certPath) }, handler);
const scheme = http ? "http" : "https";

server.listen(port, "0.0.0.0", () => {
  console.log(`serving ${root}`);
  console.log(`  ${scheme}://localhost:${port}/`);
  if (http) return;
  for (const a of Object.values(networkInterfaces()).flat()) {
    if (a && a.family === "IPv4" && !a.internal) console.log(`  https://${a.address}:${port}/   (Quest 3 browser)`);
  }
});
