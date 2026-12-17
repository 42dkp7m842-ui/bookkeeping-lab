import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, readFile, writeFile, copyFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";

test("Firestore mock: bookkeeping scope, merge into second device, no PDF payload, forced token refresh", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "bookkeeping-test-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const source = await readFile(
    new URL("../cloud.mjs", import.meta.url),
    "utf8",
  );
  const local = source
    .replace(/const config=.*?;/, "const config={};")
    .replace(/OWNER='[^']+'/, "OWNER='test-owner'")
    .replace(/BASE='[^']+'/, "BASE='./'");
  assert.notEqual(source, local);
  await copyFile(
    new URL("../model.mjs", import.meta.url),
    join(dir, "model.mjs"),
  );
  await writeFile(join(dir, "cloud.mjs"), local);
  await writeFile(
    join(dir, "firebase-app.js"),
    "export const initializeApp=()=>({})",
  );
  await writeFile(
    join(dir, "firebase-auth.js"),
    "export const getAuth=()=>({authStateReady:async()=>{},currentUser:{uid:'test-owner',getIdToken:async force=>force?'renewed':'old'}})",
  );
  await writeFile(
    join(dir, "firebase-firestore.js"),
    `
 export const store=new Map();
 export const getFirestore=()=>store,doc=(db,...path)=>path.join('/'),serverTimestamp=()=>1;
 export const runTransaction=async(db,run)=>run({
  get:async p=>({exists:()=>db.has(p),data:()=>db.get(p)}),
  set:(p,v)=>db.set(p,v),delete:p=>db.delete(p)
 });
 `,
  );
  await writeFile(join(dir, "package.json"), '{"type":"module"}');
  const c = await import(pathToFileURL(join(dir, "cloud.mjs")));
  const { store } = await import(
    pathToFileURL(join(dir, "firebase-firestore.js"))
  );
  const { fresh } = await import(pathToFileURL(join(dir, "model.mjs")));
  const first = fresh(),
    id = "a".repeat(64);
  first.events.push({
    kind: "setting",
    id: "pdf-meta",
    key: "pdf:" + id,
    at: "2026-12-01",
    value: { type: "pdfMeta", fileId: id, name: "example.pdf", size: 42 },
  });
  const before = await c.sync(first);
  assert.deepEqual(await c.sync(fresh()), before);
  assert.equal(await c.pdfToken(true), "renewed");
  assert.deepEqual([...store.keys()].sort(), [
    "users/test-owner/learningApps/bookkeeping",
    "users/test-owner/learningApps/bookkeeping/chunks/0",
  ]);
  assert(!JSON.stringify([...store.values()]).includes("%PDF"));
});
