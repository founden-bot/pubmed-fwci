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
  assert.equal(L.fwciText(3014.4), "3,014");
  assert.equal(L.grouped(1234567), "1,234,567");
});

test("the titles that name one paper are asked for, short and cut ones are not", () => {
  assert.deepEqual(L.telling(["Deep learning", "Visualizing Data using t-SNE", "Visualizing data using t-SNE!", "A very long title that Scholar has cut before it e\u2026", "\u57fa\u4e8e\u6df1\u5ea6\u5b66\u4e60\u7684\u56fe\u50cf\u8bc6\u522b\u65b9\u6cd5"]), ["visualizing data using t sne", "\u57fa\u4e8e\u6df1\u5ea6\u5b66\u4e60\u7684\u56fe\u50cf\u8bc6\u522b\u65b9\u6cd5"]);
  assert.equal(L.telling(Array.from({ length: 20 }, (_, i) => `one two three four five ${i}`)).length, 8);
});
test("an author is the profile's owner when no part of the name contradicts it", () => {
  for (const [a, p] of [["Geoffrey E. Hinton", "Geoffrey Hinton"], ["G. Hinton", "Geoffrey Hinton"], ["Hinton Geoffrey", "Geoffrey Hinton"], ["Jose Garcia-Lopez", "Jos\u00e9 Garc\u00eda L\u00f3pez, PhD"], ["Alex Krizhevsky", "Alexander Krizhevsky"]]) assert.equal(L.sameName(a, p), true, `${a} / ${p}`);
  for (const [a, p] of [["Jane Hinton", "Geoffrey Hinton"], ["Geoffrey Smith", "Geoffrey Hinton"], ["Ilya Sutskever", "Geoffrey Hinton"], ["Wei Zhang", "Wei Wang"]]) assert.equal(L.sameName(a, p), false, `${a} / ${p}`);
});
test("the owner is found among the authors of the papers, split records and all", () => {
  const g = (id, key_display_name, count) => ({ key: `https://openalex.org/${id}`, key_display_name, count });
  const groups = [g("A2", "Ilya Sutskever", 9), g("A1", "Geoffrey E. Hinton", 8), g("A3", "G. Hinton", 2), g("A4", "Geoff Hinton", 1), g("A5", "Jane Hinton", 5)];
  assert.deepEqual(L.owners(groups, "Geoffrey Hinton", 8), ["A1", "A3"]);
  assert.deepEqual(L.owners(groups, "Someone Else", 8), []);
  assert.deepEqual(L.owners([g("A1", "Wei Zhang", 7), g("A2", "Li Na", 3)], "\u5f20\u4f1f", 8), ["A1"]);
  assert.deepEqual(L.owners([g("A1", "Wei Zhang", 7), g("A2", "Li Na", 6)], "\u5f20\u4f1f", 8), []);
});
test("a record counts papers, not datasets or repository copies, and one version of an eLife paper", () => {
  const work = (id, title, type, c, fwci, extra) => ({ id: `https://openalex.org/${id}`, title, type, cited_by_count: c, fwci, citation_normalized_percentile: { value: 0.95, is_in_top_1_percent: false, is_in_top_10_percent: c > 5 }, primary_location: { source: { type: "journal" } }, ...extra });
  const r = L.record([
    work("W1", "One <i>good</i> paper", "article", 10, 3),
    work("W2", "Its data", "dataset", 8, 9),
    work("W3", "One good paper", "article", 7, 5, { primary_location: { source: { type: "repository" } } }),
    work("W4", "Versions", "article", 6, 2, { doi: "https://doi.org/10.7554/eLife.91034.3" }),
    work("W5", "Versions", "article", 1, 8, { doi: "https://doi.org/10.7554/eLife.91034" }),
    work("W6", "Too new", "review", 0, null),
  ], 6, 5);
  assert.deepEqual({ q: r.q, w: r.w, m: r.m, k: r.k, all: r.all, top: r.top }, { q: 3, w: 2, m: 2.5, k: 2, all: 6, top: ["W1", "W4"] });
  assert.deepEqual(r.t["one good paper"], ["W1", 3, 10, 10, 0]);
  const twice = L.record([work("W7", "Seen twice", "preprint", 900, null, { primary_location: { source: { type: "repository" } } }), work("W8", "Seen twice", "article", 90, 4)], 2, 5);
  assert.equal(twice.t["seen twice"][0], "W8");
  assert.equal(L.stale({ ...r, at: 100 }, 129), false);
});
test("a row finds its paper by its title, a cut title by its start when only one paper fits", () => {
  const papers = { "deep learning": ["W1"], "a long title about the measurement of small effects in physics": ["W2"], "a long title about the measurement of small effects in biology": ["W3"] };
  assert.deepEqual(L.byTitle("Deep Learning", papers), ["W1"]);
  assert.deepEqual(L.byTitle("A long title about the measurement of small effects in phy\u2026", papers), ["W2"]);
  assert.equal(L.byTitle("A long title about the measurement of small\u2026", papers), null);
  assert.equal(L.byTitle("constructor", papers), null);
});
test("a profile is known by its user number", () => {
  assert.equal(L.profileOf("https://scholar.google.com/citations?hl=en&user=JicYPdAAAAAJ&view_op=list_works"), "JicYPdAAAAAJ");
  assert.equal(L.profileOf("https://scholar.google.com/citations?view_op=search_authors&mauthors=x"), null);
});
test("only a used-up day stops the reading, not requests that came too fast", () => {
  assert.equal(L.isSpent({ reason: "daily_budget" }, "0"), true);
  assert.equal(L.isSpent({ reason: "rate_limit" }, "0"), false);
  assert.equal(L.isSpent(null, "781"), false);
  assert.equal(L.isSpent(null, "0"), true);
  assert.equal(L.isSpent(null, null), false);
});
test("a search result's link gives its identifier", () => {
  const is = {
    "https://journals.aps.org/rmp/abstract/10.1103/RevModPhys.56.579": "doi:10.1103/revmodphys.56.579",
    "https://iopscience.iop.org/article/10.1088/1748-9326/aa5557/meta": "doi:10.1088/1748-9326/aa5557",
    "https://www.emerald.com/insight/content/doi/10.1108/ICS-10-2017-0073/full/html?journalCode=ics": "doi:10.1108/ics-10-2017-0073",
    "https://www.frontiersin.org/journals/chemistry/articles/10.3389/fchem.2022.827563/full": "doi:10.3389/fchem.2022.827563",
    "https://link.springer.com/article/10.1023/B:CJOP.0000044002.05657.04": "doi:10.1023/b:cjop.0000044002.05657.04",
    "https://link.springer.com/content/pdf/10.1007/s10462-020-09825-6.pdf": "doi:10.1007/s10462-020-09825-6",
    "https://www.nature.com/articles/nenergy201510": "doi:10.1038/nenergy201510",
    "https://www.nature.com/articles/s41586-021-03819-2.pdf": "doi:10.1038/s41586-021-03819-2",
    "https://arxiv.org/abs/1706.03762": "doi:10.48550/arxiv.1706.03762",
    "https://arxiv.org/pdf/hep-th/9711200": "doi:10.48550/arxiv.hep-th/9711200",
    "https://pubs.rsc.org/en/content/articlehtml/2022/sc/d2sc00291d": "doi:10.1039/d2sc00291d",
    "https://www.jstor.org/stable/1914185": "doi:10.2307/1914185",
    "https://pmc.ncbi.nlm.nih.gov/articles/PMC3737000/": "pmc:PMC3737000",
    "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC4212203/pdf/x.pdf": "pmc:PMC4212203",
    "https://pubmed.ncbi.nlm.nih.gov/9500320/": "pmid:9500320",
    "https://www.sciencedirect.com/science/article/pii/S0973082614000246": null,
    "https://books.google.com/books?hl=en&id=ZyjW37iGhaQC": null,
    "not an address": null,
  };
  for (const [address, key] of Object.entries(is)) assert.equal(L.keyOf(address), key, address);
});
test("identifiers are asked for kind by kind, titles in one search", () => {
  const list = L.keyAddresses(["doi:10.1/a", "pmc:PMC1", "doi:10.1/b", "pmid:7"]);
  assert.equal(list.length, 3);
  assert.ok(list[0].includes("filter=doi:10.1%2Fa|10.1%2Fb&"));
  assert.ok(list[1].includes("filter=ids.pmcid:PMC1&"));
  assert.ok(L.titlesAddress(["a b", "c d"]).includes(encodeURIComponent('("a b" OR "c d")')));
});
test("the year is the one that ends the source, not one inside a name", () => {
  assert.equal(L.yearOf("GE Hinton, S Osindero\u00a0- Neural computation, 2006 - direct.mit.edu"), 2006);
  assert.equal(L.yearOf("K Beznosov - \u2026 of the 2004 workshop on New security, 2005 - dl.acm.org"), 2005);
  assert.equal(L.yearOf("Y Imry - 2002 - books.google.com"), 2002);
  assert.equal(L.yearOf("DM Asner, T Barnes - arXiv preprint arXiv:0809.1869"), null);
});
test("a result is matched by its identifier, else by its title within two years", () => {
  const work = (id, doi, name, year, fwci, type = "article", source = "journal") => ({ id: `https://openalex.org/${id}`, doi: doi && `https://doi.org/${doi}`, ids: {}, title: name, type, publication_year: year, fwci, cited_by_count: 5, primary_location: { source: { type: source } } });
  const works = [work("W1", "10.1000/A", "One paper about a thing", 2010, 2), work("W2", null, "One paper about another thing", 2017, null, "preprint", "repository"), work("W3", "10.1000/c", "One paper about another thing", 2018, 3.5), work("W4", null, "A title used again and again", 1990, 9)];
  const found = L.matchResults([
    { id: "a", key: "doi:10.1000/a", title: null, year: 2010 },
    { id: "b", key: "doi:10.48550/arxiv.1", title: "one paper about another thing", year: 2017 },
    { id: "c", key: null, title: "a title used again and again", year: 2020 },
  ], works, 9);
  assert.equal(found.get("a").w, "W1");
  assert.equal(found.get("b").w, "W3");
  assert.equal(found.has("c"), false);
});
