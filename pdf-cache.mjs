export const CACHE_MAX = 50000000,
  TTL = 7 * 86400000;
export function prune(rows, now, limit = CACHE_MAX) {
  const evict = [];
  let bytes = 0;
  for (const r of [...rows].sort((a, b) => b.used - a.used)) {
    if (now - r.used >= TTL || bytes + r.size > limit) evict.push(r.id);
    else bytes += r.size;
  }
  return evict;
}
export async function hash(buffer) {
  return Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", buffer)),
    (n) => n.toString(16).padStart(2, "0"),
  ).join("");
}
// Keep metadata and buffers in separate stores so an inventory does not load all the PDFs.
export async function cache(op = "list", value, now = Date.now()) {
  const db = await new Promise((resolve, reject) => {
    const req = indexedDB.open("bookkeeping-private-cache", 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore("meta", { keyPath: "id" });
      req.result.createObjectStore("data");
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(["meta", "data"], "readwrite"),
        meta = tx.objectStore("meta"),
        data = tx.objectStore("data");
      let result;
      tx.onabort = () => reject(tx.error || Error("キャッシュ更新失敗"));
      tx.oncomplete = () => resolve(result);
      if (op === "clear") {
        meta.clear();
        data.clear();
        return;
      }
      const q = meta.getAll();
      q.onsuccess = () => {
        const rows = new Map(q.result.map((r) => [r.id, r]));
        const drop = (id) => {
          rows.delete(id);
          meta.delete(id);
          data.delete(id);
        };
        if (op === "put") {
          if (value.buffer.byteLength > CACHE_MAX) {
            result = false;
            return;
          }
          const r = {
            id: value.id,
            name: value.name,
            used: now,
            size: value.buffer.byteLength,
          };
          rows.delete(r.id);
          for (const id of prune(rows.values(), now, CACHE_MAX - r.size))
            drop(id);
          meta.put(r);
          data.put(value.buffer, r.id);
          result = true;
          return;
        }
        for (const id of prune(rows.values(), now)) drop(id);
        if (op === "list") result = [...rows.values()];
        if (op === "get" && rows.has(value)) {
          const row = rows.get(value),
            read = data.get(value);
          read.onsuccess = () => {
            if (!read.result) {
              drop(value);
              return;
            }
            meta.put({ ...row, used: now });
            result = {
              ...row,
              blob: new Blob([read.result], { type: "application/pdf" }),
            };
          };
        }
      };
    });
  } finally {
    db.close();
  }
}
