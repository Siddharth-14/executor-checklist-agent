import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { merge } from "../site/merge.js";

const data = JSON.parse(readFileSync(new URL("../site/data/rules.json", import.meta.url)));
const estates = JSON.parse(readFileSync(new URL("../site/data/estates.json", import.meta.url)));
const byId = Object.fromEntries(estates.map((e) => [e.id, merge(e, data)]));
const lines = (r, doc) => (r.needed.find((d) => d.doc === doc)?.lines || []).map((l) => l.inst);
const maybe = (r, doc) => (r.maybe.find((d) => d.doc === doc)?.lines || []).map((l) => l.inst);

let n = 0; const t = (name, fn) => { fn(); n++; console.log("ok", name); };

for (const [id, r] of Object.entries(byId)) {
  t(`${id}: checklist not empty`, () => assert.ok(r.needed.length > 0));
  t(`${id}: every line has a source URL and a quote`, () => {
    for (const d of [...r.needed, ...r.maybe]) for (const l of d.lines) { assert.match(l.url, /^https:\/\//); assert.ok(l.rule.quote.length > 5); }
  });
  t(`${id}: copy counts match certified lines`, () => {
    for (const c of r.copies) {
      const want = lines(r, c.doc).length ? r.needed.find((d) => d.doc === c.doc).lines.filter((l) => l.rule.certified !== false).length : 0;
      assert.equal(c.count, want);
    }
  });
  t(`${id}: a notice for every institution`, () => assert.equal(r.notices.length, r.institutions.length));
}

t("e1: no grant at Westpac under $100,000, but listed as may", () => { assert.ok(!lines(byId.e1, "grant").includes("wbc")); assert.ok(maybe(byId.e1, "grant").includes("wbc")); });
t("e2: ANZ needs a grant at $180,000 sole", () => assert.ok(lines(byId.e2, "grant").includes("anz")));
t("e2: CFS needs a grant when claiming as executor", () => assert.ok(lines(byId.e2, "grant").includes("cfs")));
t("e3: Westpac needs a grant because of the secured loan", () => assert.ok(lines(byId.e3, "grant").includes("wbc")));
t("e3: no will, so NAB asks for proof of relationship", () => assert.ok(lines(byId.e3, "relationship_proof").includes("nab")));
t("e3: NAB asks for proof of death when ADNS wasn't used", () => assert.ok(lines(byId.e3, "death_certificate").includes("nab")));
t("e4: NAB counts the joint deposit too ($115,000)", () => assert.ok(lines(byId.e4, "grant").includes("nab")));
t("e4: CommBank needs a grant to discharge the home loan", () => assert.ok(lines(byId.e4, "grant").includes("cba")));
t("e5: Westpac ignores the joint account ($30,000 sole)", () => assert.ok(!lines(byId.e5, "grant").includes("wbc")));
t("no will: a will is never listed, even as may", () => { const e = { ...estates[1], has_will: false }; const r = merge(e, data); assert.ok(!r.needed.concat(r.maybe).some((d) => d.doc === "will")); });
t("rules: every rule points at a known source and document", () => {
  const ids = new Set(data.sources.map((s) => s.id));
  for (const r of data.rules) { assert.ok(ids.has(r.inst), r.id); assert.ok(r.doc in data.docs, r.id); assert.ok(["always", "if", "may"].includes(r.kind), r.id); }
});
t("rules: ids are unique", () => assert.equal(new Set(data.rules.map((r) => r.id)).size, data.rules.length));
console.log(`\n${n} checks passed`);
