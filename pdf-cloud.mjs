import { PDF_ORIGIN } from "./r2-config.mjs";
import { pdfToken } from "./cloud.mjs?v=16";
import { hash, cache, CACHE_MAX } from "./pdf-cache.mjs";
import {
  validHash,
  validUsage,
  canSave,
  mayOperate,
  FREE,
  LIMITS,
  warnings,
} from "./r2-policy.mjs";
const fmt = (n) => n.toLocaleString("ja-JP");
const unit = (n) =>
  n >= 1e9
    ? (n / 1e9).toFixed(3) + " GB"
    : n >= 1e6
      ? (n / 1e6).toFixed(2) + " MB"
      : fmt(n) + " B";
const $ = (id) => document.getElementById(id);
const messages = {
  401: "再ログインしてください",
  403: "アクセスが拒否されました",
  404: "原本が見つかりません。教材から同じPDFを再登録してください",
  409: "保存・削除の確認中です",
  413: "PDF上限は50 MiBです",
  429: "操作回数制限に達しました",
  507: "保存上限に達しました",
};
const configured = /^https:\/\/bookkeeping-lab\.[a-z0-9-]+\.workers\.dev$/.test(
  PDF_ORIGIN,
);
export async function request(
  path,
  method = "GET",
  body,
  token = pdfToken,
  origin = PDF_ORIGIN,
) {
  if (!/^https:\/\/bookkeeping-lab\.[a-z0-9-]+\.workers\.dev$/.test(origin))
    throw Error("R2未接続");
  for (const refresh of [false, true]) {
    const headers = { Authorization: "Bearer " + (await token(refresh)) };
    if (body)
      Object.assign(headers, {
        "Content-Type": "application/pdf",
        "X-PDF-Size": String(body.size),
      });
    const r = await fetch(origin + path, {
      method,
      headers,
      body,
      cache: "no-store",
      redirect: "error",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      signal: AbortSignal.timeout(
        method === "GET" && path.startsWith("/status") ? 15000 : 180000,
      ),
    });
    if (r.status === 401 && !refresh) continue;
    if (!r.ok)
      throw Error(messages[r.status] || "R2の使用状況を確認できません");
    return r;
  }
}
export function storageUI({
  logged,
  problems,
  materials,
  escape,
  toast,
  dataSize,
  remoteSize,
  localFile,
  clearLocal,
  sync,
}) {
  let u = null,
    problem = "",
    checked = "",
    ascending = false,
    inventory = new Map(),
    busy = false,
    seq = 0;
  const enabled = () => configured && logged() && navigator.onLine;
  const state = () =>
    !configured
      ? "R2未接続"
      : !logged()
        ? "本人ログイン待ち"
        : !navigator.onLine
          ? "オフライン"
          : problem || (!u ? "接続確認中" : "R2接続済み");
  const safe = () => enabled() && u && !problem;
  const warn = () =>
    safe() ? warnings(u) : [state() + " ・ クラウドへの新規保存停止中"];
  const banner = () => {
    const el = $("pdfAlert");
    if (!el) return;
    const notes = warn();
    el.hidden = !notes.length;
    el.textContent =
      notes.join(" ／ ") +
      (!configured
        ? "。PDFは端末の一時保存のみです。原本を保管してください。"
        : "");
  };
  async function refresh() {
    const nonce = ++seq;
    if (!enabled()) {
      u = null;
      problem = "";
      inventory.clear();
      banner();
      await panel();
      return;
    }
    try {
      let after = "",
        page;
      const map = new Map();
      do {
        page = await (
          await request("/status" + (after ? "?after=" + after : ""))
        ).json();
        if (!validUsage(page) || !Array.isArray(page.items))
          throw Error("使用量が不明です");
        for (const x of page.items) {
          if (
            !validHash(x.id) ||
            x.id <= after ||
            !Number.isSafeInteger(x.size) ||
            x.size < 1
          )
            throw Error("一覧の取得に失敗しました");
          map.set(x.id, x);
          after = x.id;
        }
      } while (page.items.length === 200);
      if (nonce !== seq) return;
      if (
        map.size !== page.count + page.pending ||
        Array.from(map.values()).reduce((n, x) => n + x.size, 0) !== page.bytes
      )
        throw Error("容量を再確認してください");
      inventory = map;
      u = page;
      problem = "";
      checked = new Date().toLocaleString("ja-JP");
    } catch (e) {
      if (nonce !== seq) return;
      u = null;
      problem = e.message;
      inventory.clear();
    }
    banner();
    await panel();
    return safe() ? u : null;
  }
  async function put(file) {
    if (
      !validHash(file.id) ||
      file.blob.size > LIMITS.maxFileBytes ||
      (await hash(await file.blob.arrayBuffer())) !== file.id
    )
      throw Error("PDF識別子またはサイズが一致しません");
    if (!(await refresh())) throw Error(state());
    const prior = inventory.get(file.id);
    if (prior?.state === "ready") return "R2保存済み";
    if (!canSave(u, file.blob.size)) throw Error("新規保存の制限に達しました");
    try {
      await request("/pdf/" + file.id, "PUT", file.blob);
    } finally {
      await refresh();
    }
    return "R2に保存しました";
  }
  async function get(id, name) {
    if (!enabled() || !validHash(id)) return;
    if (!(await refresh()))
      throw Error(state() + "。再接続するか原本を再選択してください");
    if (!mayOperate(u.rollingB, "B")) throw Error(messages[429]);
    if (!inventory.has(id)) return;
    let buf;
    try {
      buf = await (await request("/pdf/" + id)).arrayBuffer();
    } finally {
      refresh();
    }
    if (buf.byteLength > LIMITS.maxFileBytes || (await hash(buf)) !== id)
      throw Error("原本の照合に失敗しました");
    if (!logged()) return;
    if (!(await cache("put", { id, name, buffer: buf }).catch(() => false)))
      toast("キャッシュできないため今回のみ表示します");
    return { id, name, blob: new Blob([buf], { type: "application/pdf" }) };
  }
  async function panel() {
    const el = $("pdfStorage");
    if (!el) return;
    const cached = await cache().catch(() => null),
      total = cached?.reduce((n, x) => n + x.size, 0);
    const files = new Map(materials().map((x) => [x.fileId, x]));
    for (const x of cached || [])
      if (!files.has(x.id))
        files.set(x.id, { fileId: x.id, name: x.name, size: x.size });
    for (const x of inventory.values())
      if (!files.has(x.id))
        files.set(x.id, {
          fileId: x.id,
          name: "登録なし ・ " + x.id.slice(0, 12),
        });
    const size = (x) =>
      inventory.get(x.fileId)?.size ||
      x.size ||
      cached?.find((y) => y.id === x.fileId)?.size ||
      0;
    const ready = safe();
    const stats = ready
      ? `<strong>${unit(u.bytes)} <small> / 8 GB</small></strong>
  <progress value="${u.bytes}" max="8000000000"></progress>
  <p>保存可能 ${unit(Math.max(0, LIMITS.maxBytes - u.bytes))} ・ 保存済み ${u.count} 件</p>
  <p>無料枠 10 GB-month ・ 現在量との差 ${unit(Math.max(0, FREE.bytes - u.bytes))}</p>
  <p>${escape(u.month)}（UTC）・ 操作予約を含む</p>
  ${["A", "B"].map((k) => `<div>Class ${k}　${fmt(u[k])} 回 ／ 無料残り ${fmt(Math.max(0, FREE[k] - u[k]))} 回<br><small>直近33日 ${fmt(u["rolling" + k])} ／ ${fmt(LIMITS["max" + k])} 回で停止</small></div>`).join("")}
  <p>月額目安 ${u.bytes <= FREE.bytes && u.rollingA <= FREE.A && u.rollingB <= FREE.B ? "$0" : "要確認"}（この台帳の範囲のみ）</p>`
      : "<p>使用量・残量・件数・月間操作数・月額は未確認です。安全上限 8 GB ／ 無料枠 10 GB-month</p>";
    el.innerHTML = `<small class="kicker">PDF STORAGE</small><h2>クラウドストレージ管理</h2>
  <div class="row between"><b>${escape(state())}</b><button id="refreshStorage" ${enabled() ? "" : "disabled"}>再確認</button></div>
  <p class="notice">${escape(warn().join(" ／ ") || "容量・操作数ともに正常です")}</p>${stats}
  <p class="muted">最終確認　${checked || "未確認"}<br>他のバケットや直接操作は集計外です。請求額はCloudflareで確認してください。</p>
  <h3>端末内キャッシュ</h3><div class="row between"><span>${cached ? unit(total) : "取得失敗"} / ${unit(CACHE_MAX)}</span><button id="clearCache">キャッシュを消去</button></div>
  <p class="muted">7日間未使用または容量超過で古いものから整理します。同期対象 ${unit(dataSize())} / 3 MiB<br>Firebase最終同期時 ${remoteSize() === null ? "未確認" : unit(remoteSize())}</p>
  <div class="row between"><h3>PDF一覧</h3><button id="sortStorage">容量${ascending ? "が小さい順" : "が大きい順"} ⇅</button></div>
  ${
    [...files.values()]
      .sort((a, b) => (ascending ? 1 : -1) * (size(a) - size(b)))
      .map((x) => {
        const id = x.fileId,
          remote = inventory.get(id),
          here = cached?.some((c) => c.id === id);
        return `<div class="item"><b>${escape(x.name)}</b><p>${size(x) ? unit(size(x)) : "容量不明"} ・ ${remote ? (remote.state === "ready" ? "R2保存済み" : "予約中") : ready ? "R2未保存" : "R2未確認"}${here ? " ・ 端末内あり" : ""}</p>
   ${ready && remote?.state === "ready" ? `<button data-erase="${escape(id)}">クラウド原本を削除</button>` : ready && !remote && validHash(id) ? `<button data-savepdf="${escape(id)}">端末からR2へ保存</button>` : ""}</div>`;
      })
      .join("") || '<p class="muted">登録されたPDFはありません</p>'
  }`;
  }
  async function action(b) {
    if (busy) return;
    busy = true;
    try {
      if (b.id === "refreshStorage") await refresh();
      if (b.id === "sortStorage") {
        ascending = !ascending;
        await panel();
      }
      if (
        b.id === "clearCache" &&
        confirm(
          "この端末のPDFキャッシュだけを消去します。R2未保存分は再選択が必要です。学習記録・クラウド原本・旧保存分は残ります。",
        )
      ) {
        await cache("clear");
        clearLocal();
        await panel();
        toast("キャッシュを消去しました");
      }
      if (b.dataset.savepdf) {
        const file = await localFile(b.dataset.savepdf);
        if (!file) throw Error("教材から同じPDFを再選択してください");
        toast(await put(file));
      }
      if (b.dataset.erase) {
        const id = b.dataset.erase;
        if (!validHash(id) || !(await sync()) || !(await refresh()))
          throw Error("同期と接続の確認後に再試行してください");
        const links = problems().filter(
          (p) => p.fileId === id || p.answerFileId === id,
        );
        const name = materials().find((x) => x.fileId === id)?.name || id;
        if (
          !confirm(
            `「${name}」のクラウド原本を全端末から削除しますか？\n関連問題 ${links.length} 件\n${links.map((p) => p.title).join("\n")}\n別端末の未同期分は含みません。教材登録・キャッシュ・記録は残ります。`,
          )
        )
          return;
        if (
          links.length &&
          !confirm(
            "関連問題のPDFを再び共有するには原本の再登録が必要です。削除を確定しますか？",
          )
        )
          return;
        try {
          await request("/pdf/" + id, "DELETE");
          toast("クラウド原本を削除しました");
        } finally {
          await refresh();
        }
      }
    } finally {
      busy = false;
    }
  }
  return {
    get,
    put,
    refresh,
    panel,
    banner,
    enabled,
    action,
    known: (id) => safe() && inventory.get(id)?.state === "ready",
    checked: () => !!safe(),
  };
}
