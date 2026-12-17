import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
import test from "node:test";
import { Ledger } from "./ledger.mjs";
import { warnings, canSave, LIMITS } from "../r2-policy.mjs";
import { prune, TTL } from "../pdf-cache.mjs";
import { fresh, latest, merge, validate } from "../model.mjs";

const id = "1".repeat(64),
  other = "2".repeat(64);
const now = Date.UTC(2026, 11, 31, 23, 59, 59);
function setup(size = 0) {
  const db = new DatabaseSync(":memory:");
  const ledger = new Ledger({
    sql: {
      exec: (sql, ...args) => ({ toArray: () => db.prepare(sql).all(...args) }),
    },
    transactionSync(fn) {
      db.exec("BEGIN");
      try {
        const r = fn();
        db.exec("COMMIT");
        return r;
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    },
  });
  ledger.reserve("init", null, null, now);
  ledger.finish("init");
  if (size) {
    ledger.run(
      "INSERT INTO objects VALUES (?,?,'ready',?)",
      "0".repeat(64),
      size,
      now,
    );
    ledger.set("bytes", size);
  }
  return ledger;
}
test("5/7/8 GB frontend and backend, fail closed on missing or inconsistent usage", () => {
  for (const [n, level] of [
    [0, "normal"],
    [5e9, "warning"],
    [7e9, "urgent"],
    [8e9, "stop"],
  ]) {
    const l = setup(n),
      u = l.status(now);
    assert.equal(u.level, level);
    assert.equal(warnings(u).length, n ? 1 : 0);
    assert.equal(canSave(u, 1), n !== 8e9);
    if (n === 8e9) assert.throws(() => l.reserve("PUT", id, 1, now));
  }
  const l = setup(20);
  l.set("bytes", 0);
  assert.throws(() => l.reserve("PUT", id, 10, now));
  assert.equal(canSave(null, 10), false);
  assert.throws(() => setup().reserve("PUT", id, LIMITS.maxFileBytes + 1, now));
});
test("overlapping PUTs reserve before network, including failures, deletes release only after success", async () => {
  const l = setup(8e9 - 10);
  const requests = await Promise.allSettled(
    [id, other].map(async (key) => l.reserve("PUT", key, 10, now)),
  );
  assert.deepEqual(
    requests.map((x) => x.status),
    ["fulfilled", "rejected"],
  );
  assert.equal(l.status(now).bytes, 8e9);
  assert.throws(() => l.reserve("PUT", id, 10, now));
  l.finish("PUT", id);
  assert.equal(l.reserve("PUT", id, 10, now), "duplicate");
  l.reserve("DELETE", id, 0, now);
  assert.throws(() => l.reserve("PUT", other, 10, now));
  l.finish("DELETE", id);
  assert.equal(l.status(now).bytes, 8e9 - 10);
  assert.equal(l.status(now).A, 2);
});
test("monthly A and B thresholds, rolling stop survives calendar rollover, rate limit", () => {
  const l = setup(4);
  l.run("UPDATE usage SET A=100000,B=1000000");
  assert.equal(warnings(l.status(now)).length, 2);
  l.run("UPDATE usage SET A=500000,B=5000000");
  for (const t of [now, now + 2000]) {
    assert.throws(() => l.reserve("PUT", id, 30, t));
    assert.throws(() => l.reserve("GET", "0".repeat(64), 0, t));
  }
  assert.equal(l.status(now + 2000).A, 0);
  assert.equal(l.status(now + 2000).rollingA, 500000);
  assert.equal(l.status(now + 34 * 86400000).rollingA, 0);
  for (let i = 0; i < 44; i++) l.reserve("status", "", 0, now);
  assert.throws(() => l.reserve("status", "", 0, now), { status: 429 });
});
test("cache expires exactly after a week, evicts oldest first", () => {
  const rows = [
    { id, used: now, size: 25e6 },
    { id: other, used: now - 100, size: 26e6 },
    { id: "old", used: now - TTL, size: 1 },
  ];
  assert.deepEqual(prune(rows, now), [other, "old"]);
});
test("merge old study events with PDF metadata without altering problem, notes, attempt or file references", () => {
  const old = fresh();
  for (const kind of ["problem", "attempt", "note"])
    old.events.push({
      kind,
      key: kind,
      id: kind,
      at: "2026-11-01",
      value: {
        fileId: id,
        pages: "p.3",
        topic: "現金預金",
        problemId: "problem",
      },
    });
  const add = fresh();
  add.events.push({
    kind: "setting",
    key: "pdf:" + id,
    id: "meta",
    at: "2026-12-01",
    value: { type: "pdfMeta", fileId: id, size: 40, name: "a.pdf" },
  });
  const next = validate(merge(old, add));
  for (const k of ["problem", "attempt", "note"])
    assert.deepEqual(latest(old, k), latest(next, k));
  assert.deepEqual(merge(next, old), next);
  assert.equal(JSON.stringify(next).includes("%PDF"), false);
});
