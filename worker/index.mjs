import { authorized } from "./auth.mjs";
import { Ledger, check } from "./ledger.mjs";
import { LIMITS, validHash } from "../r2-policy.mjs";

const origin = "https://42dkp7m842-ui.github.io";
const headers = {
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Headers": "Authorization, Content-Type, X-PDF-Size",
  "Access-Control-Allow-Methods": "GET, PUT, DELETE, OPTIONS",
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
  Vary: "Origin",
};
function reply(status, body = null, type = "application/json") {
  return new Response(body, {
    status,
    headers: { ...headers, "Content-Type": type },
  });
}
const failure = (e) =>
  reply(
    [400, 401, 403, 404, 405, 409, 413, 415, 429, 507].includes(e.status)
      ? e.status
      : 503,
  );
export default {
  async fetch(req, env) {
    try {
      // A direct visit to the deployment only identifies the endpoint.
      // No authentication, storage operations or account information here.
      const url = new URL(req.url);
      if (req.method === "GET" && url.pathname === "/" && !url.search &&
          /^https:\/\/bookkeeping-lab\.[a-z0-9-]+\.workers\.dev$/.test(url.origin)) {
        return new Response(`簿記論演習ツール｜PDF接続先

Worker が起動しています。以下の URL をコピーしてください。

${url.origin}

R2 と本人認証の確認は、アプリの「クラウドストレージ管理」で行います。
この画面では PDF を表示できません。`, {
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
            "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
          },
        });
      }
      check(req.headers.get("Origin") === origin, 403);
      if (req.method === "OPTIONS") return reply(204);
      check(
        (
          await env.AUTH_RATE.limit({
            key: req.headers.get("CF-Connecting-IP") || "missing",
          })
        ).success,
        429,
      );
      check(
        await authorized(req.headers.get("Authorization"), env.OWNER_UID_SHA256),
        401,
      );
      const account = env.ACCOUNT.get(
        env.ACCOUNT.idFromName("learning-account-v1"),
      );
      // Do not pass the Firebase credential into storage.
      if (req.method === "PUT" && req.headers.has("Content-Length"))
        check(
          Number(req.headers.get("X-PDF-Size")) ===
            Number(req.headers.get("Content-Length")),
          413,
        );
      const copy = new Request(req);
      copy.headers.delete("Authorization");
      return await account.fetch(copy);
    } catch (e) {
      return failure(e);
    }
  },
};

export class Account {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.db = new Ledger(ctx.storage);
  }
  async fetch(req) {
    try {
      const url = new URL(req.url),
        r2 = this.env.PDF,
        db = this.db;
      if (url.pathname === "/status" && req.method === "GET") {
        const cursor = url.searchParams.get("after") || "";
        check(!cursor || validHash(cursor), 400);
        if (db.value("ready") === undefined) {
          db.reserve("init");
          await this.ctx.storage.sync();
          const first = await r2.list({ limit: 1 });
          check(!first.objects.length && !first.truncated);
          // Never reconstruct an empty ledger after losing the original, even
          // if every PDF has been deleted. The marker is outside /pdf/.
          const marker = await r2.put("_ledger-v1", new Uint8Array(0), {
            onlyIf: { etagDoesNotMatch: "*" },
            storageClass: "Standard",
          });
          check(marker?.size === 0);
          db.finish("init");
        }
        return reply(200, JSON.stringify(db.reserve("status", cursor)));
      }
      const id = /^\/pdf\/([0-9a-f]{64})$/.exec(url.pathname)?.[1];
      check(id, 404);
      const key = "pdf/" + id,
        method = req.method;
      check(["GET", "PUT", "DELETE"].includes(method), 405);
      const size = Number(req.headers.get("X-PDF-Size"));
      if (method === "PUT") {
        check(
          req.body &&
            req.headers.get("content-type") === "application/pdf" &&
            !req.headers.has("content-encoding"),
          415,
        );
        check(
          Number.isSafeInteger(size) &&
            size >= 5 &&
            size <= LIMITS.maxFileBytes,
          413,
        );
        // Validate header before reservation. R2 verifies the entire SHA-256 on write.
        const first = req.body.getReader({ mode: "byob" });
        const prefix = new Uint8Array(5);
        let got = 0;
        while (got < 5) {
          const chunk = await first.read(new Uint8Array(5 - got));
          check(!chunk.done, 415);
          prefix.set(chunk.value, got);
          got += chunk.value.length;
        }
        first.releaseLock();
        check(new TextDecoder().decode(prefix) === "%PDF-", 415);
        if (db.reserve(method, id, size) === "duplicate") return reply(204);
        await this.ctx.storage.sync();
        const { readable, writable } = new FixedLengthStream(size);
        const pump = (async () => {
          const writer = writable.getWriter();
          try {
            await writer.write(prefix);
          } finally {
            writer.releaseLock();
          }
          await req.body.pipeTo(writable);
        })();
        const [saved] = await Promise.all([
          r2.put(key, readable, {
            sha256: id,
            httpMetadata: { contentType: "application/pdf" },
            storageClass: "Standard",
          }),
          pump,
        ]);
        check(saved?.size === size);
        db.finish(method, id);
        return reply(201);
      }
      db.reserve(method, id);
      await this.ctx.storage.sync();
      if (method === "DELETE") {
        await r2.delete(key);
        db.finish(method, id);
        return reply(204);
      }
      const obj = await r2.get(key);
      check(obj, 404);
      return reply(200, obj.body, "application/pdf");
    } catch (e) {
      return failure(e);
    }
  }
}
