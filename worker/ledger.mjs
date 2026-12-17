import {
  canSave,
  mayOperate,
  validUsage,
  validHash,
  capacityStatus,
  warnings,
} from "../r2-policy.mjs";

export function check(ok, status = 503) {
  if (!ok) throw Object.assign(Error("blocked"), { status });
}
export class Ledger {
  constructor(storage) {
    this.storage = storage;
    this.run = (q, ...args) => storage.sql.exec(q, ...args).toArray();
    this.run(
      "CREATE TABLE IF NOT EXISTS objects(id TEXT PRIMARY KEY, size INTEGER NOT NULL, state TEXT NOT NULL, changed INTEGER NOT NULL)",
    );
    this.run(
      "CREATE TABLE IF NOT EXISTS usage(day TEXT PRIMARY KEY, A INTEGER DEFAULT 0, B INTEGER DEFAULT 0)",
    );
    this.run(
      "CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY, value INTEGER NOT NULL)",
    );
  }
  one(...args) {
    return this.run(...args)[0];
  }
  value(key) {
    return this.one("SELECT value FROM meta WHERE key=?", key)?.value;
  }
  set(key, v) {
    this.run("INSERT OR REPLACE INTO meta VALUES (?,?)", key, v);
  }
  file(id) {
    return this.one("SELECT * FROM objects WHERE id=?", id);
  }
  status(now) {
    const month = new Date(now).toISOString().slice(0, 7);
    const from = new Date(now - 32 * 86400000).toISOString().slice(0, 10);
    const u = this.one(
      `SELECT COALESCE(sum(CASE WHEN day>=? THEN A ELSE 0 END),0) A,
  COALESCE(sum(CASE WHEN day>=? THEN B ELSE 0 END),0) B, COALESCE(sum(A),0) rollingA,
  COALESCE(sum(B),0) rollingB FROM usage WHERE day>=?`,
      month,
      month,
      from,
    );
    const obj = this.one(
      "SELECT COALESCE(sum(size),0) bytes,count(*) total,count(CASE WHEN state='ready' THEN 1 END) count FROM objects",
    );
    Object.assign(u, {
      bytes: obj.bytes,
      count: obj.count,
      pending: obj.total - obj.count,
      month,
    });
    check(
      validUsage(u) &&
        this.value("bytes") === u.bytes &&
        this.value("ready") === 1,
    );
    return { ...u, level: capacityStatus(u.bytes), warnings: warnings(u) };
  }
  rate(now) {
    const min = Math.floor(now / 60000),
      n = this.value("minute") === min ? this.value("n") : 0;
    check(n < 45, 429);
    this.set("minute", min);
    this.set("n", n + 1);
  }
  charge(now, op) {
    check(op === "A" || op === "B");
    const day = new Date(now).toISOString().slice(0, 10);
    this.run(
      "INSERT INTO usage(day," +
        op +
        ") VALUES (?,1) ON CONFLICT(day) DO UPDATE SET " +
        op +
        "=" +
        op +
        "+1",
      day,
    );
  }
  // Transaction is synchronous. Never hold it open while waiting on R2.
  reserve(method, id, size, now = Date.now()) {
    return this.storage.transactionSync(() => {
      this.rate(now);
      if (method === "init") {
        check(
          this.value("ready") === undefined &&
            !this.one("SELECT id FROM objects LIMIT 1") &&
            !this.one("SELECT day FROM usage LIMIT 1"),
          409,
        );
        this.set("ready", -1);
        // Reserve both the empty-bucket check and permanent zero-byte marker.
        this.charge(now, "A");
        this.charge(now, "A");
        return;
      }
      const u = this.status(now);
      if (method === "status")
        return {
          ...u,
          items: this.run(
            "SELECT * FROM objects WHERE id>? ORDER BY id LIMIT 200",
            id,
          ),
        };
      check(validHash(id), 400);
      const f = this.file(id);
      if (method === "PUT") {
        if (f?.state === "ready") {
          check(f.size === size, 409);
          return "duplicate";
        }
        check(!f, 409);
        check(canSave(u, size), 507);
        this.charge(now, "A");
        this.set("bytes", u.bytes + size);
        this.run("INSERT INTO objects VALUES (?,?,'pending',?)", id, size, now);
      } else {
        check(f, 404);
        check(f.state === "ready", 409);
        if (method === "GET") {
          check(mayOperate(u.rollingB, "B"), 429);
          this.charge(now, "B");
        } else {
          check(method === "DELETE", 405);
          this.run(
            "UPDATE objects SET state='deleting', changed=? WHERE id=?",
            now,
            id,
          );
        }
      }
    });
  }
  finish(method, id) {
    this.storage.transactionSync(() => {
      if (method === "init") {
        check(this.value("ready") === -1);
        this.set("bytes", 0);
        this.set("ready", 1);
        return;
      }
      const f = this.file(id);
      if (method === "PUT") {
        check(f?.state === "pending");
        this.run("UPDATE objects SET state='ready' WHERE id=?", id);
      } else {
        check(method === "DELETE" && f?.state === "deleting");
        const u = this.status(Date.now());
        this.run("DELETE FROM objects WHERE id=?", id);
        this.set("bytes", u.bytes - f.size);
      }
    });
  }
}
