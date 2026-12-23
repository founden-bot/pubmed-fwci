/**
 * What the add-on knows without a browser: OpenAlex's addresses, a paper's figures, and how each is written. Every
 * function is pure, so test/lib.test.mjs runs them in Node.
 */
var FwciLib = (() => {
  const API = "https://api.openalex.org";
  /** Papers asked for in one call. OpenAlex takes up to 100 values in one filter; 80 keeps the address short. */
  const BATCH = 80;
  /** Days a figure is kept before it is read again: OpenAlex recounts citations over weeks. */
  const KEEP_DAYS = 30;
  /** Days before a paper OpenAlex did not know is asked for again: new papers arrive there within days. */
  const RETRY_DAYS = 3;
  const FIELDS = "id,ids,fwci,cited_by_count,citation_normalized_percentile,is_retracted";

  const cleanPmid = (raw) => {
    const m = String(raw == null ? "" : raw).trim().match(/^\d{1,9}$/);
    return m ? m[0] : null;
  };

  const batches = (pmids, size = BATCH) => {
    const out = [];
    for (let i = 0; i < pmids.length; i += size) out.push(pmids.slice(i, i + size));
    return out;
  };

  const batchAddress = (pmids) => `${API}/works?filter=pmid:${pmids.join("|")}&per_page=100&select=${FIELDS}`;
  const authorsAddress = (work) => `${API}/works/${work}?select=id,authorships`;
  const countAddress = (work, authors) =>
    `${API}/works?filter=cites:${work}${authors ? `,authorships.author.id:${authors.join("|")}` : ""}&per_page=1&select=id`;

  const tail = (address) => String(address || "").split("/").pop();
  const today = (now = Date.now()) => Math.floor(now / 86400000);

  /** A paper's figures as they are kept: w its OpenAlex number, f FWCI, p percentile, t top 1 or 10, c citations, r retracted. */
  const figures = (work, day) => {
    const p = work.citation_normalized_percentile;
    return {
      w: tail(work.id),
      f: typeof work.fwci === "number" ? work.fwci : null,
      p: p && typeof p.value === "number" ? p.value : null,
      t: p && p.is_in_top_1_percent ? 1 : p && p.is_in_top_10_percent ? 10 : 0,
      c: typeof work.cited_by_count === "number" ? work.cited_by_count : null,
      r: work.is_retracted ? 1 : 0,
      at: day,
    };
  };

  /** The asked-for papers with their figures. One PubMed ID on two OpenAlex records takes the more cited one. */
  const match = (pmids, works, day) => {
    const asked = new Set(pmids);
    const found = new Map();
    for (const work of works || []) {
      const pmid = work.ids && work.ids.pmid ? cleanPmid(tail(work.ids.pmid)) : null;
      if (!pmid || !asked.has(pmid)) continue;
      const record = figures(work, day);
      const kept = found.get(pmid);
      if (!kept || (record.c || 0) > (kept.c || 0)) found.set(pmid, record);
    }
    return found;
  };

  /** Whether a refusal means the day's free allowance is used up, and not that requests came too fast. */
  const isSpent = (body, remaining) => (body && body.reason ? body.reason === "daily_budget" : remaining != null && Number(remaining) <= 0);

  const stale = (record, day = today()) => !record || day - (record.at || 0) >= (record.n ? RETRY_DAYS : KEEP_DAYS);

  const grouped = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const fwciText = (f) => (f == null ? "" : f >= 100 ? grouped(Math.round(f)) : f.toFixed(2));

  /** Which paper comes first when the largest FWCI does: one with no FWCI comes last, and equals keep the page's own order. */
  const byFwci = (a, b) => {
    const x = a.record && a.record.f != null ? a.record.f : -1;
    const y = b.record && b.record.f != null ? b.record.f : -1;
    return y - x || a.place - b.place;
  };

  // ---- A Google Scholar profile ---------------------------------------------------------------------------------------
  /** Titles asked for when looking for a profile's owner: eight say who wrote them all, and make one call. */
  const TITLES = 8;
  /** Papers read of one record: 600, as on frontierresearch.co, so the two show the same figures. */
  const PAGE = 100;
  const PAGES = 6;
  const RECORD_FIELDS = "id,doi,title,type,is_paratext,primary_location,fwci,cited_by_count,citation_normalized_percentile,is_retracted";
  /** OpenAlex types that are papers. Datasets, errata, theses and repository copies are left out of a record's figures. */
  const PAPER_TYPES = new Set(["article", "review", "conference-paper", "book", "book-chapter", "letter", "editorial", "data-paper", "software-paper"]);

  const title = (raw) => String(raw == null ? "" : raw).replace(/<[^>]*>/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  /** Scholar cuts a very long title and ends it with three dots. */
  const isCut = (raw) => /(\u2026|\.\.\.)\s*$/.test(String(raw || ""));
  /** The titles that name one paper: long enough, and whole. */
  const telling = (raws, most = TITLES) => {
    const out = [];
    for (const raw of raws) {
      const t = title(raw);
      const long = t.split(" ").length >= 5 || (/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/.test(t) && t.length >= 8);
      if (long && t.length <= 250 && !isCut(raw) && !out.includes(t)) out.push(t);
      if (out.length === most) break;
    }
    return out;
  };
  const ownersAddress = (titles) =>
    `${API}/works?filter=title.search:${encodeURIComponent(`(${titles.map((t) => `"${t}"`).join(" OR ")})`)}&group_by=authorships.author.id`;

  const nameParts = (name) =>
    String(name || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^\p{L}]+/u).filter(Boolean);
  /**
   * Whether an author's name can be the profile's: they share a whole name, and no other part contradicts it. "G. Hinton"
   * and "Geoffrey E. Hinton" fit "Geoffrey Hinton"; "Jane Hinton" does not.
   */
  const sameName = (author, profile) => {
    const a = nameParts(author);
    const p = nameParts(profile);
    const whole = a.filter((x) => x.length > 1 && p.includes(x)).length;
    if (!whole) return false;
    if (a.length === 1 || p.length === 1) return true;
    const fits = (x) => p.some((y) => x === y || (x.length > 2 && y.startsWith(x)) || (y.length > 2 && x.startsWith(y)) || ((x.length === 1 || y.length === 1) && x[0] === y[0]));
    // A middle name or initial may stand on one side only, but a second part has to fit.
    const others = a.filter((x) => !p.includes(x));
    return whole > 1 || others.some(fits);
  };
  const latin = (name) => /[a-z]{2}/i.test(String(name || "").normalize("NFKD"));

  /**
   * The OpenAlex records of a profile's owner: the authors of its papers who carry its name. One person split over several
   * records is read as one. A name in another script is matched by the papers alone: the owner is on all of them, and a
   * co-author on clearly fewer.
   */
  const owners = (groups, profile, asked) => {
    const list = (groups || [])
      .map((g) => ({ id: tail(g.key), name: g.key_display_name, n: g.count }))
      .filter((g) => /^A\d+$/.test(g.id))
      .sort((a, b) => b.n - a.n);
    const need = asked > 2 ? 2 : 1;
    const named = list.filter((g) => g.n >= need && sameName(g.name, profile));
    if (named.length) return named.slice(0, 4).map((g) => g.id);
    if (!latin(profile) && list[0] && list[0].n >= 3 && (!list[1] || list[1].n <= list[0].n * 0.6)) return [list[0].id];
    return [];
  };

  const recordAddress = (authors, page) =>
    `${API}/works?filter=authorships.author.id:${authors.join("|")}&sort=cited_by_count:desc&per_page=${PAGE}&page=${page}&select=${RECORD_FIELDS}`;
  const citingAddress = (works, authors) =>
    `${API}/works?filter=cites:${works.join("|")}${authors ? `,authorships.author.id:${authors.join("|")}` : ""}&per_page=1&select=id`;

  /**
   * One record from its works, by the rules frontierresearch.co uses: a paper is a journal article, review, conference
   * paper, book, chapter or letter that is not a repository's copy, and of eLife's versions of one paper the most cited
   * counts. t holds each paper's figures by its title, q how many
   * papers count, m their mean FWCI over the w that have one, k those in the most cited 10%, all the record's works.
   */
  const record = (works, total, day) => {
    const byTitle = {};
    const ranks = {};
    const versions = new Set();
    const values = [];
    const out = { at: day, q: 0, k: 0, k1: 0, m: null, w: 0, r: 0, all: total, top: [], t: byTitle };
    for (const work of works) {
      const f = figures(work, day);
      const source = work.primary_location && work.primary_location.source;
      const paper = PAPER_TYPES.has(work.type) && !work.is_paratext && !(source && source.type === "repository");
      // A title OpenAlex holds twice (a preprint and its article) shows the article: a paper first, then one with an FWCI.
      const name = title(work.title);
      const rank = (paper ? 2 : 0) + (f.f != null ? 1 : 0);
      if (name && (!Object.prototype.hasOwnProperty.call(ranks, name) || rank > ranks[name])) {
        ranks[name] = rank;
        byTitle[name] = [f.w, f.f, f.t, f.c, f.r];
      }
      if (!paper) continue;
      const elife = String(work.doi || "").toLowerCase().match(/10\.7554\/elife\.\d+/);
      if (elife) {
        if (versions.has(elife[0])) continue;
        versions.add(elife[0]);
      }
      out.q++;
      if (f.t) out.k++;
      if (f.t === 1) out.k1++;
      if (f.r) out.r++;
      if (f.f != null) values.push(f.f);
      if (f.c > 0 && out.top.length < PAGE) out.top.push(f.w);
    }
    out.w = values.length;
    if (values.length) out.m = values.reduce((a, b) => a + b, 0) / values.length;
    return out;
  };

  /** A row's paper: its whole title, or the only paper whose title starts with a cut one. */
  const byTitle = (raw, papers) => {
    const t = title(raw);
    if (!t) return null;
    if (Object.prototype.hasOwnProperty.call(papers, t)) return papers[t];
    if (!isCut(raw) || t.length < 30) return null;
    const hits = Object.keys(papers).filter((k) => k.startsWith(t));
    return hits.length === 1 ? papers[hits[0]] : null;
  };
  // ---- Google Scholar's search results ----------------------------------------------------------------------------------
  /** Below this share of the network's free day, titles are looked up only when the reader asks: they cost ten times an identifier. */
  const SPARE = 0.4;
  const RESULT_FIELDS = "id,doi,ids,title,type,publication_year,primary_location,fwci,cited_by_count,citation_normalized_percentile,is_retracted";

  /** The identifier a result's own link carries: "doi:...", "pmc:..." or "pmid:...", or null. */
  const keyOf = (address) => {
    let url;
    try { url = new URL(address); } catch (e) { return null; }
    const host = url.hostname.replace(/^www\./, "").toLowerCase();
    let path = url.pathname;
    try { path = decodeURIComponent(path); } catch (e) { /* An address that is not percent-encoded is read as it is. */ }
    if (host.endsWith("ncbi.nlm.nih.gov")) {
      const pmc = path.match(/\/(PMC\d+)/i);
      const pmid = host.startsWith("pubmed") ? path.match(/^\/(\d{1,9})\/?$/) : path.match(/^\/pubmed\/(\d{1,9})\/?$/);
      return pmc ? `pmc:${pmc[1].toUpperCase()}` : pmid ? `pmid:${pmid[1]}` : null;
    }
    const doi = path.match(/10\.\d{4,9}\/[^\s?#]+/);
    if (doi) {
      let d = doi[0].toLowerCase().replace(/\/+$/, "");
      for (let last = null; last !== d; ) {
        last = d;
        d = d.replace(/\/(full|abstract|abs|meta|pdf|epdf|html|fulltext|full-text|summary|references)$/, "").replace(/\.(pdf|full|abstract|html)$/, "");
      }
      return /[|,"]/.test(d) ? null : `doi:${d}`;
    }
    if (host === "nature.com") {
      const m = path.match(/^\/articles\/([\w.-]+?)(?:\.pdf)?$/);
      return m ? `doi:10.1038/${m[1].toLowerCase()}` : null;
    }
    if (host.endsWith("arxiv.org")) {
      const m = path.match(/^\/(?:abs|pdf|html)\/((?:[a-z-]+(?:\.[a-z]{2})?\/\d{7})|(?:\d{4}\.\d{4,5}))/i);
      return m ? `doi:10.48550/arxiv.${m[1].toLowerCase()}` : null;
    }
    if (host === "pubs.rsc.org") {
      const m = path.match(/\/([a-z]\d[a-z]{2}\d{5}[a-z0-9])$/i);
      return m ? `doi:10.1039/${m[1].toLowerCase()}` : null;
    }
    if (host === "jstor.org") {
      const m = path.match(/^\/stable\/(\d+)$/);
      return m ? `doi:10.2307/${m[1]}` : null;
    }
    return null;
  };

  /** The year in a result's second line, "GE Hinton, S Osindero - Neural computation, 2006 - MIT Press". */
  const yearOf = (byline) => {
    const all = String(byline || "").match(/(?<![\w.:/])(?:1[89]|20)\d{2}(?=\s*(?:-|\u2013|$))/g);
    return all ? Number(all[all.length - 1]) : null;
  };

  const KINDS = { doi: "doi", pmc: "ids.pmcid", pmid: "pmid" };
  /** One address per kind of identifier, since OpenAlex joins different filters with "and". */
  const keyAddresses = (keys) =>
    Object.entries(KINDS).flatMap(([kind, filter]) => {
      const own = keys.filter((k) => k.startsWith(`${kind}:`)).map((k) => encodeURIComponent(k.slice(kind.length + 1)));
      return own.length ? [`${API}/works?filter=${filter}:${own.join("|")}&per_page=50&select=${RESULT_FIELDS}`] : [];
    });
  const titlesAddress = (titles) =>
    `${API}/works?filter=title.search:${encodeURIComponent(`(${titles.map((t) => `"${t}"`).join(" OR ")})`)}&per_page=100&select=${RESULT_FIELDS}`;

  /** The identifiers a work answers to, written as keyOf writes them. */
  const keysOf = (work) => {
    const out = [];
    const doi = String(work.doi || "").toLowerCase().match(/10\.\d{4,9}\/.+/);
    if (doi) out.push(`doi:${doi[0]}`);
    const pmc = work.ids && String(work.ids.pmcid || "").match(/(\d+)\/?$/);
    if (pmc) out.push(`pmc:PMC${pmc[1]}`);
    const pmid = work.ids && work.ids.pmid ? cleanPmid(tail(work.ids.pmid)) : null;
    if (pmid) out.push(`pmid:${pmid}`);
    return out;
  };
  /** Of several works one result could be, the paper before a repository's copy, then one with an FWCI, then the more cited. */
  const worth = (work) => {
    const source = work.primary_location && work.primary_location.source;
    return (PAPER_TYPES.has(work.type) && !(source && source.type === "repository") ? 2 : 0) + (typeof work.fwci === "number" ? 1 : 0);
  };
  const better = (a, b) => !b || (worth(a) - worth(b) || (a.cited_by_count || 0) - (b.cited_by_count || 0)) > 0;

  /**
   * Which work each result is. By its identifier when it has one, else by its whole title when the years are at most two
   * apart (a preprint and its article): a title shared by papers years apart names neither.
   */
  const matchResults = (results, works, day) => {
    const byKey = new Map();
    const byName = new Map();
    for (const work of works || []) {
      for (const key of keysOf(work)) if (better(work, byKey.get(key))) byKey.set(key, work);
      const name = title(work.title);
      if (name) byName.set(name, [...(byName.get(name) || []), work]);
    }
    const found = new Map();
    for (const result of results) {
      let work = result.key ? byKey.get(result.key) : null;
      if (!work && result.title) {
        for (const other of byName.get(result.title) || []) {
          if (result.year && other.publication_year && Math.abs(result.year - other.publication_year) > 2) continue;
          if (better(other, work)) work = other;
        }
      }
      if (work) found.set(result.id, figures(work, day));
    }
    return found;
  };

  const profileOf = (address) => {
    const m = String(address || "").match(/[?&]user=([\w-]{12})(?:[&#]|$)/);
    return m ? m[1] : null;
  };

  return {
    TITLES, PAGE, PAGES, title, isCut, telling, ownersAddress, sameName, owners, recordAddress, citingAddress, record, byTitle, profileOf,
    SPARE, keyOf, yearOf, keyAddresses, titlesAddress, matchResults,
    BATCH, KEEP_DAYS, RETRY_DAYS, cleanPmid, batches, batchAddress, authorsAddress, countAddress, tail, today, figures,
    match, isSpent, stale, fwciText, grouped, byFwci,
  };
})();
if (typeof module !== "undefined") module.exports = FwciLib;
