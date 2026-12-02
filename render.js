// Pure rendering: state -> HTML. All content is escaped.
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const safeUrl = (u) => { u = String(u || "").trim(); if (!u) return ""; if (/^(https?:|mailto:)/i.test(u)) return u; if (/^[a-z][a-z0-9+.-]*:/i.test(u)) return ""; return encodeURI(decodeURI(u)); };
export const color = (c, d = "#e2b04a") => /^#[0-9a-f]{6}$/i.test(c || "") ? c : d;
export const slugify = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "game";

const IC = {
  chat: '<path d="M4 5h16v11H10l-5 4v-4H4z"/>', arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>', back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>', bag: '<path d="M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>', star: '<path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-2.9-5.4 2.9 1.1-6L3.2 9.4l6.1-.8z"/>',
  flame: '<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z"/>', mail: '<path d="M3 6h18v12H3zM3.5 6.5 12 13l8.5-6.5"/>',
};
export const icon = (n, s = 18) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;

// price helpers
export const num = (p) => { const s = String(p ?? "").trim(); const n = parseFloat(s.replace(/[^\d.]/g, "")); return /\d/.test(s) && isFinite(n) ? n : null; };
export const money = (n) => "$" + (Number.isInteger(n) ? n : n.toFixed(2));
const pairs = (arr) => (arr || []).map(l => { const [a, ...b] = String(l).split("|"); return { a: a.trim(), b: b.join("|").trim() }; }).filter(x => x.a);

// ── admin helpers ──
const tools = (row, ctx, first, last, extra = "") => !ctx.admin ? "" : `
  <div class="adm adm-tools" data-id="${row.id}">
    ${ctx.canReorder === false ? "" : `<button data-act="up" title="Move up" ${first ? "disabled" : ""}>↑</button><button data-act="down" title="Move down" ${last ? "disabled" : ""}>↓</button>`}
    ${extra}<button data-act="hide">${row.visible ? "Hide" : "Show"}</button><button data-act="edit">Edit</button><button data-act="del" class="danger">Delete</button>
  </div>`;
const hiddenBadge = (row) => row.visible ? "" : `<span class="badge-hidden">Hidden</span>`;
const addBtn = (kind, label, ctx) => ctx.admin ? `<button class="adm adm-add" data-act="add" data-kind="${kind}">+ ${label}</button>` : "";
const head = (title, sub = "", extra = "") => `<div class="sec-head"><div><h2>${esc(title)}</h2>${sub ? `<p>${esc(sub)}</p>` : ""}</div>${extra}</div>`;
const by = (st, kind) => st.items.filter(r => r.kind === kind);
const shown = (st, ctx, kind) => by(st, kind).filter(r => r.visible || ctx.admin);
export const gamesOf = (st, ctx) => shown(st, ctx, "game");
export const servicesOf = (st, slug, admin = false) => by(st, "service").filter(r => r.data.game === slug && (r.visible || admin));
export const categoriesOf = (list) => [...new Set(list.map(r => r.data.category || "Other"))];
const fromPrice = (st, slug) => { const p = servicesOf(st, slug).map(r => num(r.data.price)).filter(n => n !== null); return p.length ? Math.min(...p) : null; };
const dlink = (st) => safeUrl(st.site?.data.discord);

// ── navigation ──
export function renderNav(st, ctx) {
  const s = st.site?.data || {}, has = (k) => shown(st, ctx, k).length > 0;
  return `<a class="brand" href="#/">${s.logo ? `<img src="${safeUrl(s.logo)}" alt="">` : ""}<span>${esc(s.brand || "Boost Team")}</span></a>
    <button id="menu-btn" aria-label="Menu" aria-controls="nav-links"><span></span><span></span><span></span></button>
    <nav class="nav" id="nav-links">
      <a href="#/" data-go="games">Games</a><a href="#/" data-go="how">How it works</a>
      ${has("member") ? `<a href="#/" data-go="team">Team</a>` : ""}${has("review") ? `<a href="#/" data-go="reviews">Reviews</a>` : ""}
      ${has("faq") ? `<a href="#/" data-go="faq">FAQ</a>` : ""}<a href="#/" data-go="contact">Contact</a>
      ${dlink(st) ? `<a class="btn primary sm" href="${dlink(st)}" target="_blank" rel="noopener">${icon("chat", 16)} Join Discord</a>` : ""}
    </nav>`;
}

// ── home ──
export function renderHome(st, ctx) {
  const s = st.site?.data || {}, games = gamesOf(st, ctx);
  const hot = []; games.filter(g => g.visible).forEach(g => servicesOf(st, g.data.slug).filter(r => r.data.hot && num(r.data.price) !== null).slice(0, 5).forEach(r => hot.push({ g, r })));
  const stats = pairs(s.stats), feats = pairs(s.features), steps = pairs(s.steps);
  return `
  <section class="hero"><div class="wrap hero-grid">
    <div>
      ${s.status ? `<span class="pill"><i></i>${esc(s.status)}</span>` : ""}
      <h1>${esc(s.headline)}</h1><p class="lead">${esc(s.subheadline)}</p>
      <div class="cta"><a class="btn primary" href="#/" data-go="games">Browse price lists</a>
        ${dlink(st) ? `<a class="btn ghost" href="${dlink(st)}" target="_blank" rel="noopener">${icon("chat")} Join our Discord</a>` : ""}</div>
      ${ctx.admin ? `<button class="adm adm-add" data-act="edit-site">✎ Edit site settings</button>` : ""}
    </div>
    ${hot.length ? `<aside class="ledger-mini" aria-label="Popular services"><h2>Popular right now</h2>
      <ul class="ledger">${hot.slice(0, 5).map(({ g, r }) => `<li><a href="#/game/${esc(g.data.slug)}"><span class="l-t">${esc(r.data.title)}<small>${esc(g.data.name)}</small></span><span class="l-d"></span><b class="l-p">${money(num(r.data.price))}</b></a></li>`).join("")}</ul></aside>` : ""}
  </div></section>
  ${stats.length ? `<section class="strip"><div class="wrap stats">${stats.map(x => `<div><b>${esc(x.a)}</b><span>${esc(x.b)}</span></div>`).join("")}</div></section>` : ""}
  <section id="games"><div class="wrap">${head("Choose your game", "Every game has its own price list.", addBtn("game", "Add game", ctx))}
    <div class="game-grid">${games.map((r, i) => renderGameCard(st, r, ctx, i === 0, i === games.length - 1)).join("")}
      ${s.more_games ? `<div class="game more"><div><h3>More games soon</h3><p>${esc(s.more_games)}</p>${dlink(st) ? `<a class="link-btn" href="${dlink(st)}" target="_blank" rel="noopener">Ask on Discord</a>` : ""}</div></div>` : ""}</div></div></section>
  <section id="how" class="alt"><div class="wrap">${head("How it works")}
    <div class="how-grid"><ol class="steps">${steps.map(x => `<li><h3>${esc(x.a)}</h3><p>${esc(x.b)}</p></li>`).join("")}</ol>
      <div class="feats">${feats.map(x => `<div><h3>${esc(x.a)}</h3><p>${esc(x.b)}</p></div>`).join("")}</div></div></div></section>
  ${(shown(st, ctx, "member").length || ctx.admin) ? `<section id="team"><div class="wrap">${head("The team", "The people who play your order.", addBtn("member", "Add booster", ctx))}
    <div class="team-grid">${shown(st, ctx, "member").map((r, i, a) => { const d = r.data; return `<article class="member ${r.visible ? "" : "is-hidden"}">
      ${d.avatar ? `<img class="av" src="${safeUrl(d.avatar)}" alt="" loading="lazy">` : `<div class="av ph">${esc((d.name || "?").slice(0, 1).toUpperCase())}</div>`}
      <div><h3>${esc(d.name)} ${hiddenBadge(r)}</h3><p class="muted">${esc(d.role)}</p>${d.bio ? `<p>${esc(d.bio)}</p>` : ""}
      <p class="chips">${(d.games || []).map(g => `<span>${esc(g)}</span>`).join("")}${d.discord ? `<span class="dc">Discord: ${esc(d.discord)}</span>` : ""}</p></div>${tools(r, ctx, i === 0, i === a.length - 1)}</article>`; }).join("")}</div></div></section>` : ""}
  ${(shown(st, ctx, "review").length || ctx.admin) ? `<section id="reviews" class="alt"><div class="wrap">${head("What customers say", "", addBtn("review", "Add review", ctx))}
    <div class="rev-grid">${shown(st, ctx, "review").map((r, i, a) => { const d = r.data, n = Math.max(0, Math.min(5, Math.round(+d.rating || 0))); return `<figure class="rev ${r.visible ? "" : "is-hidden"}">
      ${n ? `<div class="stars" role="img" aria-label="${n} out of 5">${"★".repeat(n)}<span>${"★".repeat(5 - n)}</span></div>` : ""}<blockquote>${esc(d.text)}</blockquote>
      <figcaption><b>${esc(d.author)}</b> ${d.game ? `<span class="muted">${esc(d.game)}</span>` : ""} ${hiddenBadge(r)}</figcaption>${tools(r, ctx, i === 0, i === a.length - 1)}</figure>`; }).join("")}</div></div></section>` : ""}
  ${(shown(st, ctx, "faq").length || ctx.admin) ? `<section id="faq"><div class="wrap narrow">${head("Questions", "", addBtn("faq", "Add question", ctx))}
    ${shown(st, ctx, "faq").map((r, i, a) => `<details class="faq ${r.visible ? "" : "is-hidden"}"><summary>${esc(r.data.question)} ${hiddenBadge(r)}</summary><p>${esc(r.data.answer)}</p>${tools(r, ctx, i === 0, i === a.length - 1)}</details>`).join("")}</div></section>` : ""}
  <section id="contact" class="alt"><div class="wrap contact-grid">
    <div><h2>Talk to us</h2><p class="lead">Discord is the fastest way to reach us. Join the server to confirm an order, ask for a quote, or request a game we don’t list yet.</p>
      ${dlink(st) ? `<a class="btn primary big" href="${dlink(st)}" target="_blank" rel="noopener">${icon("chat", 20)} Join our Discord</a>` : ""}
      ${s.email ? `<p class="reach">${icon("mail")} <a href="mailto:${esc(s.email)}">${esc(s.email)}</a></p>` : ""}</div>
    <form id="req-form" class="card form" novalidate><h3>Send a request</h3>
      <div class="two"><label>Your name<input name="name" required maxlength="120" autocomplete="name"></label><label>Discord username<input name="discord" maxlength="120" placeholder="so we can message you"></label></div>
      <div class="two"><label>Game<select name="game">${games.filter(g => g.visible).map(g => `<option value="${esc(g.data.slug)}">${esc(g.data.name)}</option>`).join("")}<option value="">Another game</option></select></label>
        <label>Email (optional)<input type="email" name="email" maxlength="160" autocomplete="email"></label></div>
      <label>What do you need?<textarea name="message" rows="4" required maxlength="5000" placeholder="Server, character, what you want done and by when"></textarea></label>
      <input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
      <p class="err" id="req-msg" role="status"></p><button class="btn primary" type="submit">Send request</button></form></div></section>`;
}

function renderGameCard(st, r, ctx, first, last) {
  const d = r.data, n = servicesOf(st, d.slug).length, p = fromPrice(st, d.slug), soon = d.status === "Coming soon";
  return `<article class="game ${r.visible ? "" : "is-hidden"}" style="--g:${color(d.accent)}">
    <a class="game-link" href="#/game/${esc(d.slug)}">
      <div class="cover" ${d.cover ? `style="background-image:url('${safeUrl(d.cover)}')"` : ""}><span class="mono" aria-hidden="true">${esc((d.name || "?").slice(0, 2))}</span><span class="st ${soon ? "soon" : "live"}">${esc(d.status || "Live")}</span></div>
      <div class="gbody"><h3>${esc(d.name)} ${hiddenBadge(r)}</h3><p>${esc(d.tagline)}</p>
        <div class="meta">${n ? `<span>${n} services</span>` : ""}${p !== null ? `<span>from ${money(p)}</span>` : ""}${!n ? `<span>Prices coming soon</span>` : ""}</div></div></a>
    ${tools(r, ctx, first, last)}</article>`;
}

// ── game page ──
export function renderGame(st, ctx, g, cartTotals) {
  const d = g.data, accent = color(d.accent), svcs = servicesOf(st, d.slug, ctx.admin), cats = categoriesOf(svcs);
  return `<div class="game-page" style="--acc:${accent}">
  <header class="g-head"><div class="wrap">
    <a class="back" href="#/" data-go="games">${icon("back", 16)} All games</a>
    <div class="g-title"><div><span class="st ${d.status === "Coming soon" ? "soon" : "live"}">${esc(d.status || "Live")}</span><h1>${esc(d.name)} ${hiddenBadge(g)}</h1>
      ${d.description ? `<p class="lead">${esc(d.description)}</p>` : ""}</div>
      ${ctx.admin ? `<div class="g-adm"><button class="adm adm-add" data-act="edit-game">✎ Edit game</button><button class="adm adm-add" data-act="add" data-kind="service">+ Add service</button><button class="adm adm-add" data-act="import-prices">Import prices</button>
        <button class="adm adm-add" data-act="hide-game">${g.visible ? "Hide game" : "Show game"}</button><button class="adm adm-add danger" data-act="del-game">Delete game</button></div>` : ""}</div>
    ${d.notice ? `<p class="notice">${esc(d.notice)}</p>` : ""}
    ${d.contact ? `<p class="muted contact-line">Direct contact for ${esc(d.name)}: <b>${esc(d.contact)}</b></p>` : ""}
  </div></header>
  <div class="wrap">
    ${svcs.length ? `<div class="toolbar"><label class="search">${icon("search", 18)}<input id="svc-q" type="search" placeholder="Search ${esc(d.name)} services" aria-label="Search services"></label>
      <div id="svc-cats" class="tags" role="tablist"></div></div>
    <div id="svc-list"></div>` : `<div class="empty"><h3>${d.status === "Coming soon" ? "Prices are coming soon" : "No services yet"}</h3><p>${ctx.admin ? "Use “+ Add service” or “Import prices” above to fill this list." : "Ask us on Discord and we’ll quote your order."}</p>
      ${dlink(st) && !ctx.admin ? `<a class="btn primary" href="${dlink(st)}" target="_blank" rel="noopener">${icon("chat")} Join our Discord</a>` : ""}</div>`}
  </div>
  <div id="cart-bar" class="cart-bar" hidden></div></div>`;
}
export function renderCats(cats, cur) { return ["", ...cats].map(c => `<button role="tab" aria-selected="${cur === c}" class="${cur === c ? "on" : ""}" data-cat="${esc(c)}">${c ? esc(c) : "All"}</button>`).join(""); }

export function renderLedger(st, ctx, g, { cat, q }, cart) {
  const all = servicesOf(st, g.data.slug, ctx.admin), ql = (q || "").toLowerCase();
  const list = all.filter(r => (!cat || (r.data.category || "Other") === cat) && (!ql || JSON.stringify([r.data.title, r.data.category, r.data.notes, r.data.includes, r.data.badge]).toLowerCase().includes(ql)));
  if (!list.length) return `<p class="muted empty">Nothing matches “${esc(q)}”. Try another word or ask us on Discord.</p>`;
  const catOrder = categoriesOf(all);
  return categoriesOf(list).map(c => {
    const rows = list.filter(r => (r.data.category || "Other") === c), ci = catOrder.indexOf(c), canMove = !cat && !ql;
    return `<section class="cat"><div class="cat-h"><h2>${esc(c)}</h2>${ctx.admin && canMove ? `<span class="adm adm-tools-inline" data-cat="${esc(c)}"><button data-act="cat-up" ${ci === 0 ? "disabled" : ""}>↑</button><button data-act="cat-down" ${ci === catOrder.length - 1 ? "disabled" : ""}>↓</button></span>` : ""}</div>
      <ul class="ledger big">${rows.map((r, i) => svcRow(r, ctx, i === 0, i === rows.length - 1, cart[r.id] || 0, canMove)).join("")}</ul></section>`;
  }).join("");
}
function svcRow(r, ctx, first, last, qty, canMove) {
  const d = r.data, p = num(d.price);
  return `<li class="svc ${d.hot ? "hot" : ""} ${r.visible ? "" : "is-hidden"} ${qty ? "in-cart" : ""}" data-id="${r.id}">
    <div class="s-main"><div class="l-t"><span class="name">${esc(d.title)}</span>
        ${d.hot ? `<span class="tag hot-tag">${icon("flame", 13)} Popular</span>` : ""}${d.badge ? `<span class="tag">${esc(d.badge)}</span>` : ""}${hiddenBadge(r)}</div>
      ${(d.includes || []).length ? `<ul class="inc">${d.includes.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
      ${d.notes ? `<p class="notes">${esc(d.notes)}</p>` : ""}
      ${d.eta ? `<p class="eta">${icon("clock", 14)} ETA ${esc(d.eta)}</p>` : ""}</div>
    <span class="l-d" aria-hidden="true"></span>
    <div class="s-buy"><div class="l-p">${p !== null ? `<b>${money(p)}</b>${d.unit ? `<small>${esc(d.unit)}</small>` : ""}` : `<b class="q">Quote</b>`}</div>
      ${qty ? `<div class="qty" role="group" aria-label="Quantity"><button data-cart="dec" aria-label="Remove one">−</button><span>${qty}</span><button data-cart="inc" aria-label="Add one">+</button></div>`
            : `<button class="btn ${p !== null ? "primary" : "ghost"} sm" data-cart="add">${p !== null ? "Add" : "Ask for quote"}</button>`}</div>
    ${tools(r, { ...ctx, canReorder: canMove }, first, last)}</li>`;
}

// ── cart + order dialog ──
export function cartLines(st, g, cart) {
  return servicesOf(st, g.data.slug).filter(r => cart[r.id]).map(r => ({ r, qty: cart[r.id], p: num(r.data.price) }));
}
export const cartSum = (lines) => ({ total: lines.reduce((s, l) => s + (l.p ?? 0) * l.qty, 0), quotes: lines.filter(l => l.p === null).length, count: lines.reduce((s, l) => s + l.qty, 0) });
export const totalText = (sum) => (sum.total ? money(+sum.total.toFixed(2)) : sum.quotes ? "Quote" : "$0") + (sum.total && sum.quotes ? ` + ${sum.quotes} to quote` : "");

export function renderCartBar(lines) {
  if (!lines.length) return "";
  const sum = cartSum(lines);
  return `<div class="wrap cart-in"><div><b>${sum.count} ${sum.count === 1 ? "service" : "services"}</b><span>${esc(totalText(sum))}</span></div>
    <div class="cart-act"><button class="btn ghost sm" data-cart="clear">Clear</button><button class="btn primary" data-act="order">${icon("bag", 18)} Review order</button></div></div>`;
}
export function renderOrder(g, lines) {
  const sum = cartSum(lines);
  return `<form id="order-form" class="dlg-form order" novalidate>
    <div class="ed-head"><h3>Your ${esc(g.data.name)} order</h3><button type="button" class="x" data-cancel aria-label="Close">×</button></div>
    <div class="ed-body">
      <ul class="ledger o-list">${lines.map(l => `<li data-sid="${l.r.id}"><span class="l-t">${esc(l.r.data.title)}</span><span class="l-d"></span>
        <b class="l-p">${l.p !== null ? money(+(l.p * l.qty).toFixed(2)) : "Quote"}</b>
        <span class="qty"><button type="button" data-cart="dec" aria-label="Remove one">−</button><span>${l.qty}</span><button type="button" data-cart="inc" aria-label="Add one">+</button></span></li>`).join("")}</ul>
      <p class="o-total"><span>Estimated total</span><b>${esc(totalText(sum))}</b></p>
      ${g.data.notice ? `<p class="notice">${esc(g.data.notice)}</p>` : ""}
      <div class="two"><label>Your name<input name="name" required maxlength="120" autocomplete="name"></label>
        <label>Discord username<input name="discord" required maxlength="120" placeholder="e.g. yourname"></label></div>
      <label>Server and character<input name="character" maxlength="200" placeholder="Server, character name, class, current level / GS"></label>
      <label>Notes (optional)<textarea name="message" rows="3" maxlength="3000" placeholder="Anything we should know"></textarea></label>
      <input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
    </div>
    <p class="err" id="order-msg" role="status"></p>
    <div class="row"><button type="button" class="btn ghost" data-cancel>Keep browsing</button><button class="btn primary" type="submit">Send order</button></div></form>`;
}
export function renderOrderDone(st, g, text, saved) {
  return `<div class="dlg-form order done"><div class="ed-head"><h3>${saved ? "Order sent" : "Order ready to send"}</h3><button type="button" class="x" data-cancel aria-label="Close">×</button></div>
    <div class="ed-body"><p>${saved ? "We received your order." : "Your order isn’t saved on the site yet."} <b>Next step:</b> join our Discord and paste this message so we can confirm the ETA and start.</p>
      <textarea id="order-text" rows="9" readonly>${esc(text)}</textarea>
      <div class="row l"><button type="button" class="btn ghost" data-copy>${icon("copy", 16)} Copy message</button>
        ${dlink(st) ? `<a class="btn primary" href="${dlink(st)}" target="_blank" rel="noopener">${icon("chat", 16)} Open Discord</a>` : ""}</div></div>
    <div class="row"><button type="button" class="btn ghost" data-cancel>Close</button></div></div>`;
}
export function orderText(g, lines, f) {
  const sum = cartSum(lines);
  return [`New ${g.data.name} order`, "", ...lines.map(l => `- ${l.r.data.title} x${l.qty}: ${l.p !== null ? money(+(l.p * l.qty).toFixed(2)) : "quote needed"}`), "",
    `Estimated total: ${totalText(sum)}`, `Name: ${f.name}`, `Discord: ${f.discord}`, f.character ? `Server / character: ${f.character}` : "", f.message ? `Notes: ${f.message}` : ""].filter((x, i, a) => x !== "" || a[i - 1] !== "").join("\n");
}

export function renderFooter(st) {
  const s = st.site?.data || {};
  return `<div class="wrap foot"><div><b>${esc(s.brand)}</b><p class="muted">${esc(s.disclaimer)}</p></div>
    <span class="links">${dlink(st) ? `<a href="${dlink(st)}" target="_blank" rel="noopener">Discord</a>` : ""}<a href="#admin" id="admin-link" class="quiet">Admin</a></span></div>`;
}

export function renderNotFound() { return `<div class="wrap empty page-nf"><h1>Game not found</h1><p>This game doesn’t exist or isn’t public yet.</p><a class="btn primary" href="#/">See all games</a></div>`; }
