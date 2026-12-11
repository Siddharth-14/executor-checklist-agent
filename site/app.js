import { merge, money } from "./merge.js";

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const KIND = { always: "Always", if: "Only if", may: "May ask" };
const HOW = (c) => (c === true ? "certified copy" : c === null ? "original or certified copy" : "copy");
const LS = "eca-labels-v1";

let DATA, ESTATES;

async function load() {
  const [d, e] = await Promise.all([fetch("data/rules.json").then((r) => r.json()), fetch("data/estates.json").then((r) => r.json())]);
  DATA = d; ESTATES = e;
  initSample(); initBuild(); initReview(); initSources();
  route();
  addEventListener("hashchange", route);
}

function route() {
  const v = (location.hash || "#sample").slice(1);
  const view = ["sample", "build", "review", "sources"].includes(v) ? v : "sample";
  document.querySelectorAll(".view").forEach((s) => (s.hidden = s.id !== "view-" + view));
  document.querySelectorAll(".tabs a").forEach((a) => (a.dataset.view === view ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
  if (view === "review") renderReview();
}

/* ---------- checklist rendering (shared by sample and build) ---------- */
function srcLink(l) {
  return `<span class="quote">“${esc(l.rule.quote)}” <a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.name)} page</a></span>`;
}

function docBlock(d, may) {
  const items = d.lines.map((l) => `<li><span class="who">${esc(l.name)}</span>: ${esc(d.doc === "member_details" ? "details to give" : HOW(l.rule.certified))}${l.reason ? ` <span class="why">because ${esc(l.reason)}</span>` : ""}${l.rule.note ? `. ${esc(l.rule.note)}` : ""}${srcLink(l)}</li>`).join("");
  const n = d.lines.length;
  return `<div class="doc"><h4>${esc(d.label)} <span class="pill${may ? " may" : ""}">${may ? "may be asked" : n === 1 ? "1 institution" : n + " institutions"}</span></h4><ul class="asks">${items}</ul></div>`;
}

function renderResult(r, el) {
  const totalCopies = r.copies.reduce((t, c) => t + c.count, 0);
  const forms = r.institutions.reduce((t, i) => t + i.forms.length, 0);
  const e = r.estate;
  const holdings = r.institutions.map((i) => `${esc(i.name)} (${i.products.map((p) => esc(p.product) + (p.balance ? " " + money(p.balance) : "")).join(", ")})`).join("; ");
  el.innerHTML = `
  <div class="panel">
    <h2>${esc(e.deceased)}</h2>
    <ul class="facts">
      <li>${esc(e.state)}</li><li>${e.has_will ? "Has a will" : "No will"}</li>
      <li>Claimant: ${esc(e.representative)}, ${esc(e.claim_as)}</li>
    </ul>
    <p class="hint mt">${holdings}</p>
  </div>
  <div class="summary">
    <div class="stat"><b>${r.institutions.length}</b><span>institutions to notify</span></div>
    <div class="stat"><b>${r.needed.length}</b><span>documents to gather</span></div>
    <div class="stat"><b>${totalCopies}</b><span>certified copies to prepare</span></div>
    <div class="stat"><b>${forms}</b><span>institution forms</span></div>
  </div>
  <div class="panel">
    <h2>Documents to gather</h2>
    <p class="hint">Asked for by the institution's own page for an estate like this one.</p>
    ${r.needed.map((d) => docBlock(d, false)).join("") || '<p>None found.</p>'}
  </div>
  ${r.maybe.length ? `<div class="panel">
    <h2>Might be asked for</h2>
    <p class="hint">The page says "may" or "where applicable". Worth having ready, but don't certify copies until the institution asks.</p>
    ${r.maybe.map((d) => docBlock(d, true)).join("")}
  </div>` : ""}
  <div class="panel">
    <h2>Certified copies to prepare</h2>
    <p class="hint">One copy for each institution that asks.${r.institutions.some((i) => i.id === "wbc") ? " Westpac asks for certified copies only, not originals." : ""}</p>
    <ul class="copies">${r.copies.map((c) => `<li><span class="n">${c.count}</span><span>${esc(c.label)}<small>${c.count ? "For " + c.at.map(esc).join(", ") : "None needed yet"}${c.extra ? `. ${c.extra} more if ${c.maybeAt.map(esc).join(", ")} ask${c.extra === 1 ? "s" : ""}` : ""}</small></span></li>`).join("")}</ul>
  </div>
  <div class="panel">
    <h2>Forms and first notices</h2>
    ${r.institutions.map((i) => {
      const n = r.notices.find((x) => x.inst === i.id);
      const fl = i.forms.map((f) => `<li>${esc(f.rule.form)}${f.reason ? ` <span class="why">because ${esc(f.reason)}</span>` : ""}${f.rule.note ? `. ${esc(f.rule.note)}` : ""}<span class="quote">“${esc(f.rule.quote)}” <a href="${esc(i.url)}" target="_blank" rel="noopener">${esc(i.name)} page</a></span></li>`).join("");
      const mf = i.maybeForms.map((f) => `<li>${esc(f.rule.form)} <span class="pill may">may be asked</span></li>`).join("");
      const notes = i.notes.map((q) => `<li class="muted">“${esc(q)}”</li>`).join("");
      return `<details><summary>${esc(i.name)} <span class="muted">· ${esc(i.type)}</span></summary><div>
        ${fl || mf ? `<h3>Forms</h3><ul class="asks">${fl}${mf}</ul>` : '<p class="muted">The public page names no form.</p>'}
        ${notes ? `<h3>Also on the page</h3><ul class="asks">${notes}</ul>` : ""}
        <h3>Draft first notice</h3>
        <p class="muted m0">Subject: ${esc(n.subject)}</p>
        <pre class="notice">${esc(n.body)}</pre>
        <button type="button" class="btn small ghost" data-copy="${esc(i.id)}">Copy notice</button>
      </div></details>`;
    }).join("")}
  </div>
  ${r.skipped.length ? `<details><summary>Not needed for this estate (${r.skipped.length})</summary><div><ul class="asks">${r.skipped.map((s) => `<li><span class="who">${esc(s.name)}</span>: ${esc(s.rule.doc === "form" ? s.rule.form : DATA.docs[s.rule.doc])} <span class="pill no">skipped</span> because ${esc(s.reason)}<span class="quote">“${esc(s.rule.quote)}” <a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)} page</a></span></li>`).join("")}</ul></div></details>` : ""}`;
  el.querySelectorAll("[data-copy]").forEach((b) => b.addEventListener("click", async () => {
    const n = r.notices.find((x) => x.inst === b.dataset.copy);
    try { await navigator.clipboard.writeText(`Subject: ${n.subject}\n\n${n.body}`); b.textContent = "Copied"; } catch { b.textContent = "Select the text to copy"; }
  }));
}

/* ---------- sample ---------- */
function initSample() {
  const pick = $("#estate-pick");
  pick.innerHTML = ESTATES.map((e) => `<option value="${e.id}">${esc(e.label)}</option>`).join("");
  const show = () => renderResult(merge(ESTATES.find((e) => e.id === pick.value), DATA), $("#sample-out"));
  pick.addEventListener("change", show);
  show();
}

/* ---------- build your own ---------- */
function initBuild() {
  const rows = $("#inst-rows");
  rows.innerHTML = DATA.sources.map((s) => {
    const bank = s.type === "Bank", sup = s.type === "Super fund";
    return `<div class="inst-row off" data-inst="${s.id}">
      <label class="name"><input type="checkbox" name="use_${s.id}"> ${esc(s.name)} <span class="type">${esc(s.type)}</span></label>
      ${bank ? `<label class="field"><span>Solely held $</span><input type="number" min="0" step="1000" name="sole_${s.id}" value="0" inputmode="numeric"></label>
      <label class="field"><span>Joint $</span><input type="number" min="0" step="1000" name="joint_${s.id}" value="0" inputmode="numeric"></label>
      <div><label class="flag"><input type="checkbox" name="loan_${s.id}"> Secured loan</label><label class="flag"><input type="checkbox" name="cust_${s.id}"> You bank here</label></div>`
      : sup ? `<span class="muted">Super account</span><span></span><label class="flag"><input type="checkbox" name="ins_${s.id}"> Insurance cover</label>`
      : `<span class="muted">Life policy</span><span></span><span></span>`}
    </div>`;
  }).join("");
  // sensible starting point
  const f = $("#build-form"), F = (n) => f.elements.namedItem(n);
  F("use_wbc").checked = true; F("sole_wbc").value = 85000; F("use_anz").checked = true; F("sole_anz").value = 120000; F("use_cfs").checked = true; F("ins_cfs").checked = true;
  const run = () => {
    rows.querySelectorAll(".inst-row").forEach((r) => r.classList.toggle("off", !F("use_" + r.dataset.inst).checked));
    const holdings = [], cust = [];
    for (const s of DATA.sources) {
      if (!F("use_" + s.id).checked) continue;
      if (s.type === "Bank") {
        const sole = +F("sole_" + s.id).value || 0, joint = +F("joint_" + s.id).value || 0, loan = F("loan_" + s.id).checked;
        if (F("cust_" + s.id).checked) cust.push(s.id);
        if (sole || !joint) holdings.push({ inst: s.id, product: "Account", sole: true, balance: sole });
        if (joint) holdings.push({ inst: s.id, product: "Joint account", sole: false, balance: joint });
        if (loan) holdings.push({ inst: s.id, product: "Home loan", sole: true, balance: 0, secured_loan: true });
      } else if (s.type === "Super fund") holdings.push({ inst: s.id, product: F("ins_" + s.id).checked ? "Super account with insurance" : "Super account", insurance: F("ins_" + s.id).checked });
      else holdings.push({ inst: s.id, product: "Life insurance policy" });
    }
    const out = $("#build-out");
    if (!holdings.length) { out.innerHTML = '<div class="panel"><p>Tick at least one institution above.</p></div>'; return; }
    const est = {
      deceased: F("deceased").value.trim() || "the person who died", date_of_death: F("date_of_death").value || "2026-11-30", state: F("state").value, claim_as: F("claim_as").value,
      representative: F("representative").value.trim() || "Your name", rep_customer_of: cust, holdings,
      ...Object.fromEntries(["has_will", "paying_expenses", "solicitor", "not_adns", "multiple_claimants", "dispute", "non_english"].map((k) => [k, F(k).checked])),
    };
    renderResult(merge(est, DATA), out);
  };
  f.addEventListener("input", run); f.addEventListener("change", run);
  run();
}

/* ---------- review ---------- */
const getLabels = () => { try { return JSON.parse(localStorage.getItem(LS)) || {}; } catch { return {}; } };
const setLabels = (l) => localStorage.setItem(LS, JSON.stringify(l));
const REASONS = { doc: "Wrong document", always: "Should be always", if: "Should be only if", may: "Should be may", cond: "Condition is wrong", missing: "Not on the page" };

function initReview() {
  fetch("data/labels.json").then((r) => (r.ok ? r.json() : null)).then((l) => { if (l && !localStorage.getItem(LS)) { setLabels(l.labels || l); renderReview(); } }).catch(() => {});
  $("#review-filter").addEventListener("change", renderReview);
  $("#reset-labels").addEventListener("click", () => { if (confirm("Clear every mark in this browser?")) { localStorage.removeItem(LS); renderReview(); } });
  $("#export-labels").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify({ reviewed: new Date().toISOString().slice(0, 10), labels: getLabels() }, null, 1)], { type: "application/json" });
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: "labels.json" }); a.click();
  });
  $("#import-labels").addEventListener("change", async (ev) => {
    const file = ev.target.files[0]; if (!file) return;
    try { const j = JSON.parse(await file.text()); setLabels(j.labels || j); renderReview(); } catch { alert("That file isn't a labels export."); }
  });
  $("#review-list").addEventListener("click", (ev) => {
    const b = ev.target.closest("button[data-v]"); if (!b) return;
    const l = getLabels(), id = b.dataset.id;
    l[id] = { verdict: b.dataset.v, reason: b.dataset.v === "wrong" ? l[id]?.reason || "doc" : "" };
    setLabels(l); renderReview();
  });
  $("#review-list").addEventListener("change", (ev) => {
    const s = ev.target.closest("select[data-id]"); if (!s) return;
    const l = getLabels(); l[s.dataset.id] = { verdict: "wrong", reason: s.value }; setLabels(l); renderReview();
  });
}

function renderReview() {
  const l = getLabels(), rules = DATA.rules, src = Object.fromEntries(DATA.sources.map((s) => [s.id, s]));
  const done = rules.filter((r) => l[r.id]), right = done.filter((r) => l[r.id].verdict === "right").length;
  const mayAsAlways = done.filter((r) => l[r.id].verdict === "wrong" && l[r.id].reason === "may" && r.kind !== "may").length;
  const pct = done.length ? Math.round((right / done.length) * 100) + "%" : "Not yet";
  $("#review-stats").innerHTML = `
    <div class="stat"><b>${done.length} / ${rules.length}</b><span>rules checked</span></div>
    <div class="stat"><b>${pct}</b><span>${done.length ? "of checked rules read correctly" : "checked by a person"}</span></div>
    <div class="stat"><b>${done.length ? mayAsAlways : "–"}</b><span>"may" rules read as firmer than they are</span></div>
    <div class="stat"><b>${rules.filter((r) => r.kind === "may").length}</b><span>rules the pages phrase as "may"</span></div>`;
  const filter = $("#review-filter").value;
  const shown = rules.filter((r) => filter === "all" || (filter === "todo" ? !l[r.id] : l[r.id]?.verdict === "wrong"));
  $("#review-list").innerHTML = shown.map((r) => {
    const v = l[r.id]?.verdict;
    const what = r.doc === "form" ? r.form : DATA.docs[r.doc];
    return `<article class="rule">
      <div class="meta"><strong>${esc(src[r.inst].name)}</strong> <span class="pill${r.kind === "may" ? " may" : ""}">${KIND[r.kind]}</span> ${esc(what)}${r.kind !== "may" && r.doc !== "form" ? ` <span class="muted">· ${esc(HOW(r.certified))}</span>` : ""}</div>
      <blockquote>“${esc(r.quote)}” <a href="${esc(src[r.inst].url)}" target="_blank" rel="noopener">page</a></blockquote>
      <div class="controls">
        <button type="button" class="btn small ghost ok" data-id="${r.id}" data-v="right" aria-pressed="${v === "right"}">Right</button>
        <button type="button" class="btn small ghost bad" data-id="${r.id}" data-v="wrong" aria-pressed="${v === "wrong"}">Wrong</button>
        ${v === "wrong" ? `<label class="muted">Why <select data-id="${r.id}">${Object.entries(REASONS).map(([k, t]) => `<option value="${k}"${l[r.id].reason === k ? " selected" : ""}>${t}</option>`).join("")}</select></label>` : ""}
        <span class="muted">${r.id}</span>
      </div></article>`;
  }).join("") || '<p class="muted">Nothing to show for this filter.</p>';
}

/* ---------- sources ---------- */
function initSources() {
  const src = Object.fromEntries(DATA.sources.map((s) => [s.id, s]));
  const byId = Object.fromEntries(DATA.rules.map((r) => [r.id, r]));
  $("#findings").innerHTML = DATA.findings.map((f) => `<div class="finding"><h3>${esc(f.title)}</h3><p>${esc(f.text)}</p>
    <ul class="asks">${f.rules.map((id) => byId[id]).map((r) => `<li><span class="who">${esc(src[r.inst].name)}</span><span class="quote">“${esc(r.quote)}” <a href="${esc(src[r.inst].url)}" target="_blank" rel="noopener">page</a></span></li>`).join("")}</ul></div>`).join("");
  $("#source-list").innerHTML = DATA.sources.map((s) => `<div class="src"><span><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a> <span class="muted">· ${esc(s.type)}</span><br><span class="muted">${esc(s.title)}</span></span><span class="muted">${DATA.rules.filter((r) => r.inst === s.id).length} rules · read ${esc(s.fetched)}</span></div>`).join("");
}

load().catch((e) => { document.querySelector("main").innerHTML = `<div class="panel"><p>The data didn't load. Refresh to try again.</p><p class="muted">${esc(e.message)}</p></div>`; });
