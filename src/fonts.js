// The bundled Japanese font for the text drawn on canvases (the floor plan's labels, the hotspots' names, the loading
// spinner): a subset of Noto Sans JP (fonts/, SIL OFL; scripts/make_font.py). Canvas text uses only the fonts the
// device has - a Quest 3 set to English may have no Japanese font (boxes, or Chinese glyph shapes) - and a canvas
// draws with a font only once it has loaded, so main.js awaits loadFonts() before drawing any text.
export const FONT = "'WalkJP', 'Noto Sans JP', 'Yu Gothic', 'Meiryo', sans-serif";

export async function loadFonts() {
  const faces = [400, 700].map(
    (w) => new FontFace("WalkJP", `url(fonts/walkjp-${w}.woff) format('woff')`, { weight: String(w) })
  );
  try {
    for (const f of await Promise.all(faces.map((f) => f.load()))) document.fonts.add(f);
  } catch (e) {
    console.warn("the bundled font did not load: the device's fonts are used", e);
  }
}
