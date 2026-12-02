import * as D from "./data.js";
import * as R from "./render.js";
import { openLogin, openEditor, openInbox, openImport, toast } from "./admin.js";

const $ = (s, r = document) => r.querySelector(s);
let state = { site: null, items: [], source: "seed" };
const view = { cat: "", q: "" };
let requests = [], pendingScroll = null, cart = {};
try { cart = JSON.parse(localStorage.getItem("bt_cart") || "{}"); } catch {}
const saveCart = () => { try { localStorage.setItem("bt_cart", JSON.stringify(cart)); } catch {} };
const ctx = () => ({ admin: D.backendEnabled && D.isSignedIn() && state.source === "db" });
const route = () => { const m = location.hash.match(/^#\/game\/([a-z0-9-]+)/); return m ? { name: "game", slug: m[1] } : { name: "home" }; };
const rowsOf = (kind) => state.items.filter(r => r.kind === kind);
const findRow = (id) => state.items.find(r => r.id === id) || (state.site?.id === id ? state.site : null);
const curGame = () => { const r = route(); return r.name === "game" ? rowsOf("game").find(g => g.data.slug === r.slug && (g.visible || ctx().admin)) : null; };
const curCart = (g) => (cart[g.data.slug] ||= {});
async function guard(fn) { try { await fn(); } catch (e) { toast(e.message || String(e), true); } }

function ingest(rows, source) {
  const sorted = [...rows].sort((a, b) => a.sort_order - b.sort_order);
  state = { source, site: sorted.find(r => r.kind === "profile" || r.kind === "site") || null, items: sorted.filter(r => r.kind !== "profile" && r.kind !== "site") };
}
// The database stores the single site-settings row under kind "site".
async function load() {
  if (D.backendEnabled) {
    try { const rows = await D.loadAll(); if (rows.length) return ingest(rows, "db"); state.source = "empty"; }
    catch (e) { console.warn("Backend unavailable, showing starter content.", e); }
  }
  const seed = await D.loadSeed(); let n = 0;
  ingest(seed.items.map(i => ({ ...i, kind: i.kind === "profile" ? "site" : i.kind, id: "seed-" + n++, visible: true })), D.backendEnabled ? "empty" : "seed");
}

function paint() {
  const c = ctx(), r = route(), s = state.site?.data || {};
  document.body.classList.toggle("is-admin", c.admin);
  document.documentElement.style.setProperty("--site", R.color(s.accent));
  const g = curGame();
  $("#nav").innerHTML = R.renderNav(state, c);
  $("#page").innerHTML = r.name === "home" ? R.renderHome(state, c) : g ? R.renderGame(state, c, g) : R.renderNotFound();
  $("#footer").innerHTML = R.renderFooter(state);
  document.title = (g ? `${g.data.name} boosting · ` : "") + (s.brand || "Boost Team") + (g ? "" : " · Game boosting");
  if (g) { const q = $("#svc-q"); if (q) q.value = view.q; paintList(); paintCart(); }
  paintBar();
  if (c.admin) refreshRequests();
}
function paintList() {
  const g = curGame(); if (!g || !$("#svc-list")) return;
  const all = R.servicesOf(state, g.data.slug, ctx().admin);
  if (view.cat && !R.categoriesOf(all).includes(view.cat)) view.cat = "";
  $("#svc-cats").innerHTML = R.renderCats(R.categoriesOf(all), view.cat);
  $("#svc-list").innerHTML = R.renderLedger(state, ctx(), g, view, curCart(g));
}
function paintCart() {
  const g = curGame(), bar = $("#cart-bar"); if (!g || !bar) return;
  const c = curCart(g); for (const id of Object.keys(c)) if (!R.servicesOf(state, g.data.slug).some(r => r.id === id)) delete c[id];
  const lines = R.cartLines(state, g, c); bar.innerHTML = R.renderCartBar(lines); bar.hidden = !lines.length; saveCart();
}
function paintBar() {
  const bar = $("#admin-bar"), c = ctx(), needImport = D.backendEnabled && D.isSignedIn() && state.source === "empty";
  bar.hidden = !(c.admin || needImport); if (bar.hidden) { bar.innerHTML = ""; return; }
  const n = requests.filter(r => r.status === "new").length;
  bar.innerHTML = needImport
    ? `<span>Signed in as <b>${R.esc(D.getUser()?.email)}</b>. Your database is empty.</span><button class="btn primary sm" data-act="import">Import starter content</button><button class="btn ghost sm" data-act="logout">Sign out</button>`
    : `<span>✎ Editing mode</span><button class="btn primary sm" data-act="inbox">Orders${n ? ` <i class="count">${n}</i>` : ""}</button><button class="btn ghost sm" data-act="logout">Sign out</button>`;
}
async function reload() { await load(); paint(); }
async function refreshRequests() { try { requests = await D.loadRequests(); paintBar(); } catch (e) { console.warn("orders unavailable", e); } }

const nextOrder = (list) => Math.max(-1, ...list.map(r => r.sort_order)) + 1;
const gameServices = (slug) => rowsOf("service").filter(r => r.data.game === slug);
async function renumber(list) { await Promise.all(list.map((r, n) => r.sort_order !== n ? D.updateItem(r.id, { sort_order: n }) : null)); }

async function act(a, el) {
  const id = el.closest("[data-id]")?.dataset.id, g = curGame();
  if (a === "inbox") { await refreshRequests(); return openInbox(requests, { onStatus: async (rid, s) => { await D.updateRequest(rid, { status: s }); paintBar(); }, onDelete: async (rid) => { await D.deleteRequest(rid); requests = requests.filter(r => r.id !== rid); paintBar(); } }); }
  if (a === "logout") { await D.signOut(); await reload(); return toast("Signed out"); }
  if (a === "import") return guard(async () => {
    const seed = await D.loadSeed();
    await D.bulkInsert(seed.items.map(i => ({ kind: i.kind === "profile" ? "site" : i.kind, data: i.data, sort_order: i.sort_order })));
    await reload(); toast("Starter content imported");
  });
  if (a === "order") return openOrder();
  if (a === "edit-site") { const r = state.site; if (!r) return; const d = await openEditor("site", r.data); if (d) await guard(async () => { await D.updateItem(r.id, { data: d }); await reload(); toast("Saved"); }); return; }
  if (a === "add") {
    const kind = el.dataset.kind; let base = {}, lists = {};
    if (kind === "service") { if (!g) return; base = { game: g.data.slug, includes: [] }; lists = { category: R.categoriesOf(R.servicesOf(state, g.data.slug, true)) }; }
    if (kind === "game") base = { status: "Live", accent: "#7fb2ff" };
    const d = await openEditor(kind, base, true, lists); if (!d) return;
    return guard(async () => {
      if (kind === "game") {
        let slug = R.slugify(d.name), n = 2; while (rowsOf("game").some(x => x.data.slug === slug)) slug = R.slugify(d.name) + "-" + n++;
        await D.createItem("game", { ...d, slug }, nextOrder(rowsOf("game"))); await load(); view.cat = ""; view.q = ""; location.hash = "#/game/" + slug; toast("Game added. Add services or import a price list.");
      } else { await D.createItem(kind, d, nextOrder(rowsOf(kind))); await reload(); toast("Added"); }
    });
  }
  if (a === "edit-game" && g) { const d = await openEditor("game", g.data); if (d) await guard(async () => { await D.updateItem(g.id, { data: d }); await reload(); toast("Saved"); }); return; }
  if (a === "hide-game" && g) return guard(async () => { await D.updateItem(g.id, { visible: !g.visible }); await reload(); toast(g.visible ? "Hidden from public" : "Now public"); });
  if (a === "del-game" && g) { if (confirm(`Delete “${g.data.name}” and all its services? This cannot be undone.`)) await guard(async () => { await D.deleteGameServices(g.data.slug); await D.deleteItem(g.id); location.hash = "#/"; await reload(); toast("Game deleted"); }); return; }
  if (a === "import-prices" && g) {
    const rows = await openImport(g.data.name); if (!rows) return;
    return guard(async () => { let n = nextOrder(gameServices(g.data.slug)); await D.bulkInsert(rows.map(d => ({ kind: "service", data: { ...d, game: g.data.slug }, sort_order: n++ }))); await reload(); toast(`${rows.length} services imported`); });
  }
  if (a === "cat-up" || a === "cat-down") return guard(async () => {
    const all = R.servicesOf(state, g.data.slug, true), cats = R.categoriesOf(all), c = el.closest("[data-cat]").dataset.cat, i = cats.indexOf(c), j = a === "cat-up" ? i - 1 : i + 1;
    if (j < 0 || j >= cats.length) return; [cats[i], cats[j]] = [cats[j], cats[i]];
    await renumber(cats.flatMap(k => all.filter(r => (r.data.category || "Other") === k))); await reload();
  });
  const row = findRow(id); if (!row) return;
  if (a === "edit") {
    const lists = row.kind === "service" ? { category: R.categoriesOf(R.servicesOf(state, row.data.game, true)) } : {};
    const d = await openEditor(row.kind, row.data, false, lists); if (d) await guard(async () => { await D.updateItem(row.id, { data: d }); await reload(); toast("Saved"); });
  }
  if (a === "hide") await guard(async () => { await D.updateItem(row.id, { visible: !row.visible }); await reload(); toast(row.visible ? "Hidden from public" : "Now public"); });
  if (a === "del") { if (confirm(`Delete “${row.data.title || row.data.name || row.data.question || row.data.author || "this item"}”? This cannot be undone.`)) await guard(async () => {
    if (row.kind === "game") await D.deleteGameServices(row.data.slug);
    await D.deleteItem(row.id); await reload(); toast("Deleted"); }); }
  if (a === "up" || a === "down") await guard(async () => {
    const list = row.kind === "service" ? gameServices(row.data.game).filter(r => (r.data.category || "Other") === (row.data.category || "Other")) : rowsOf(row.kind);
    const i = list.indexOf(row), j = a === "up" ? i - 1 : i + 1; if (j < 0 || j >= list.length) return;
    const a1 = row.sort_order, b1 = list[j].sort_order;
    if (a1 === b1) { [list[i], list[j]] = [list[j], list[i]]; const base = Math.min(...list.map(r => r.sort_order)); await Promise.all(list.map((r, n) => D.updateItem(r.id, { sort_order: base + n }))); }
    else await Promise.all([D.updateItem(row.id, { sort_order: b1 }), D.updateItem(list[j].id, { sort_order: a1 })]);
    await reload();
  });
}

// ── cart + order ──
function cartAct(kind, sid) {
  const g = curGame(); if (!g) return; const c = curCart(g);
  if (kind === "clear") { cart[g.data.slug] = {}; }
  else if (kind === "add") c[sid] = (c[sid] || 0) + 1;
  else if (kind === "inc") c[sid] = Math.min(99, (c[sid] || 0) + 1);
  else if (kind === "dec") { c[sid] = (c[sid] || 0) - 1; if (c[sid] <= 0) delete c[sid]; }
  paintList(); paintCart();
}
let orderOpen = false;
function openOrder() {
  const g = curGame(); if (!g) return; const d = $("#order-dialog");
  const draw = () => { const lines = R.cartLines(state, g, curCart(g)); if (!lines.length) { d.close(); return; } const keep = d.querySelector("form") ? Object.fromEntries(new FormData(d.querySelector("form"))) : {};
    d.style.setProperty("--acc", R.color(g.data.accent)); d.innerHTML = R.renderOrder(g, lines); for (const [k, v] of Object.entries(keep)) { const i = d.querySelector(`[name=${k}]`); if (i && k !== "website") i.value = v; } };
  d.innerHTML = ""; draw(); orderOpen = true; d.showModal(); d.dataset.game = g.data.slug; d._redraw = draw;
  d.addEventListener("close", () => { orderOpen = false; }, { once: true });
}
document.addEventListener("click", (e) => {
  const d = $("#order-dialog");
  if (d.contains(e.target) || e.target === d) {
    if (e.target.closest("[data-cancel]") || e.target === d) return d.close();
    const cb = e.target.closest("[data-cart]"); if (cb) { const sid = cb.closest("[data-sid]")?.dataset.sid; cartAct(cb.dataset.cart, sid); return d._redraw?.(); }
    if (e.target.closest("[data-copy]")) { const t = $("#order-text"); t.select(); (navigator.clipboard?.writeText(t.value) || Promise.reject()).then(() => toast("Copied"), () => { document.execCommand("copy"); toast("Copied"); }); }
  }
});
document.addEventListener("submit", async (e) => {
  const f = e.target.closest("#order-form"), rf = e.target.closest("#req-form");
  if (f) {
    e.preventDefault(); const g = curGame(), msg = $("#order-msg"); if (!g) return;
    if (f.website.value) return; if (!f.checkValidity()) return f.reportValidity();
    const v = Object.fromEntries(new FormData(f)), lines = R.cartLines(state, g, curCart(g)), sum = R.cartSum(lines), text = R.orderText(g, lines, v);
    const btn = f.querySelector("[type=submit]"); btn.disabled = true; btn.textContent = "Sending…"; let saved = false;
    if (D.backendEnabled) { try { await D.submitRequest({ game: g.data.slug, name: v.name, discord: v.discord, items: lines.map(l => ({ title: l.r.data.title, qty: l.qty, price: l.p })), total: +sum.total.toFixed(2), message: [v.character && "Server / character: " + v.character, v.message].filter(Boolean).join("\n") || null }); saved = true; } catch (err) { console.warn(err); } }
    $("#order-dialog").innerHTML = R.renderOrderDone(state, g, text, saved);
    if (saved) { cart[g.data.slug] = {}; paintList(); paintCart(); }
    return;
  }
  if (rf) {
    e.preventDefault(); const msg = $("#req-msg"), btn = rf.querySelector("[type=submit]"), say = (t, ok) => { msg.textContent = t; msg.className = "err" + (ok ? " ok" : ""); };
    if (rf.website.value) return say("Thanks!", true); if (!rf.checkValidity()) return rf.reportValidity();
    let last = 0; try { last = +localStorage.getItem("bt_last_req") || 0; } catch {}
    if (Date.now() - last < 30000) return say("Please wait a few seconds before sending another request.");
    const v = Object.fromEntries(new FormData(rf)); delete v.website;
    if (!v.discord && !v.email) return say("Add a Discord username or an email so we can reply.");
    if (!D.backendEnabled) return say("Requests aren’t connected yet. Please contact us on Discord.");
    btn.disabled = true; btn.textContent = "Sending…";
    try { await D.submitRequest({ game: v.game || null, name: v.name, discord: v.discord || null, email: v.email || null, items: [], total: 0, message: v.message });
      try { localStorage.setItem("bt_last_req", Date.now()); } catch {} rf.reset(); say("Request sent. We’ll reply on Discord or by email.", true); }
    catch { say("That didn’t go through. Please contact us on Discord instead."); }
    btn.disabled = false; btn.textContent = "Send request";
  }
});

// ── navigation + clicks ──
function scrollToId(id) { const t = document.getElementById(id); if (t) t.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" }); }
document.addEventListener("click", (e) => {
  const t = e.target;
  const a = t.closest("[data-act]"); if (a) { e.stopPropagation(); return void act(a.dataset.act, a); }
  const cb = t.closest("[data-cart]"); if (cb && !$("#order-dialog").contains(cb)) { const sid = cb.closest("[data-id]")?.dataset.id; return cartAct(cb.dataset.cart, sid); }
  const cat = t.closest("[data-cat]"); if (cat && cat.closest("#svc-cats")) { view.cat = cat.dataset.cat; return paintList(), $("#svc-cats").innerHTML = R.renderCats(R.categoriesOf(R.servicesOf(state, curGame().data.slug, ctx().admin)), view.cat); }
  const go = t.closest("[data-go]"); if (go) { document.body.classList.remove("nav-open"); pendingScroll = go.dataset.go; if (route().name === "home") { e.preventDefault(); scrollToId(pendingScroll); pendingScroll = null; } else if (location.hash === "#/" || location.hash === "") { /* hashchange will not fire */ } return; }
  if (t.closest("#admin-link")) { e.preventDefault(); return void startLogin(); }
  if (t.closest("#menu-btn")) return void document.body.classList.toggle("nav-open");
  if (t.closest(".nav a")) document.body.classList.remove("nav-open");
});
document.addEventListener("input", (e) => { if (e.target.id === "svc-q") { view.q = e.target.value; paintList(); } });
window.addEventListener("hashchange", () => { if (location.hash === "#admin") return; view.cat = ""; view.q = ""; paint(); if (pendingScroll) { const id = pendingScroll; pendingScroll = null; requestAnimationFrame(() => scrollToId(id)); } else scrollTo(0, 0); });
window.addEventListener("scroll", () => $("header.top").classList.toggle("scrolled", scrollY > 20), { passive: true });

async function startLogin() {
  if (!D.backendEnabled) return toast("Admin isn’t configured yet. Fill in assets/js/config.js (see SETUP.md).", true);
  if (D.isSignedIn()) return toast("Already signed in");
  const u = await openLogin(); if (u) { await reload(); toast("Signed in"); }
}
const wantLogin = location.hash === "#admin" || new URLSearchParams(location.search).has("admin");
if (location.hash === "#admin") history.replaceState(null, "", location.pathname + "#/");
load().then(() => { paint(); document.body.classList.add("ready"); if (wantLogin) startLogin(); });
