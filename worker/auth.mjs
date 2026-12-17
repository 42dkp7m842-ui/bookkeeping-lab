const PROJECT = "learning-lab-sync";
const GOOGLE =
  "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
const bytes = (s) =>
  Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) =>
    c.charCodeAt(0),
  );
const decode = (s) => JSON.parse(new TextDecoder().decode(bytes(s)));
let keys,
  expiry = 0,
  loading;
async function googleKeys() {
  if (Date.now() < expiry) return keys;
  if (!loading)
    loading = fetch(GOOGLE, { redirect: "manual" })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const ttl = Number(
          /max-age=(\d+)/i.exec(r.headers.get("cache-control"))?.[1] || 0,
        );
        keys = (await r.json()).keys;
        expiry =
          Date.now() +
          1000 * Math.max(0, ttl - Number(r.headers.get("age") || 0));
        return keys;
      })
      .finally(() => {
        loading = null;
      });
  return loading;
}
export async function authorized(
  header,
  owner,
  getKeys = googleKeys,
  now = Math.floor(Date.now() / 1000),
) {
  try {
    if (
      !owner ||
      !header ||
      header.length > 8192 ||
      !/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/.test(header)
    )
      return false;
    const [h, p, s] = header.slice(7).split("."),
      head = decode(h),
      claims = decode(p);
    if (
      head.alg !== "RS256" ||
      !head.kid ||
      claims.aud !== PROJECT ||
      claims.iss !== "https://securetoken.google.com/" + PROJECT ||
      typeof claims.sub !== "string" ||
      !claims.sub || claims.sub.length > 128 ||
      btoa(String.fromCharCode(...new Uint8Array(
        await crypto.subtle.digest("SHA-256", new TextEncoder().encode(claims.sub)),
      ))) !== owner ||
      claims.firebase?.tenant ||
      !["iat", "auth_time", "exp"].every(
        (k) => Number.isSafeInteger(claims[k]) && claims[k] > 0,
      ) ||
      claims.iat > now ||
      claims.auth_time > now ||
      claims.exp <= now ||
      claims.exp - claims.iat > 3600
    )
      return false;
    const key = (await getKeys()).find(
      (k) => k.kid === head.kid && k.kty === "RSA" && k.alg === "RS256",
    );
    if (!key) return false;
    const pub = await crypto.subtle.importKey(
      "jwk",
      key,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["verify"],
    );
    return await crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5",
      pub,
      bytes(s),
      new TextEncoder().encode(h + "." + p),
    );
  } catch {
    return false;
  }
}
