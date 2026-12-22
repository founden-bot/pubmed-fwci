import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const L = createRequire(import.meta.url)("../addon/lib.js");

test("a PubMed ID is digits and nothing else", () => {
  assert.equal(L.cleanPmid(" 38308006 "), "38308006");
  for (const x of ["", null, undefined, "PMC123", "38308006|1", "1234567890"]) assert.equal(L.cleanPmid(x), null);
});
test("papers are asked for in groups one call can hold", () => {
  const ids = Array.from({ length: 200 }, (_, i) => String(i + 1));
  assert.deepEqual(L.batches(ids).map((x) => x.length), [80, 80, 40]);
  assert.ok(L.batchAddress(ids.slice(0, 80)).includes("filter=pmid:1|2|3|"));
});
test("each answer goes to the paper asked for, and a double record to the more cited one", () => {
  const work = (id, pmid, c, extra) => ({ id: `https://openalex.org/${id}`, ids: { pmid: `https://pubmed.ncbi.nlm.nih.gov/${pmid}` }, cited_by_count: c, fwci: 2.345, citation_normalized_percentile: { value: 0.931, is_in_top_1_percent: false, is_in_top_10_percent: true }, is_retracted: false, ...extra });
  const found = L.match(["10", "11", "12"], [work("W1", "10", 3), work("W2", "10", 9), work("W3", "11", 0, { fwci: null, citation_normalized_percentile: null }), work("W4", "99", 5)], 5);
  assert.deepEqual(found.get("10"), { w: "W2", f: 2.345, p: 0.931, t: 10, c: 9, r: 0, at: 5 });
  assert.deepEqual(found.get("11"), { w: "W3", f: null, p: null, t: 0, c: 0, r: 0, at: 5 });
  assert.equal(found.has("12"), false);
  assert.equal(found.has("99"), false);
});
test("a figure is kept a month, an unknown paper three days", () => {
  assert.equal(L.stale({ at: 100 }, 129), false);
  assert.equal(L.stale({ at: 100 }, 130), true);
  assert.equal(L.stale({ n: 1, at: 100 }, 102), false);
  assert.equal(L.stale({ n: 1, at: 100 }, 103), true);
  assert.equal(L.stale(undefined, 1), true);
});
test("the largest FWCI comes first, none last, equals in PubMed's order", () => {
  const list = [{ place: 0, record: { f: 1 } }, { place: 1, record: null }, { place: 2, record: { f: 12.5 } }, { place: 3, record: { f: null } }, { place: 4, record: { f: 1 } }, { place: 5, record: { f: 0 } }];
  assert.deepEqual(list.sort(L.byFwci).map((x) => x.place), [2, 0, 4, 5, 1, 3]);
});
test("figures are written the way people read them", () => {
  assert.equal(L.fwciText(3.456), "3.46");
  assert.equal(L.fwciText(131.2), "131");
  assert.equal(L.grouped(1234567), "1,234,567");
});
