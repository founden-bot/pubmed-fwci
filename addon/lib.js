/**
 * What the add-on knows without a browser: OpenAlex's addresses, a paper's figures, and how each is written. Every
 * function is pure, so test/lib.test.mjs runs them in Node. Papers are named by their PubMed ID throughout.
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
  const telling = (raws) => {
    const out = [];
    for (const raw of raws) {
      const t = title(raw);
      const long = t.split(" ").length >= 5 || (/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/.test(t) && t.length >= 8);
      if (long && t.length <= 250 && !isCut(raw) && !out.includes(t)) out.push(t);
      if (out.length === TITLES) break;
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
  const profileOf = (address) => {
    const m = String(address || "").match(/[?&]user=([\w-]{12})(?:[&#]|$)/);
    return m ? m[1] : null;
  };

  return {
    TITLES, PAGE, PAGES, title, isCut, telling, ownersAddress, sameName, owners, recordAddress, citingAddress, record, byTitle, profileOf,
    BATCH, KEEP_DAYS, RETRY_DAYS, cleanPmid, batches, batchAddress, authorsAddress, countAddress, tail, today, figures,
    match, isSpent, stale, fwciText, grouped, byFwci,
  };
})();
if (typeof module !== "undefined") module.exports = FwciLib;
