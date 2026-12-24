// Make a self-signed TLS certificate for the local HTTPS server (WebXR needs a secure context: https, or
// localhost). The certificate names localhost and this PC's LAN IPv4 addresses, so the Quest browser can open
// https://<this PC's IP>:8443/ (it warns once about the self-signed certificate; accept it).
// Uses OpenSSL (Git for Windows ships one: C:\Program Files\Git\mingw64\bin\openssl.exe, or openssl on PATH).
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { networkInterfaces } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dir = join(root, "certs");
mkdirSync(dir, { recursive: true });

const candidates = [
  process.env.OPENSSL,
  "openssl",
  "C:\\Program Files\\Git\\mingw64\\bin\\openssl.exe",
  "C:\\Program Files\\Git\\usr\\bin\\openssl.exe",
].filter(Boolean);
let openssl = null;
for (const c of candidates) {
  try {
    execFileSync(c, ["version"], { stdio: "ignore" });
    openssl = c;
    break;
  } catch {}
}
if (!openssl) {
  console.error("OpenSSL not found: install Git for Windows, or set OPENSSL to openssl's path");
  process.exit(1);
}

const ips = Object.values(networkInterfaces())
  .flat()
  .filter((a) => a && a.family === "IPv4" && !a.internal)
  .map((a) => a.address);
const san = ["DNS:localhost", "IP:127.0.0.1", ...ips.map((ip) => `IP:${ip}`)].join(",");
const conf = `[req]
distinguished_name = dn
x509_extensions = ext
prompt = no
[dn]
CN = VR180 Apartment Walkthrough (local)
[ext]
subjectAltName = ${san}
basicConstraints = critical, CA:FALSE
keyUsage = critical, digitalSignature, keyEncipherment
extendedKeyUsage = serverAuth
`;
const confPath = join(dir, "openssl.cnf");
writeFileSync(confPath, conf);
execFileSync(openssl, [
  "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "825", "-sha256",
  "-keyout", join(dir, "key.pem"), "-out", join(dir, "cert.pem"), "-config", confPath,
], { stdio: "inherit" });
console.log("certificate for", san);
console.log("written", join(dir, "cert.pem"), existsSync(join(dir, "key.pem")) ? "and key.pem" : "");
