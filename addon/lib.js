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

  const stale = (record, day = today()) => !record || day - (record.at || 0) >= (record.n ? RETRY_DAYS : KEEP_DAYS);

  const fwciText = (f) => (f == null ? "" : f >= 100 ? String(Math.round(f)) : f.toFixed(2));
  const grouped = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

  /** Which paper comes first when the largest FWCI does: one with no FWCI comes last, and equals keep PubMed's order. */
  const byFwci = (a, b) => {
    const x = a.record && a.record.f != null ? a.record.f : -1;
    const y = b.record && b.record.f != null ? b.record.f : -1;
    return y - x || a.place - b.place;
  };

  return {
    BATCH, KEEP_DAYS, RETRY_DAYS, cleanPmid, batches, batchAddress, authorsAddress, countAddress, tail, today, figures,
    match, stale, fwciText, grouped, byFwci,
  };
})();
if (typeof module !== "undefined") module.exports = FwciLib;
