export const LIMITS = Object.freeze({
  warnBytes: 5e9,
  urgentBytes: 7e9,
  maxBytes: 8e9,
  maxFileBytes: 50 * 1024 * 1024,
  warnA: 100000,
  maxA: 500000,
  warnB: 1000000,
  maxB: 5000000,
});
export function capacityStatus(bytes) {
  if (!Number.isSafeInteger(bytes) || bytes < 0) return "unknown";
  return bytes >= LIMITS.maxBytes
    ? "stop"
    : bytes >= LIMITS.urgentBytes
      ? "urgent"
      : bytes >= LIMITS.warnBytes
        ? "warning"
        : "normal";
}
export function mayUpload(bytes, size) {
  return (
    Number.isSafeInteger(bytes) &&
    bytes >= 0 &&
    Number.isSafeInteger(size) &&
    size > 0 &&
    size <= LIMITS.maxFileBytes &&
    bytes + size <= LIMITS.maxBytes
  );
}
export function mayOperate(count, kind) {
  return (
    Number.isSafeInteger(count) &&
    count >= 0 &&
    (kind === "A"
      ? count < LIMITS.maxA
      : kind === "B"
        ? count < LIMITS.maxB
        : false)
  );
}

export const FREE = Object.freeze({ bytes: 1e10, A: 1e6, B: 1e7 });
export const validHash = (id) =>
  typeof id === "string" && /^[a-f0-9]{64}$/.test(id);
export const validUsage = (u) =>
  !!u &&
  ["bytes", "A", "B", "rollingA", "rollingB", "count"].every(
    (k) => Number.isSafeInteger(u[k]) && u[k] >= 0,
  ) &&
  u.A <= u.rollingA &&
  u.B <= u.rollingB;
export const canSave = (u, n) =>
  validUsage(u) && mayUpload(u.bytes, n) && mayOperate(u.rollingA, "A");
export function warnings(u) {
  if (!validUsage(u)) return ["使用量を取得できないため新規保存を停止中"];
  const out = [],
    s = capacityStatus(u.bytes);
  if (s !== "normal")
    out.push(
      {
        warning: "容量注意（5 GB以上）",
        urgent: "容量警告（7 GB以上）",
        stop: "8 GB到達・新規保存停止",
      }[s],
    );
  for (const k of ["A", "B"])
    if (u["rolling" + k] >= LIMITS["warn" + k])
      out.push(
        "Class " +
          k +
          (mayOperate(u["rolling" + k], k) ? " 操作数注意" : " 操作停止"),
      );
  if (u.pending) out.push("未確定の保存・削除あり。予約容量を含みます");
  return out;
}
