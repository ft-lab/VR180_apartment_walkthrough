// Where the VR180 images come from. They are not in the Git repository: the published ones are on Cloudflare Pages.
//   "auto"   on this PC / the LAN: the files in resources/vr180/ if they are there; otherwise (and on the web) Cloudflare
//   "local"  always resources/vr180/
//   "cloud"  always Cloudflare
// The page's address can override it: ?images=local, ?images=cloud
export const IMAGE_SOURCE = "auto";
export const CLOUD_PROJECT = "ft-lab-doujyunkai";
export const CLOUD_BASE = `https://${CLOUD_PROJECT}.pages.dev/`;

// "resources/vr180/x.jpg" (scenes.json) -> its path on Cloudflare
export const cloudPath = (path) => path.replace(/^resources\//, "");

const isLocalHost = (h) =>
  h === "localhost" || h === "[::1]" || /^(127|10)\.|^192\.168\.|^172\.(1[6-9]|2\d|3[01])\./.test(h) || h.endsWith(".local");

// "local" or "cloud"; sample: one image's path in scenes.json
export async function pickImageSource(sample) {
  const want = new URLSearchParams(location.search).get("images") || IMAGE_SOURCE;
  if (want === "local" || want === "cloud") return want;
  if (!isLocalHost(location.hostname)) return "cloud";
  try {
    if ((await fetch(sample, { method: "HEAD", cache: "no-store" })).ok) return "local";
  } catch { /* not there */ }
  return "cloud";
}

export const imageUrl = (path, source) => (source === "cloud" ? CLOUD_BASE + cloudPath(path) : path);
