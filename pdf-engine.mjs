import * as pdf from "./vendor/pdf.min.mjs";
pdf.GlobalWorkerOptions.workerSrc = new URL(
  "./vendor/pdf.worker.min.mjs",
  import.meta.url,
).href;
const packs = new Map();
async function resource(pack, name) {
  if (!packs.has(pack))
    packs.set(
      pack,
      fetch(new URL("./vendor/" + pack + ".json", import.meta.url))
        .then((r) => r.json())
        .catch((err) => {
          packs.delete(pack);
          throw err;
        }),
    );
  const data = (await packs.get(pack))[name];
  if (typeof data !== "string") throw Error("PDF用の文字データがありません");
  return Uint8Array.from(atob(data), (x) => x.charCodeAt(0));
}
class Maps {
  async fetch({ name }) {
    return {
      cMapData: await resource("cmaps", name + ".bcmap"),
      isCompressed: true,
    };
  }
}
class Fonts {
  fetch({ filename }) {
    return resource("standard_fonts", filename);
  }
}
export function readDocument(buffer) {
  return pdf.getDocument({
    data: new Uint8Array(buffer),
    isEvalSupported: false,
    useWorkerFetch: false,
    CMapReaderFactory: Maps,
    StandardFontDataFactory: Fonts,
  }).promise;
}
