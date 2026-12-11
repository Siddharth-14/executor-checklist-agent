// Deterministic merge: no model call, no network. Same code runs in the browser and in tests.

const CERTIFIABLE = ["death_certificate", "will", "grant", "rep_id", "deceased_id", "relationship_proof", "beneficiary_id"];
const ROLE = { executor: "the executor", spouse: "their spouse", child: "their child" };

export const money = (n) => "$" + Math.round(n).toLocaleString("en-AU");

function context(estate, inst) {
  const held = estate.holdings.filter((h) => h.inst === inst);
  const sum = (list) => list.reduce((t, h) => t + (Number(h.balance) || 0), 0);
  return {
    has_will: !!estate.has_will,
    solicitor: !!estate.solicitor,
    paying_expenses: !!estate.paying_expenses,
    not_adns: !!estate.not_adns,
    multiple_claimants: !!estate.multiple_claimants,
    non_english: !!estate.non_english,
    dispute: !!estate.dispute,
    claim_as: estate.claim_as,
    rep_not_customer: !(estate.rep_customer_of || []).includes(inst),
    sole_total: sum(held.filter((h) => h.sole)),
    all_total: sum(held),
    secured_loan: held.some((h) => h.secured_loan),
    insurance: held.some((h) => h.insurance),
  };
}

// Returns [applies, reason] for a condition object.
export function check(cond, c) {
  const keys = Object.keys(cond || {});
  if (!keys.length) return [true, ""];
  if (cond.any) {
    const parts = cond.any.map((x) => check(x, c));
    const hit = parts.find((p) => p[0]);
    return hit ? hit : [false, parts.map((p) => p[1]).join(", and ")];
  }
  const k = keys[0], v = cond[k];
  switch (k) {
    case "sole_gte": return [c.sole_total >= v, `solely held balance is ${money(c.sole_total)}, ${c.sole_total >= v ? "at or over" : "under"} ${money(v)}`];
    case "sole_gt": return [c.sole_total > v, `solely held balance is ${money(c.sole_total)}, ${c.sole_total > v ? "over" : "not over"} ${money(v)}`];
    case "all_gte": return [c.all_total >= v, `all accounts in credit total ${money(c.all_total)}, ${c.all_total >= v ? "at or over" : "under"} ${money(v)}`];
    case "claim_as": return [v.includes(c.claim_as), `the claimant is ${ROLE[c.claim_as] || c.claim_as}`];
    case "has_will": return [c.has_will === v, c.has_will ? "there is a will" : "there is no will"];
    case "secured_loan": return [c.secured_loan === v, c.secured_loan ? "there is a secured loan" : "there is no secured loan"];
    case "insurance": return [c.insurance === v, c.insurance ? "the account has insurance cover" : "no insurance cover"];
    case "rep_not_customer": return [c.rep_not_customer === v, c.rep_not_customer ? "the representative isn't a customer here" : "the representative is already a customer here"];
    case "solicitor": return [c.solicitor === v, c.solicitor ? "a solicitor is engaged" : "no solicitor is engaged"];
    case "paying_expenses": return [c.paying_expenses === v, c.paying_expenses ? "the estate is paying funeral or other expenses" : "no expenses are being paid from these accounts"];
    case "not_adns": return [c.not_adns === v, c.not_adns ? "the death wasn't notified through ADNS" : "the death was notified through ADNS"];
    case "multiple_claimants": return [c.multiple_claimants === v, c.multiple_claimants ? "more than one person is claiming" : "one person is claiming"];
    case "non_english": return [c.non_english === v, c.non_english ? "a document isn't in English" : "all documents are in English"];
    case "dispute": return [c.dispute === v, c.dispute ? "there's a dispute or another claim" : "there's no dispute"];
    default: throw new Error("Unknown condition " + k);
  }
}

export function merge(estate, data) {
  const src = Object.fromEntries(data.sources.map((s) => [s.id, s]));
  const insts = [...new Set(estate.holdings.map((h) => h.inst))];
  const needed = new Map(), maybe = new Map();
  const skipped = [], institutions = [];

  const add = (map, rule, reason) => {
    if (!map.has(rule.doc)) map.set(rule.doc, { doc: rule.doc, label: data.docs[rule.doc], lines: [] });
    map.get(rule.doc).lines.push({ inst: rule.inst, name: src[rule.inst].name, url: src[rule.inst].url, rule, reason });
  };

  for (const inst of insts) {
    const c = context(estate, inst);
    const rules = data.rules.filter((r) => r.inst === inst);
    const forms = [], maybeForms = [], haveDocs = new Set();
    for (const r of rules) {
      if (r.kind === "may") continue;
      const [ok, reason] = r.kind === "always" ? [true, ""] : check(r.when, c);
      if (!ok) { skipped.push({ rule: r, name: src[inst].name, url: src[inst].url, reason }); continue; }
      if (r.doc === "form") forms.push({ rule: r, reason });
      else if (!haveDocs.has(r.doc)) { add(needed, r, reason); haveDocs.add(r.doc); }
    }
    for (const r of rules.filter((r) => r.kind === "may" && !(r.doc === "will" && !c.has_will))) {
      if (r.doc === "form") maybeForms.push({ rule: r });
      else if (!haveDocs.has(r.doc)) { add(maybe, r, ""); haveDocs.add(r.doc); }
    }
    institutions.push({
      ...src[inst],
      products: estate.holdings.filter((h) => h.inst === inst),
      forms, maybeForms,
      notes: data.notes[inst] || [],
      sole_total: c.sole_total, all_total: c.all_total,
    });
  }

  const copies = CERTIFIABLE.filter((d) => needed.has(d) || maybe.has(d)).map((d) => {
    const n = (needed.get(d)?.lines || []).filter((l) => l.rule.certified !== false);
    const m = (maybe.get(d)?.lines || []).filter((l) => l.rule.certified !== false);
    return { doc: d, label: data.docs[d], count: n.length, extra: m.length, at: n.map((l) => l.name), maybeAt: m.map((l) => l.name) };
  }).filter((x) => x.count + x.extra > 0);

  const notices = institutions.map((i) => notice(estate, i, needed, data));
  return { estate, institutions, needed: [...needed.values()], maybe: [...maybe.values()], skipped, copies, notices };
}

function fmtDate(iso) {
  return new Date(iso + "T00:00:00").toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" });
}

function notice(estate, inst, needed, data) {
  const docs = [...needed.values()].filter((d) => d.lines.some((l) => l.inst === inst.id)).map((d) => {
    const l = d.lines.find((x) => x.inst === inst.id);
    const how = l.rule.certified === true ? "certified copy" : l.rule.certified === null ? "original or certified copy" : "copy";
    return `- ${d.label} (${how})`;
  });
  inst.forms.forEach((f) => docs.push(`- ${f.rule.form}`));
  const products = inst.products.map((p) => { const s = p.product.toLowerCase(); return (/^[aeiou]/.test(s) ? "an " : "a ") + s; }).join(" and ");
  const who = estate.deceased;
  const role = estate.claim_as === "executor" ? `the executor of ${who}'s estate` : `${who}'s ${estate.claim_as}`;
  const subject = `Notification of death: ${estate.deceased}`;
  const body = [
    `Hello,`,
    ``,
    `I'm writing as ${role}. ${who} died on ${fmtDate(estate.date_of_death)} and held ${products} with ${inst.name}.`,
    ``,
    `Please record the death and send me the reference for the estate. I'm preparing these for you:`,
    ...docs,
    ``,
    `If you need anything else, please tell me in your reply so I can send it all together.`,
    ``,
    `Kind regards,`,
    estate.representative,
  ].join("\n");
  return { inst: inst.id, name: inst.name, subject, body };
}
