// Admin UI: sign-in, schema-driven editor, order inbox, price import.
import { SCHEMA } from "./schema.js";
import { uploadFile, signIn } from "./data.js";
import { esc, color } from "./render.js";

export function toast(msg, bad = false) {
  const t = document.createElement("div"); t.className = "toast" + (bad ? " bad" : ""); t.textContent = msg; t.setAttribute("role", "status");
  t.style.bottom = (84 + document.querySelectorAll('.toast').length * 62) + 'px'; document.body.appendChild(t); setTimeout(() => t.remove(), bad ? 6000 : 2800);
}
const dlg = (id) => document.getElementById(id);

export function openLogin() {
  return new Promise(resolve => {
    const d = dlg("login-dialog");
    d.innerHTML = `<form class="dlg-form" method="dialog"><h3>Admin sign-in</h3>
      <label>Email<input type="email" name="email" required autocomplete="username"></label>
      <label>Password<input type="password" name="password" required autocomplete="current-password"></label>
      <p class="err" id="login-err" role="alert"></p>
      <div class="row"><button type="button" class="btn ghost" data-cancel>Cancel</button><button class="btn primary" type="submit">Sign in</button></div></form>`;
    const f = d.querySelector("form"); let done = false;
    const finish = (v) => { if (done) return; done = true; d.close(); resolve(v); };
    d.querySelector("[data-cancel]").onclick = () => finish(null);
    d.addEventListener("close", () => finish(null), { once: true });
    f.onsubmit = async (e) => { e.preventDefault(); const b = f.querySelector("[type=submit]"); b.disabled = true; b.textContent = "Signing in…";
      try { finish(await signIn(f.email.value.trim(), f.password.value)); }
      catch (err) { d.querySelector("#login-err").textContent = err.message; b.disabled = false; b.textContent = "Sign in"; } };
    d.showModal(); f.email.focus();
  });
}

const fld = (f, v, lists) => {
  const id = "f_" + f.k, L = (inner) => `<div class="field" data-k="${f.k}" data-type="${f.type}"><label for="${id}">${esc(f.label)}</label>${inner}</div>`;
  switch (f.type) {
    case "textarea": return L(`<textarea id="${id}" rows="${f.rows || 3}">${esc(v || "")}</textarea>`);
    case "lines": return L(`<textarea id="${id}" rows="${f.rows || 4}">${esc((v || []).join("\n"))}</textarea>`);
    case "tags": return L(`<input id="${id}" value="${esc((v || []).join(", "))}">`);
    case "bool": return `<div class="field check" data-k="${f.k}" data-type="bool"><label><input type="checkbox" ${v ? "checked" : ""}> ${esc(f.label)}</label></div>`;
    case "select": return L(`<select id="${id}">${f.options.map(o => `<option ${o === (v || f.options[0]) ? "selected" : ""}>${esc(o)}</option>`).join("")}</select>`);
    case "color": return L(`<input id="${id}" type="color" value="${color(v)}" class="clr">`);
    case "image": return L(`<div class="up"><input id="${id}" value="${esc(v || "")}" placeholder="Paste a link, or upload">
        <label class="btn ghost sm">Upload<input type="file" hidden accept="image/*"></label></div><img class="prev" src="${esc(v || "")}" alt="" ${v ? "" : "hidden"}><small class="ust"></small>`);
    default: return L(`<input id="${id}" value="${esc(v || "")}" ${f.req ? "required" : ""} ${f.list ? `list="dl_${f.list}"` : ""}>${f.list ? `<datalist id="dl_${f.list}">${(lists?.[f.list] || []).map(o => `<option value="${esc(o)}">`).join("")}</datalist>` : ""}`);
  }
};

export function openEditor(kind, data = {}, isNew = false, lists = {}) {
  const S = SCHEMA[kind];
  return new Promise(resolve => {
    const d = dlg("editor-dialog");
    d.innerHTML = `<form class="dlg-form editor" method="dialog"><div class="ed-head"><h3>${isNew ? "Add" : "Edit"} ${esc(S.label.toLowerCase())}</h3><button type="button" class="x" data-cancel aria-label="Close">×</button></div>
      <div class="ed-body">${S.fields.map(f => fld(f, data[f.k], lists)).join("")}</div>
      <p class="err" id="ed-err" role="alert"></p>
      <div class="row"><button type="button" class="btn ghost" data-cancel>Cancel</button><button class="btn primary" type="submit">Save</button></div></form>`;
    const f = d.querySelector("form"); let done = false;
    const finish = (v) => { if (done) return; done = true; d.close(); resolve(v); };
    d.addEventListener("close", () => finish(null), { once: true });
    f.addEventListener("click", (e) => { if (e.target.closest("[data-cancel]")) finish(null); });
    f.addEventListener("input", (e) => { const fd = e.target.closest('.field[data-type="image"]'); if (fd) { const p = fd.querySelector(".prev"); p.src = e.target.value; p.hidden = !e.target.value; } });
    f.addEventListener("change", async (e) => {
      const inp = e.target; if (inp.type !== "file" || !inp.files.length) return;
      const field = inp.closest(".field"), st = field.querySelector(".ust"); st.textContent = "Uploading…";
      try { const t = field.querySelector(".up > input"); t.value = await uploadFile(inp.files[0]); t.dispatchEvent(new Event("input", { bubbles: true })); }
      catch (err) { toast("Upload failed: " + err.message, true); }
      inp.value = ""; st.textContent = "";
    });
    f.onsubmit = (e) => {
      e.preventDefault(); const out = {};
      for (const fd of f.querySelectorAll(".field")) {
        const k = fd.dataset.k, t = fd.dataset.type, first = fd.querySelector("input,textarea,select");
        out[k] = t === "bool" ? first.checked : t === "lines" ? first.value.split("\n").map(s => s.trim()).filter(Boolean)
          : t === "tags" ? first.value.split(",").map(s => s.trim()).filter(Boolean) : first.value.trim();
      }
      finish({ ...data, ...out });
    };
    d.showModal();
  });
}

// ── orders inbox ──
export function openInbox(list, { onStatus, onDelete }) {
  const d = dlg("inbox-dialog");
  const when = (t) => new Date(t).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
  const draw = () => {
    d.innerHTML = `<div class="dlg-form editor inbox"><div class="ed-head"><h3>Orders and requests (${list.length})</h3><button class="x" data-cancel aria-label="Close">×</button></div>
      <div class="ed-body">${list.length ? list.map(r => `<article class="req st-${esc(r.status)}" data-id="${r.id}">
        <div class="req-top"><b>${esc(r.name)}</b><span class="muted">${esc(when(r.created_at))}</span>
          <select data-status>${["new", "in progress", "done"].map(s => `<option ${r.status === s ? "selected" : ""}>${s}</option>`).join("")}</select></div>
        <p class="req-meta">${[r.game, r.discord && "Discord: " + r.discord, r.total ? "$" + r.total : ""].filter(Boolean).map(x => `<span>${esc(x)}</span>`).join("")}</p>
        ${(r.items || []).length ? `<ul class="req-items">${r.items.map(i => `<li>${esc(i.title)} ×${esc(i.qty)} <span class="muted">${i.price ? "$" + esc(i.price) : "quote"}</span></li>`).join("")}</ul>` : ""}
        ${r.message ? `<p class="req-msg">${esc(r.message)}</p>` : ""}
        <p class="req-act">${r.email ? `<a class="btn primary sm" href="mailto:${esc(r.email)}">Reply by email</a>` : ""}<button class="btn ghost sm danger-b" data-del>Delete</button></p></article>`).join("")
        : `<p class="muted">No orders yet. They appear here when someone sends one.</p>`}</div></div>`;
  };
  draw();
  d.onclick = async (e) => {
    if (e.target.closest("[data-cancel]") || e.target === d) return d.close();
    const del = e.target.closest("[data-del]"); if (!del) return;
    const id = del.closest(".req").dataset.id; if (!confirm("Delete this order?")) return;
    try { await onDelete(id); list.splice(list.findIndex(r => r.id === id), 1); draw(); } catch (err) { toast(err.message, true); }
  };
  d.onchange = async (e) => {
    if (!e.target.matches("[data-status]")) return; const art = e.target.closest(".req"), r = list.find(x => x.id === art.dataset.id);
    try { await onStatus(r.id, e.target.value); r.status = e.target.value; art.className = "req st-" + r.status; } catch (err) { toast(err.message, true); }
  };
  d.showModal();
}

// ── price import: paste rows copied from Excel / Google Sheets (or CSV text) ──
function parseTable(text) {
  const delim = text.includes("\t") ? "\t" : ",", rows = []; let row = [], cur = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"' && !cur) q = true;
    else if (c === delim) { row.push(cur); cur = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cur); cur = ""; if (row.some(x => x.trim())) rows.push(row); row = []; }
    else cur += c;
  }
  row.push(cur); if (row.some(x => x.trim())) rows.push(row);
  return rows;
}
export function rowsToServices(text) {
  const t = parseTable(text); if (!t.length) return [];
  const head = t[0].map(h => h.trim().toLowerCase());
  const hasHead = head.some(h => ["category", "service", "title", "price", "eta"].some(k => h.startsWith(k)));
  const idx = (names, dflt) => { const i = head.findIndex(h => names.some(n => h.startsWith(n))); return hasHead ? i : dflt; };
  const ix = { category: idx(["category"], 0), title: idx(["service", "title", "name"], 1), price: idx(["price"], 2), eta: idx(["eta", "time"], 3), notes: idx(["notes", "note", "description"], 4) };
  return t.slice(hasHead ? 1 : 0).map(r => {
    const g = (k) => ix[k] >= 0 ? (r[ix[k]] || "").trim() : "";
    const raw = g("price").replace(/^\$/, "").replace(/\s*(usd)?$/i, ""), n = parseFloat(raw.replace(",", "."));
    return { category: g("category") || "Other", title: g("title"), price: /^[\d.,]+$/.test(raw) && isFinite(n) ? String(n) : "", unit: "", eta: g("eta"), notes: g("notes"), includes: [], badge: "", hot: false };
  }).filter(s => s.title);
}
export function openImport(gameName) {
  return new Promise(resolve => {
    const d = dlg("editor-dialog");
    d.innerHTML = `<form class="dlg-form editor" method="dialog"><div class="ed-head"><h3>Import prices for ${esc(gameName)}</h3><button type="button" class="x" data-cancel aria-label="Close">×</button></div>
      <div class="ed-body"><p class="muted">In Excel or Google Sheets, select your rows and copy them, then paste below. Columns, in order: <b>Category, Service, Price, ETA, Notes</b>. A header row is optional. Leave Price empty (or write Quote) for custom quotes. New rows are added after your current services.</p>
      <textarea id="imp-text" rows="10" placeholder="Category&#9;Service&#9;Price&#9;ETA&#9;Notes"></textarea><p id="imp-sum" class="muted"></p></div>
      <p class="err" id="ed-err"></p><div class="row"><button type="button" class="btn ghost" data-cancel>Cancel</button><button class="btn primary" type="submit">Import</button></div></form>`;
    const f = d.querySelector("form"); let done = false, rows = [];
    const finish = (v) => { if (done) return; done = true; d.close(); resolve(v); };
    d.addEventListener("close", () => finish(null), { once: true });
    f.addEventListener("click", (e) => { if (e.target.closest("[data-cancel]")) finish(null); });
    f.querySelector("#imp-text").addEventListener("input", (e) => { rows = rowsToServices(e.target.value);
      f.querySelector("#imp-sum").textContent = rows.length ? `${rows.length} services in ${new Set(rows.map(r => r.category)).size} categories, ready to import.` : ""; });
    f.onsubmit = (e) => { e.preventDefault(); if (!rows.length) return void (f.querySelector("#ed-err").textContent = "Paste at least one row first."); finish(rows); };
    d.showModal();
  });
}
