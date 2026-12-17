import { Miniflare, Response } from "miniflare";
import { generateKeyPairSync, sign, createHash } from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";
const { privateKey, publicKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
});
const key = {
  ...publicKey.export({ format: "jwk" }),
  alg: "RS256",
  kid: "local",
};
const time = Math.floor(Date.now() / 1000),
  project = "learning-lab-sync";
function token(changes = {}) {
  const payload = {
    iss: "https://securetoken.google.com/" + project,
    aud: project,
    iat: time,
    exp: time + 3600,
    auth_time: time,
    sub: "tester",
    ...changes,
  };
  const raw = [{ alg: "RS256", kid: "local" }, payload]
    .map((v) => Buffer.from(JSON.stringify(v)).toString("base64url"))
    .join(".");
  return (
    "Bearer " +
    raw +
    "." +
    sign("sha256", Buffer.from(raw), privateKey).toString("base64url")
  );
}
const auth = token(),
  origin = "https://42dkp7m842-ui.github.io";
const pdf = Buffer.from("%PDF-1.7\nlocal fixture\n%%EOF");
const hash = (data) => createHash("sha256").update(data).digest("hex");
const path = "/pdf/" + hash(pdf);
test("Local Worker + SQLite Durable Object + R2, no live credentials", async (t) => {
  const mf = new Miniflare({
    modules: true,
    scriptPath: fileURLToPath(new URL("index.mjs", import.meta.url)),
    compatibilityDate: "2026-04-01",
    bindings: { INIT_EMPTY: "yes", OWNER_UID: "tester" },
    r2Buckets: ["PDF"],
    durableObjects: { ACCOUNT: { className: "Account", useSQLite: true } },
    ratelimits: {
      AUTH_RATE: { namespace_id: "824319", simple: { limit: 60, period: 60 } },
    },
    outboundService: async (req) => {
      assert.match(
        req.url,
        /^https:\/\/www.googleapis.com\/service_accounts\/v1\/jwk\//,
      );
      return Response.json(
        { keys: [key] },
        { headers: { "Cache-Control": "max-age=120" } },
      );
    },
  });
  t.after(() => mf.dispose());
  const call = (route = "/status", method = "GET", body, extra = {}) =>
    mf.dispatchFetch("https://local.test" + route, {
      method,
      body,
      headers: {
        origin,
        authorization: auth,
        ...(body
          ? {
              "content-type": "application/pdf",
              "x-pdf-size": String(body.length),
            }
          : {}),
        ...extra,
      },
    });
  for (const bad of [
    "",
    token({ sub: "stranger" }),
    token({ exp: time - 1 }),
    token({ aud: "other" }),
    auth.slice(0, -8) + "invalid1",
  ]) {
    assert.equal(
      (await call(path, "GET", undefined, { authorization: bad })).status,
      401,
    );
  }
  assert.equal(
    (await call("/status", "GET", undefined, { origin: "https://bad.invalid" }))
      .status,
    403,
  );
  assert.equal((await call(path, "PUT", pdf)).status, 503);
  const status = async () => {
    const res = await call();
    assert.equal(res.status, 200);
    return res.json();
  };
  assert.equal((await status()).bytes, 0);
  assert.equal((await call(path, "PUT", Buffer.from("wrong"))).status, 415);
  assert.equal(
    (await call(path, "PUT", pdf, { "x-pdf-size": "1" })).status,
    413,
  );
  assert.equal((await call(path, "PUT", pdf)).status, 201);
  assert.equal((await call(path, "PUT", pdf)).status, 204);
  assert.equal(await (await call(path)).text(), pdf.toString());
  const u = await status();
  assert.deepEqual([u.count, u.bytes, u.A, u.B], [1, pdf.length, 2, 1]);
  assert.equal((await call(path, "DELETE")).status, 204);
  assert.equal((await call(path)).status, 404);
  assert.equal((await status()).bytes, 0);
  const badPath = "/pdf/" + "a".repeat(64);
  assert.equal((await call(badPath, "PUT", pdf)).status, 503);
  const after = await status();
  assert.deepEqual(
    [after.count, after.bytes, after.pending, after.A],
    [0, pdf.length, 1, 3],
  );
  assert.equal((await call(badPath)).status, 409);
});
