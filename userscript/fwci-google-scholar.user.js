// ==UserScript==
// @name         FWCI for Google Scholar, PubMed, arXiv, bioRxiv & medRxiv, by Frontier
// @name:zh-CN   Google Scholar、PubMed、arXiv、bioRxiv 与 medRxiv 论文 FWCI 显示（Frontier）
// @namespace    https://frontierresearch.co
// @version      1.3.0
// @description  Shows each paper's field-weighted citation impact (FWCI), citation percentile, citations, independent citations and retraction warnings on Google Scholar profiles, search results, PubMed, arXiv, bioRxiv and medRxiv, with one-click sorting by FWCI and direct links to grant, tenure and EB-1A citation dossiers.
// @description:zh-CN 在 Google Scholar 学者主页与检索结果、PubMed、arXiv、bioRxiv 与 medRxiv 页面直接显示每篇论文的 FWCI（领域加权引用影响力）、引用百分位、被引次数、他引比例和撤稿提醒，并支持一键按 FWCI 排序及直达基金、职称与 EB-1A 引用报告预览。
// @author       Frontier (frontierresearch.co)
// @homepageURL  https://frontierresearch.co/tools/fwci-google-scholar
// @supportURL   https://github.com/founden-bot/pubmed-fwci/issues
// @license      MIT
// @match        https://scholar.google.com/*
// @match        https://scholar.google.co.uk/*
// @match        https://scholar.google.de/*
// @match        https://scholar.google.ca/*
// @match        https://scholar.google.com.au/*
// @match        https://scholar.google.fr/*
// @match        https://scholar.google.co.jp/*
// @match        https://scholar.google.com.hk/*
// @match        https://scholar.google.com.tw/*
// @match        https://scholar.google.com.sg/*
// @match        https://scholar.google.nl/*
// @match        https://scholar.google.es/*
// @match        https://scholar.google.it/*
// @match        https://scholar.google.ch/*
// @match        https://scholar.google.se/*
// @match        https://scholar.google.co.kr/*
// @match        https://scholar.google.com.br/*
// @match        https://pubmed.ncbi.nlm.nih.gov/*
// @match        https://arxiv.org/abs/*
// @match        https://www.biorxiv.org/content/*
// @match        https://biorxiv.org/content/*
// @match        https://www.medrxiv.org/content/*
// @match        https://medrxiv.org/content/*
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_listValues
// @grant        GM_addStyle
// @connect      api.openalex.org
// @run-at       document-idle
// ==/UserScript==

/* global GM_xmlhttpRequest, GM_getValue, GM_setValue, GM_deleteValue, GM_listValues, GM_addStyle */

(() => {
  "use strict";

  const CSS = `
.fwcipm { box-sizing: border-box; font-size: 14px; line-height: 1.45; color: #212121; }
.fwcipm * { box-sizing: border-box; }
.fwcipm a.fwcipm-link { color: #1d4ed8; text-decoration: none; background: none; }
.fwcipm a.fwcipm-link:hover, .fwcipm a.fwcipm-link:focus-visible { text-decoration: underline; }
.fwcipm a.fwcipm-link::after { content: none; }
.fwcipm-line { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 12px; margin: 4px 0; font-variant-numeric: tabular-nums; }
.fwcipm-line .fwcipm-lead { font-weight: 600; }
.fwcipm-part { color: #4b5563; }
.fwcipm-top { color: #212121; font-weight: 600; }
.fwcipm-retracted, .fwcipm-alert { color: #b91c1c; font-weight: 600; }
.fwcipm-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; margin: 0 0 16px; padding: 10px 0; border-top: 1px solid #d6d7d9; border-bottom: 1px solid #d6d7d9; }
.fwcipm-bar .fwcipm-word { flex: 1 1 260px; }
.fwcipm button.fwcipm-button { margin: 0; padding: 6px 14px; width: auto; border: 1px solid #1d4ed8; border-radius: 6px; background: #fff; color: #1d4ed8; font: inherit; font-weight: 600; cursor: pointer; }
.fwcipm button.fwcipm-button:hover { background: #eff4ff; }
.fwcipm button.fwcipm-button:focus-visible { outline: 2px solid #1d4ed8; outline-offset: 2px; }
.fwcipm-word, .fwcipm-label { color: #4b5563; }
.fwcipm-panel { margin: 16px 0 24px; padding: 16px; border: 1px solid #d6d7d9; border-radius: 8px; background: #fff; }
.fwcipm-panel p { margin: 10px 0 0; padding: 0; font-size: inherit; line-height: inherit; }
.fwcipm-panel h2.fwcipm-heading { margin: 0; padding: 0; border: 0; font-size: 16px; line-height: 1.3; font-weight: 600; color: #212121; }
.fwcipm-figures { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 14px 20px; margin-top: 12px; }
.fwcipm-value { font-size: 20px; line-height: 1.25; font-weight: 600; font-variant-numeric: tabular-nums; }
.fwcipm-first .fwcipm-value { color: #1d4ed8; }
.fwcipm-figure .fwcipm-word { font-size: 13px; line-height: 1.4; }
.fwcipm-next { display: flex; flex-wrap: wrap; gap: 4px 20px; padding-top: 10px !important; border-top: 1px solid #e5e7eb; }
.fwcipm-strong { font-weight: 600; }
.fwcipm-source { font-size: 12px !important; color: #6b7280; }
.fwcipm-record { margin: 0 16px 16px; text-align: left; }
.fwcipm-record button.fwcipm-button { margin-top: 12px; }
.gsc_a_t .fwcipm-line { font-size: 13px; margin: 2px 0 0; text-transform: none; }
@media print { .fwcipm-bar { display: none; } }
.gs_ri .fwcipm-line { font-size: 13px; margin: 4px 0 2px; }
.fwcipm-results { font-size: 13px; }
.fwcipm button.fwcipm-button:disabled { opacity: 0.6; cursor: default; }
`;

  function injectStyle(css) {
    if (typeof GM_addStyle === "function") {
      GM_addStyle(css);
      return;
    }
    const style = document.createElement("style");
    style.textContent = css;
    (document.head || document.documentElement).appendChild(style);
  }

  // ---- Pure OpenAlex library (same logic as founden-bot/pubmed-fwci addon/lib.js) ----
  const FwciLib = (() => {
    const API = "https://api.openalex.org";
    const BATCH = 80;
    const KEEP_DAYS = 30;
    const RETRY_DAYS = 3;
    const FIELDS = "id,ids,fwci,cited_by_count,citation_normalized_percentile,is_retracted";

    const cleanPmid = (raw) => {
      const m = String(raw == null ? "" : raw).trim().match(/^\d{1,9}$/);
      return m ? m[0] : null;
    };

    const cleanArxiv = (raw) => {
      const m = String(raw == null ? "" : raw).trim().match(/^((?:[a-z-]+(?:\.[a-z]{2})?\/\d{7})|(?:\d{4}\.\d{4,5}))(?:v\d+)?$/i);
      return m ? m[1].toLowerCase() : null;
    };

    const cleanPreprintDoi = (raw) => {
      const s = String(raw == null ? "" : raw).trim().replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, "").replace(/^doi:\s*/i, "");
      const m = s.match(/(10\.\d{4,9}\/[^\s?#]+?)(?:v\d+)?(?:\.(?:full|abstract|article-info|article-metrics))?$/i);
      return m ? m[1].toLowerCase().replace(/[.,;]+$/, "") : null;
    };

    const batches = (ids, size = BATCH) => {
      const out = [];
      for (let i = 0; i < ids.length; i += size) out.push(ids.slice(i, i + size));
      return out;
    };

    const batchAddress = (pmids) => `${API}/works?filter=pmid:${pmids.join("|")}&per_page=100&select=${FIELDS}`;
    const arxivAddress = (arxivId) => `${API}/works?filter=doi:${encodeURIComponent(`10.48550/arxiv.${arxivId}`)}&per_page=5&select=${FIELDS}`;
    const doiAddress = (doi) => `${API}/works?filter=doi:${encodeURIComponent(doi)}&per_page=5&select=${FIELDS}`;
    const authorsAddress = (work) => `${API}/works/${work}?select=id,authorships`;
    const countAddress = (work, authors) =>
      `${API}/works?filter=cites:${work}${authors ? `,authorships.author.id:${authors.join("|")}` : ""}&per_page=1&select=id`;

    const tail = (address) => String(address || "").split("/").pop();
    const today = (now = Date.now()) => Math.floor(now / 86400000);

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

    const isSpent = (body, remaining) =>
      body && body.reason ? body.reason === "daily_budget" : remaining != null && Number(remaining) <= 0;

    const stale = (record, day = today()) => !record || day - (record.at || 0) >= (record.n ? RETRY_DAYS : KEEP_DAYS);
    const grouped = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    const fwciText = (f) => (f == null ? "" : f >= 100 ? grouped(Math.round(f)) : f.toFixed(2));

    const byFwci = (a, b) => {
      const x = a.record && a.record.f != null ? a.record.f : -1;
      const y = b.record && b.record.f != null ? b.record.f : -1;
      return y - x || a.place - b.place;
    };

    const TITLES = 8;
    const PAGE = 100;
    const PAGES = 6;
    const RECORD_FIELDS = "id,doi,title,type,is_paratext,primary_location,fwci,cited_by_count,citation_normalized_percentile,is_retracted";
    const PAPER_TYPES = new Set([
      "article",
      "review",
      "conference-paper",
      "book",
      "book-chapter",
      "letter",
      "editorial",
      "data-paper",
      "software-paper",
    ]);

    const title = (raw) =>
      String(raw == null ? "" : raw)
        .replace(/<[^>]*>/g, "")
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .trim();

    const isCut = (raw) => /(\u2026|\.\.\.)\s*$/.test(String(raw || ""));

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
      String(name || "")
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .split(/[^\p{L}]+/u)
        .filter(Boolean);

    const sameName = (author, profile) => {
      const a = nameParts(author);
      const p = nameParts(profile);
      const whole = a.filter((x) => x.length > 1 && p.includes(x)).length;
      if (!whole) return false;
      if (a.length === 1 || p.length === 1) return true;
      const fits = (x) =>
        p.some(
          (y) =>
            x === y ||
            (x.length > 2 && y.startsWith(x)) ||
            (y.length > 2 && x.startsWith(y)) ||
            ((x.length === 1 || y.length === 1) && x[0] === y[0]),
        );
      const others = a.filter((x) => !p.includes(x));
      return whole > 1 || others.some(fits);
    };

    const latin = (name) => /[a-z]{2}/i.test(String(name || "").normalize("NFKD"));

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

    const byTitle = (raw, papers) => {
      const t = title(raw);
      if (!t || !papers) return null;
      if (Object.prototype.hasOwnProperty.call(papers, t)) return papers[t];
      if (!isCut(raw) || t.length < 30) return null;
      const hits = Object.keys(papers).filter((k) => k.startsWith(t));
      return hits.length === 1 ? papers[hits[0]] : null;
    };

    const SPARE = 0.4;
    const RESULT_FIELDS = "id,doi,ids,title,type,publication_year,primary_location,fwci,cited_by_count,citation_normalized_percentile,is_retracted";

    const keyOf = (address) => {
      let url;
      try {
        url = new URL(address);
      } catch {
        return null;
      }
      const host = url.hostname.replace(/^www\./, "").toLowerCase();
      let path = url.pathname;
      try {
        path = decodeURIComponent(path);
      } catch {
        // Keep raw pathname when not percent-encoded.
      }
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
          d = d
            .replace(/\/(full|abstract|abs|meta|pdf|epdf|html|fulltext|full-text|summary|references)$/, "")
            .replace(/\.(pdf|full|abstract|html)$/, "");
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

    const yearOf = (byline) => {
      const all = String(byline || "").match(/(?<![\w.:/])(?:1[89]|20)\d{2}(?=\s*(?:-|\u2013|$))/g);
      return all ? Number(all[all.length - 1]) : null;
    };

    const KINDS = { doi: "doi", pmc: "ids.pmcid", pmid: "pmid" };
    const keyAddresses = (keys) =>
      Object.entries(KINDS).flatMap(([kind, filter]) => {
        const own = keys.filter((k) => k.startsWith(`${kind}:`)).map((k) => encodeURIComponent(k.slice(kind.length + 1)));
        return own.length ? [`${API}/works?filter=${filter}:${own.join("|")}&per_page=50&select=${RESULT_FIELDS}`] : [];
      });

    const titlesAddress = (titles) =>
      `${API}/works?filter=title.search:${encodeURIComponent(`(${titles.map((t) => `"${t}"`).join(" OR ")})`)}&per_page=100&select=${RESULT_FIELDS}`;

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

    const worth = (work) => {
      const source = work.primary_location && work.primary_location.source;
      return (PAPER_TYPES.has(work.type) && !(source && source.type === "repository") ? 2 : 0) + (typeof work.fwci === "number" ? 1 : 0);
    };
    const better = (a, b) => !b || (worth(a) - worth(b) || (a.cited_by_count || 0) - (b.cited_by_count || 0)) > 0;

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
      TITLES,
      PAGE,
      PAGES,
      title,
      isCut,
      telling,
      ownersAddress,
      sameName,
      owners,
      recordAddress,
      citingAddress,
      record,
      byTitle,
      profileOf,
      SPARE,
      keyOf,
      yearOf,
      keyAddresses,
      titlesAddress,
      matchResults,
      BATCH,
      KEEP_DAYS,
      RETRY_DAYS,
      cleanPmid,
      cleanArxiv,
      cleanPreprintDoi,
      batches,
      batchAddress,
      arxivAddress,
      doiAddress,
      authorsAddress,
      countAddress,
      tail,
      today,
      figures,
      match,
      isSpent,
      stale,
      fwciText,
      grouped,
      byFwci,
      better,
    };
  })();

  // ---- Storage (GM_getValue/GM_setValue with localStorage fallback) ----
  const PREFIX = "fwcipm:";
  function storeGet(key) {
    try {
      if (typeof GM_getValue === "function") {
        const raw = GM_getValue(PREFIX + key, null);
        return typeof raw === "string" ? JSON.parse(raw) : raw;
      }
      const raw = localStorage.getItem(PREFIX + key);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }
  function storeSet(key, value) {
    try {
      const encoded = JSON.stringify(value);
      if (typeof GM_setValue === "function") GM_setValue(PREFIX + key, encoded);
      else localStorage.setItem(PREFIX + key, encoded);
    } catch {
      // Storage full or disabled; continue without caching.
    }
  }
  function pruneOldCache() {
    try {
      const day = FwciLib.today();
      if (typeof GM_listValues === "function" && typeof GM_deleteValue === "function") {
        for (const k of GM_listValues()) {
          if (!k.startsWith(PREFIX)) continue;
          const v = storeGet(k.slice(PREFIX.length));
          if (v && FwciLib.stale(v, day)) GM_deleteValue(k);
        }
      }
    } catch {
      // Best-effort cleanup.
    }
  }

  // ---- OpenAlex client (GM_xmlhttpRequest with fetch fallback, 150 ms pacing) ----
  let spentUntil = 0;
  let left = null;
  let nextTurn = 0;
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));

  async function turn() {
    const now = Date.now();
    const at = Math.max(now, nextTurn);
    nextTurn = at + 150;
    if (at > now) await wait(at - now);
  }

  function parseHeaders(raw) {
    const map = {};
    for (const line of String(raw || "").split(/\r?\n/)) {
      const idx = line.indexOf(":");
      if (idx > 0) map[line.slice(0, idx).trim().toLowerCase()] = line.slice(idx + 1).trim();
    }
    return map;
  }

  function rawGet(address) {
    if (typeof GM_xmlhttpRequest === "function") {
      return new Promise((resolve, reject) => {
        GM_xmlhttpRequest({
          method: "GET",
          url: address,
          headers: { Accept: "application/json" },
          anonymous: true,
          timeout: 20000,
          onload: (res) => resolve({ status: res.status, headers: parseHeaders(res.responseHeaders), text: res.responseText }),
          onerror: () => reject(new Error("network")),
          ontimeout: () => reject(new Error("timeout")),
        });
      });
    }
    return fetch(address, {
      headers: { Accept: "application/json" },
      credentials: "omit",
      referrerPolicy: "no-referrer",
      signal: AbortSignal.timeout(20000),
    }).then(async (res) => {
      const headers = {};
      res.headers.forEach((v, k) => {
        headers[k.toLowerCase()] = v;
      });
      return { status: res.status, headers, text: await res.text() };
    });
  }

  async function call(address) {
    for (let attempt = 0; ; attempt++) {
      if (Date.now() < spentUntil) return { ok: false, state: "spent" };
      await turn();
      let res;
      try {
        res = await rawGet(address);
      } catch {
        return { ok: false, state: "offline" };
      }
      const limit = Number(res.headers["x-ratelimit-limit"]);
      const remaining = res.headers["x-ratelimit-remaining"];
      if (limit > 0 && remaining != null) left = Number(remaining) / limit;
      if (res.status === 429) {
        let body = null;
        try {
          body = JSON.parse(res.text);
        } catch {
          body = null;
        }
        if (FwciLib.isSpent(body, remaining)) {
          spentUntil = Date.now() + Math.min(Number(res.headers["x-ratelimit-reset"]) || 3600, 86400) * 1000;
          return { ok: false, state: "spent" };
        }
        if (attempt === 3) return { ok: false, state: "offline" };
        await wait(1000 * (attempt + 1));
        continue;
      }
      if (res.status < 200 || res.status >= 300) return { ok: false, state: "offline" };
      try {
        return { ok: true, data: JSON.parse(res.text) };
      } catch {
        return { ok: false, state: "offline" };
      }
    }
  }

  async function fetchPapers(asked) {
    const pmids = [...new Set((asked || []).map(FwciLib.cleanPmid).filter(Boolean))].slice(0, 400);
    const day = FwciLib.today();
    const records = {};
    const missing = [];
    for (const id of pmids) {
      const kept = storeGet(`p:${id}`);
      if (FwciLib.stale(kept, day)) missing.push(id);
      else records[id] = kept;
    }
    let state = "read";
    for (const group of FwciLib.batches(missing)) {
      const res = await call(FwciLib.batchAddress(group));
      if (!res.ok) {
        state = res.state;
        for (const id of group) {
          const kept = storeGet(`p:${id}`);
          if (kept) records[id] = kept;
        }
        continue;
      }
      const found = FwciLib.match(group, res.data.results, day);
      for (const id of group) {
        records[id] = found.get(id) || { n: 1, at: day };
        storeSet(`p:${id}`, records[id]);
      }
    }
    return { records, state, until: spentUntil };
  }

  async function fetchArxivPaper(arxivId, publishedDoi) {
    const day = FwciLib.today();
    const key = `x:${arxivId}`;
    const kept = storeGet(key);
    if (!FwciLib.stale(kept, day)) return { record: kept.n ? null : kept, state: "read", until: spentUntil };
    const urls = [];
    if (publishedDoi) urls.push(FwciLib.doiAddress(publishedDoi));
    urls.push(FwciLib.arxivAddress(arxivId));
    let state = "read";
    let best = null;
    for (const u of urls) {
      const res = await call(u);
      if (!res.ok) {
        state = res.state;
        continue;
      }
      for (const w of res.data.results || []) {
        if (FwciLib.better(w, best)) best = w;
      }
      if (best && typeof best.fwci === "number") break;
    }
    if (best) {
      const rec = FwciLib.figures(best, day);
      storeSet(key, rec);
      return { record: rec, state: "read", until: spentUntil };
    }
    if (state === "read") storeSet(key, { n: 1, at: day });
    return { record: kept && !kept.n ? kept : null, state, until: spentUntil };
  }

  async function fetchPreprintPaper(preprintDoi, publishedDoi) {
    const day = FwciLib.today();
    const key = `b:${preprintDoi}`;
    const kept = storeGet(key);
    if (!FwciLib.stale(kept, day)) return { record: kept.n ? null : kept, state: "read", until: spentUntil };
    const urls = [];
    if (publishedDoi && publishedDoi !== preprintDoi) urls.push(FwciLib.doiAddress(publishedDoi));
    urls.push(FwciLib.doiAddress(preprintDoi));
    let state = "read";
    let best = null;
    for (const u of urls) {
      const res = await call(u);
      if (!res.ok) {
        state = res.state;
        continue;
      }
      for (const w of res.data.results || []) {
        if (FwciLib.better(w, best)) best = w;
      }
      if (best && typeof best.fwci === "number") break;
    }
    if (best) {
      const rec = FwciLib.figures(best, day);
      storeSet(key, rec);
      return { record: rec, state: "read", until: spentUntil };
    }
    if (state === "read") storeSet(key, { n: 1, at: day });
    return { record: kept && !kept.n ? kept : null, state, until: spentUntil };
  }

  async function fetchDetail(work) {
    if (!/^W\d+$/.test(work || "")) return null;
    const key = `d:${work}`;
    const kept = storeGet(key);
    if (!FwciLib.stale(kept)) return kept;
    const res = await call(FwciLib.authorsAddress(work));
    if (!res.ok) return kept || null;
    const ids = [];
    const authors = [];
    for (const a of res.data.authorships || []) {
      const id = a.author && a.author.id ? FwciLib.tail(a.author.id) : null;
      if (!id || ids.includes(id)) continue;
      ids.push(id);
      authors.push([id, a.author.display_name || a.raw_author_name || id]);
    }
    const out = {
      a: authors.length > 4 ? [...authors.slice(0, 3), authors[authors.length - 1]] : authors,
      m: Math.max(0, authors.length - 4),
      o: null,
      c: null,
      at: FwciLib.today(),
    };
    if (ids.length > 0 && ids.length < 100) {
      const [all, own] = await Promise.all([call(FwciLib.countAddress(work)), call(FwciLib.countAddress(work, ids))]);
      if (!all.ok || !own.ok) return out;
      out.c = all.data.meta.count;
      out.o = Math.max(0, all.data.meta.count - own.data.meta.count);
    }
    storeSet(key, out);
    return out;
  }

  async function fetchProfile({ user, name, titles }) {
    if (!/^[\w-]{12}$/.test(user || "")) return null;
    const key = `s:${user}`;
    const kept = storeGet(key);
    if (!FwciLib.stale(kept)) return { record: kept, state: "read", until: spentUntil };
    const asked = FwciLib.telling(titles || []);
    if (!asked.length) return { record: null, state: "read", until: spentUntil };
    const found = await call(FwciLib.ownersAddress(asked));
    if (!found.ok) return { record: kept || null, state: found.state, until: spentUntil };
    const ids = FwciLib.owners(found.data.group_by, name, asked.length);
    if (!ids.length) return { record: null, state: "read", until: spentUntil };
    const first = await call(FwciLib.recordAddress(ids, 1));
    if (!first.ok) return { record: null, state: first.state, until: spentUntil };
    const total = first.data.meta.count;
    const pages = Math.min(FwciLib.PAGES, Math.ceil(total / FwciLib.PAGE));
    const rest = await Promise.all(
      Array.from({ length: Math.max(0, pages - 1) }, (_, i) => call(FwciLib.recordAddress(ids, i + 2))),
    );
    const failed = rest.find((r) => !r.ok);
    if (failed) return { record: null, state: failed.state, until: spentUntil };
    const works = [first, ...rest].flatMap((r) => r.data.results || []);
    const out = FwciLib.record(works, total, FwciLib.today());
    out.a = ids;
    if (out.top.length) {
      const [all, own] = await Promise.all([
        call(FwciLib.citingAddress(out.top)),
        call(FwciLib.citingAddress(out.top, ids)),
      ]);
      if (all.ok && own.ok) {
        out.c = all.data.meta.count;
        out.o = Math.max(0, all.data.meta.count - own.data.meta.count);
      }
    }
    out.p = out.top.length;
    delete out.top;
    storeSet(key, out);
    return { record: out, state: "read", until: spentUntil };
  }

  async function fetchResults({ rows, all }) {
    const day = FwciLib.today();
    const asked = (rows || []).slice(0, 40).filter((r) => r && r.id && (r.key || r.title));
    const records = {};
    let missing = [];
    for (const row of asked) {
      const kept = storeGet(`r:${row.id}`);
      if (FwciLib.stale(kept, day)) missing.push(row);
      else records[row.id] = kept;
    }
    let state = "read";
    const read = async (addresses, group) => {
      const answers = await Promise.all(addresses.map(call));
      const failed = answers.find((a) => !a.ok);
      if (failed) state = failed.state;
      const found = FwciLib.matchResults(
        group,
        answers.flatMap((a) => (a.ok ? a.data.results || [] : [])),
        day,
      );
      for (const [id, rec] of found) {
        records[id] = rec;
        storeSet(`r:${id}`, rec);
      }
      missing = missing.filter((r) => !found.has(r.id));
      return !failed;
    };
    const keys = missing.map((r) => r.key).filter(Boolean);
    if (keys.length) await read(FwciLib.keyAddresses(keys), missing);
    let waiting = 0;
    if (state === "read" && missing.length) {
      const titled = missing.filter((r) => r.title);
      if (!all && left != null && left < FwciLib.SPARE) waiting = titled.length;
      else if (!titled.length || (await read([FwciLib.titlesAddress(titled.map((r) => r.title))], titled))) {
        for (const row of missing) storeSet(`r:${row.id}`, { n: 1, at: day });
      }
    }
    return { records, state, waiting, until: spentUntil };
  }

  // ---- Shared UI helpers ----
  const SITE = "https://frontierresearch.co";
  const chinese = String((typeof navigator !== "undefined" && navigator.language) || "")
    .toLowerCase()
    .startsWith("zh");
  const lang = chinese ? "zh-Hans" : "en";
  const link = (path, place) =>
    `${SITE}${path}${path.includes("?") ? "&" : "?"}utm_source=userscript&utm_medium=addon&utm_campaign=${place}`;
  const checkPath = (q) => (chinese ? `/check/zh?q=${q}` : `/check?q=${q}`);
  const citationsPath = (q) => (chinese ? `/check/citations/zh${q ? `?q=${q}` : ""}` : `/check/citations${q ? `?q=${q}` : ""}`);
  const dossierPath = (q) => (chinese ? `/eb1a-niw-citations/zh${q ? `?q=${q}` : ""}` : `/grant-impact${q ? `?q=${q}` : ""}`);
  const bibtexPath = () => (chinese ? "/check/bibtex/zh" : "/check/bibtex");

  const el = (name, className, text) => {
    const node = document.createElement(name);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  };

  const anchor = (text, address, className = "") => {
    const a = el("a", `fwcipm-link ${className}`.trim(), text);
    a.href = address;
    a.target = "_blank";
    a.rel = "noopener";
    return a;
  };

  function figure(label, value, word, lead) {
    const box = el("div", `fwcipm-figure${lead ? " fwcipm-first" : ""}`);
    box.append(el("div", "fwcipm-label", label), el("div", "fwcipm-value", value));
    if (word) box.append(el("div", "fwcipm-word", word));
    return box;
  }

  function refusal({ state, until }) {
    if (state === "spent") {
      const hour =
        until > Date.now()
          ? new Date(until).toLocaleTimeString(chinese ? "zh-CN" : "en", {
              hour: "2-digit",
              minute: "2-digit",
              hour12: false,
            })
          : "";
      return chinese
        ? `您所在网络今天的 OpenAlex 免费额度已用完${hour ? `，将在 ${hour} 恢复` : ""}。同一网络的所有人共用这一额度。`
        : `OpenAlex's free daily allowance, shared by everyone on your network, is used up.${hour ? ` It renews at ${hour}.` : ""}`;
    }
    return state === "offline"
      ? chinese
        ? "暂时无法读取 OpenAlex，请刷新页面重试。"
        : "OpenAlex could not be read just now. Reload the page to try again."
      : "";
  }

  function order(rows, sorted) {
    const blocks = new Map();
    for (const row of rows) {
      if (!row.entry.parentNode) continue;
      if (!blocks.has(row.entry.parentNode)) blocks.set(row.entry.parentNode, []);
      blocks.get(row.entry.parentNode).push(row);
    }
    for (const [parent, list] of blocks) {
      const end = document.createComment("");
      const last = list.reduce((a, b) =>
        a.entry.compareDocumentPosition(b.entry) & Node.DOCUMENT_POSITION_PRECEDING ? a : b,
      );
      parent.insertBefore(end, last.entry.nextSibling);
      list.sort(sorted ? FwciLib.byFwci : (a, b) => a.place - b.place);
      for (const x of list) parent.insertBefore(x.entry, end);
      end.remove();
    }
  }

  function sortButton(sort, unsort, onChange) {
    const button = el("button", "fwcipm-button", sort);
    let sorted = false;
    button.type = "button";
    button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", () => {
      sorted = !sorted;
      button.textContent = sorted ? unsort : sort;
      button.setAttribute("aria-pressed", String(sorted));
      onChange(sorted);
    });
    return button;
  }

  // ---- 1. Google Scholar profile ----
  function runScholarProfile() {
    const list = document.querySelector("#gsc_a_b");
    const user = FwciLib.profileOf(location.href);
    if (!list || !user) return false;
    const t = chinese
      ? {
          heading: "引用影响力",
          fwci: "FWCI",
          mean: "平均 FWCI",
          tops: "前 10% 论文",
          others: "他引",
          retracted: "已撤稿",
          noFwci: "暂无 FWCI",
          meanWord: (n) => `基于 ${n} 篇论文，1.00 为同领域、同类型、同年份的预期水平`,
          topsWord: (a, b) => `${b} 篇论文中有 ${a} 篇位列同领域、同类型、同年份被引最高的 10%`,
          othersWord: (a, b, p) =>
            p < 100 ? `${b} 篇施引论文中有 ${a} 篇不含该学者` : `在引用其被引最高 100 篇论文的 ${b} 篇论文中，有 ${a} 篇不含该学者`,
          top: (n) => `前 ${n}%`,
          cut: (n, all) => `共 ${all} 篇作品，仅统计被引最高的 ${n} 篇。`,
          sort: "按 FWCI 排列列表",
          unsort: "恢复 Scholar 的顺序",
          who: "查看谁在引用这些论文（合作者单独列出）",
          full: "查看这份学术记录的完整检查",
          dossier: "基金、职称或 EB-1A / NIW 引用报告预览",
          plans: "实验室与团队年度套餐",
          none: "未能在 OpenAlex 中找到与此主页对应的学术记录。",
          search: "在 Frontier 上查找这个姓名",
          source: "数据来源：OpenAlex，其收录的施引文献少于 Google Scholar。由 Frontier FWCI 脚本显示。",
        }
      : {
          heading: "Citation impact",
          fwci: "FWCI",
          mean: "Average FWCI",
          tops: "In the top 10%",
          others: "By others",
          retracted: "Retracted",
          noFwci: "No FWCI",
          meanWord: (n) => `Over ${n} papers. 1.00 is what is expected for their field, type and year`,
          topsWord: (a, b) => `${a} of ${b} papers are among the 10% most cited of their field, type and year`,
          othersWord: (a, b, p) =>
            p < 100
              ? `${a} of ${b} citing papers were written without this researcher`
              : `${a} of ${b} papers citing the 100 most cited were written without this researcher`,
          top: (n) => `Top ${n}%`,
          cut: (n, all) => `The ${n} most cited of ${all} works are counted.`,
          sort: "Sort the list by FWCI",
          unsort: "Back to Scholar's order",
          who: "See who cites this record, co-authors set apart",
          full: "Full check of this record",
          dossier: "Grant, tenure & EB-1A dossier preview",
          plans: "Lab & team annual plans",
          none: "No record in OpenAlex could be matched with this profile.",
          search: "Look this name up on Frontier",
          source: "Figures: OpenAlex, which counts fewer citing documents than Google Scholar. Shown by Frontier FWCI.",
        };

    const titleOf = (row) => (row.querySelector(".gsc_a_at") || {}).textContent || "";
    const name = ((document.querySelector("#gsc_prf_in") || {}).textContent || "").trim();
    const seen = new Map();
    let papers = null;
    let place = 0;
    let sorted = false;

    function readRows() {
      let added = false;
      for (const row of list.querySelectorAll("tr.gsc_a_tr")) {
        if (seen.has(row)) continue;
        const p = FwciLib.byTitle(titleOf(row), papers);
        seen.set(row, { place: place++, record: p ? { f: p[1] } : null });
        added = true;
        if (!p) continue;
        const line = el("div", "fwcipm fwcipm-line");
        line.lang = lang;
        if (p[4]) line.append(el("span", "fwcipm-retracted", t.retracted));
        line.append(
          p[1] == null
            ? el("span", "fwcipm-part", t.noFwci)
            : anchor(`${t.fwci} ${FwciLib.fwciText(p[1])}`, link(checkPath(p[0]), "scholar-list"), "fwcipm-lead"),
        );
        if (p[2]) line.append(el("span", "fwcipm-part fwcipm-top", t.top(p[2])));
        row.querySelector(".gsc_a_t").append(line);
      }
      if (added && sorted) applyOrder();
    }
    const applyOrder = () =>
      order(
        [...seen].filter(([row]) => row.parentNode === list).map(([entry, x]) => ({ entry, ...x })),
        sorted,
      );

    function drawPanel(answer) {
      const { record, state } = answer;
      const panel = el("section", "fwcipm fwcipm-panel fwcipm-record");
      panel.lang = lang;
      panel.setAttribute("aria-label", t.heading);
      panel.append(el("h2", "fwcipm-heading", t.heading));
      if (!record || !record.q) {
        panel.append(el("p", "fwcipm-word", refusal(answer) || t.none));
        if (state === "read" && name) panel.append(anchor(t.search, link(`/check/researcher?q=${encodeURIComponent(name)}`, "scholar-name")));
      } else {
        const figures = el("div", "fwcipm-figures");
        if (record.m != null) figures.append(figure(t.mean, FwciLib.fwciText(record.m), t.meanWord(FwciLib.grouped(record.w)), true));
        figures.append(figure(t.tops, `${Math.round((record.k / record.q) * 100)}%`, t.topsWord(FwciLib.grouped(record.k), FwciLib.grouped(record.q))));
        if (record.c) figures.append(figure(t.others, `${Math.floor((record.o / record.c) * 100)}%`, t.othersWord(FwciLib.grouped(record.o), FwciLib.grouped(record.c), record.p)));
        const who = encodeURIComponent(record.a.join("|"));
        const next = el("p", "fwcipm-next");
        next.append(
          anchor(t.who, link(citationsPath(who), "scholar-own-record"), "fwcipm-strong"),
          anchor(t.dossier, link(dossierPath(who), "scholar-dossier")),
          anchor(t.full, link(`/check/researcher?q=${who}`, "scholar-record")),
          anchor(t.plans, link("/subscriptions", "scholar-plans")),
        );
        panel.append(figures, next, sortButton(t.sort, t.unsort, (now) => { sorted = now; applyOrder(); }));
        if (record.all > FwciLib.PAGE * FwciLib.PAGES) {
          panel.append(el("p", "fwcipm-word", t.cut(FwciLib.PAGE * FwciLib.PAGES, FwciLib.grouped(record.all))));
        }
      }
      panel.append(el("p", "fwcipm-source", t.source));
      (list.closest("#gsc_art") || list.closest("table")).prepend(panel);
    }

    (async () => {
      const rows = [...list.querySelectorAll("tr.gsc_a_tr")];
      if (!rows.length || document.querySelector(".fwcipm-record")) return;
      const answer = await fetchProfile({ user, name, titles: rows.map(titleOf) });
      if (!answer) return;
      drawPanel(answer);
      if (!answer.record) return;
      papers = answer.record.t;
      readRows();
      let timer = null;
      new MutationObserver(() => {
        if (!timer) timer = setTimeout(() => { timer = null; readRows(); }, 200);
      }).observe(list, { childList: true });
    })();
    return true;
  }

  // ---- 2. Google Scholar search / cited by / library results ----
  function runScholarResults() {
    const list = document.querySelector("#gs_res_ccl_mid");
    if (!list || document.querySelector(".fwcipm-results")) return false;
    const t = chinese
      ? {
          fwci: "FWCI",
          noFwci: "暂无 FWCI",
          retracted: "已撤稿",
          top: (n) => `前 ${n}%`,
          sort: "按 FWCI 排列本页",
          unsort: "恢复 Scholar 的顺序",
          what: (a, b) => `${b} 条结果中有 ${a} 条查到 FWCI。FWCI 是论文被引次数与同领域、同类型、同年份论文预期被引的比值，1.00 为预期水平。`,
          more: (n) => `按标题再查 ${n} 篇`,
          reading: "正在查询",
        }
      : {
          fwci: "FWCI",
          noFwci: "No FWCI",
          retracted: "Retracted",
          top: (n) => `Top ${n}%`,
          sort: "Sort this page by FWCI",
          unsort: "Back to Scholar's order",
          what: (a, b) => `Found for ${a} of ${b} results. FWCI is a paper's citations against those expected for its field, type and year: 1.00 is what is expected.`,
          more: (n) => `Look up ${n} more by title`,
          reading: "Looking them up",
        };

    function read(entry) {
      const heading = entry.querySelector("h3.gs_rt");
      if (!heading) return null;
      const a = heading.querySelector("a[href]");
      if (a && a.hostname === location.hostname) return null;
      let raw = a ? a.textContent : "";
      if (!a) {
        const copy = heading.cloneNode(true);
        for (const mark of copy.querySelectorAll(".gs_ctc, .gs_ctu")) mark.remove();
        raw = copy.textContent;
      }
      const key = a ? FwciLib.keyOf(a.href) : null;
      const title = FwciLib.telling([raw])[0] || null;
      const year = FwciLib.yearOf((entry.querySelector(".gs_a") || {}).textContent);
      return key || title ? { id: key || `${title}|${year || ""}`, key, title, year } : null;
    }

    const rows = [...list.querySelectorAll(".gs_r.gs_or")].map((entry, place) => ({
      entry,
      place,
      record: null,
      paper: read(entry),
      line: null,
    }));
    const papers = rows.filter((r) => r.paper);
    if (!papers.length) return false;

    let sorted = false;
    const bar = el("section", "fwcipm fwcipm-bar fwcipm-results");
    bar.lang = lang;
    bar.setAttribute("aria-label", "FWCI");
    const sort = sortButton(t.sort, t.unsort, (now) => { sorted = now; order(rows, sorted); });
    const word = el("span", "fwcipm-word");
    const more = el("button", "fwcipm-button");
    more.type = "button";
    more.addEventListener("click", () => {
      more.disabled = true;
      more.textContent = t.reading;
      draw(true);
    });

    function drawLine(rec) {
      const line = el("div", "fwcipm fwcipm-line");
      line.lang = lang;
      if (rec.r) line.append(el("span", "fwcipm-retracted", t.retracted));
      line.append(
        rec.f == null
          ? el("span", "fwcipm-part", t.noFwci)
          : anchor(`${t.fwci} ${FwciLib.fwciText(rec.f)}`, link(checkPath(rec.w), "scholar-results"), "fwcipm-lead"),
      );
      if (rec.t) line.append(el("span", "fwcipm-part fwcipm-top", t.top(rec.t)));
      return line;
    }

    async function draw(all) {
      const answer = await fetchResults({ rows: papers.map((r) => r.paper), all });
      if (!answer) return;
      for (const row of papers) {
        const rec = answer.records[row.paper.id];
        if (row.line || !rec || rec.n) continue;
        row.record = rec;
        row.line = drawLine(rec);
        const under = [...row.entry.querySelectorAll(".gs_ri > .gs_fl")].pop();
        if (under) under.before(row.line);
        else (row.entry.querySelector(".gs_ri") || row.entry).append(row.line);
      }
      const found = papers.filter((r) => r.record && r.record.f != null).length;
      const refused = refusal(answer);
      if (!found && !refused && !answer.waiting) return bar.remove();
      word.textContent = [found ? t.what(found, rows.length) : "", refused].filter(Boolean).join(" ");
      more.disabled = false;
      more.textContent = t.more(answer.waiting);
      bar.replaceChildren(...(found > 1 ? [sort] : []), ...(answer.waiting ? [more] : []), word);
      if (!bar.isConnected) list.prepend(bar);
      if (sorted) order(rows, sorted);
    }
    draw(false);
    return true;
  }

  // ---- Shared paper panel (used by PubMed paper pages and arXiv abstract pages) ----
  const PAPER_TEXT = chinese
    ? {
        fwci: "FWCI",
        percentile: "引用百分位",
        citations: "被引次数",
        others: "他引",
        times: (x) => `为同领域、同类型、同年份论文预期被引的 ${x} 倍`,
        average: "与同领域、同类型、同年份论文的预期被引持平",
        below: (x) => `为同领域、同类型、同年份论文预期被引的 ${x}`,
        noFwci: "暂无 FWCI",
        noFwciWord: "OpenAlex 尚未计算这篇论文的 FWCI",
        top: (n) => `前 ${n}%`,
        percent: (n) => `${n}%`,
        above: (n) => `被引高于同领域、同类型、同年份 ${n}% 的论文`,
        topWord: (n) => `位列同领域、同类型、同年份被引最高的 ${n}%`,
        cited: (c) => `被引 ${FwciLib.grouped(c)} 次`,
        othersWord: (a, b) => `${b} 篇施引论文中有 ${a} 篇与本文没有共同作者`,
        retracted: "已撤稿",
        retractedWord: "OpenAlex 记录该论文已被撤稿。",
        what: "FWCI 是论文被引次数与同领域、同类型、同年份论文预期被引的比值，1.00 为预期水平。",
        sort: "按 FWCI 排列本页",
        unsort: "恢复 PubMed 的顺序",
        heading: "引用影响力",
        none: "OpenAlex 暂无这篇论文的数据。",
        full: "查看这篇论文的完整检查",
        alert: "有新引用时邮件通知我",
        authors: "作者的学术记录：",
        yours: "这是您的论文？查看谁在引用您的研究",
        dossier: "基金、职称与 EB-1A 引用报告",
        bibtex: "核查 .bib 参考文献与撤稿",
        source: "数据来源：OpenAlex。由 Frontier FWCI 脚本显示。",
      }
    : {
        fwci: "FWCI",
        percentile: "Citation percentile",
        citations: "Citations",
        others: "By others",
        times: (x) => `${x} times the citations expected for its field, type and year`,
        average: "The citations expected for its field, type and year",
        below: (x) => `${x} of the citations expected for its field, type and year`,
        noFwci: "No FWCI yet",
        noFwciWord: "OpenAlex has not calculated one for this paper yet",
        top: (n) => `Top ${n}%`,
        percent: (n) => `${n}%`,
        above: (n) => `Cited more than ${n}% of papers of its field, type and year`,
        topWord: (n) => `Among the ${n}% most cited of its field, type and year`,
        cited: (c) => (c === 1 ? "1 citation" : `${FwciLib.grouped(c)} citations`),
        othersWord: (a, b) => `${a} of ${b} citing papers share no author with it`,
        retracted: "Retracted",
        retractedWord: "OpenAlex records this paper as retracted.",
        what: "FWCI is a paper's citations against those expected for its field, type and year: 1.00 is what is expected.",
        sort: "Sort this page by FWCI",
        unsort: "Back to PubMed's order",
        heading: "Citation impact",
        none: "OpenAlex has no figures for this paper yet.",
        full: "Full check of this paper",
        alert: "Email me when it is cited",
        authors: "Its authors' records: ",
        yours: "Your paper? See who cites your work",
        dossier: "Grant, tenure & EB-1A dossier",
        bibtex: "Check a .bib file",
        source: "Figures: OpenAlex. Shown by Frontier FWCI.",
      };

  function fwciWord(f) {
    if (f == null) return PAPER_TEXT.noFwciWord;
    const x = FwciLib.fwciText(f);
    return x === "1.00" ? PAPER_TEXT.average : f > 1 ? PAPER_TEXT.times(x) : PAPER_TEXT.below(x);
  }

  function renderPaperPanel(panel, rec, detail, answer, tag) {
    const t = PAPER_TEXT;
    const parts = [el("h2", "fwcipm-heading", t.heading)];
    if (!rec) {
      parts.push(el("p", "fwcipm-word", refusal(answer) || t.none));
    } else {
      if (rec.r) parts.push(el("p", "fwcipm-alert", t.retractedWord));
      const figures = el("div", "fwcipm-figures");
      figures.append(figure(t.fwci, rec.f == null ? "-" : FwciLib.fwciText(rec.f), fwciWord(rec.f), true));
      if (rec.p != null) {
        const n = Math.floor(rec.p * 100);
        figures.append(figure(t.percentile, rec.t ? t.top(rec.t) : t.percent(n), rec.t ? t.topWord(rec.t) : t.above(n)));
      }
      if (rec.c != null) figures.append(figure(t.citations, FwciLib.grouped(rec.c)));
      if (detail && detail.c) {
        figures.append(figure(t.others, `${Math.floor((detail.o / detail.c) * 100)}%`, t.othersWord(FwciLib.grouped(detail.o), FwciLib.grouped(detail.c))));
      }
      parts.push(figures);
      const next = el("p", "fwcipm-next");
      next.append(
        anchor(t.full, link(checkPath(rec.w), `${tag}-paper`), "fwcipm-strong"),
        anchor(t.alert, link(`/citation-alerts?q=${rec.w}`, `${tag}-alert`)),
        anchor(t.yours, link(citationsPath(""), `${tag}-own-record`)),
        anchor(t.dossier, link(dossierPath(""), `${tag}-dossier`)),
        anchor(t.bibtex, link(bibtexPath(), `${tag}-bibtex`)),
      );
      parts.push(next);
      if (detail && detail.a.length) {
        const p = el("p", "fwcipm-word");
        p.append(t.authors);
        detail.a.forEach(([id, name], i) => {
          if (i) p.append(i === detail.a.length - 1 && detail.m > 0 ? " ... " : ", ");
          p.append(anchor(name, link(`/check/researcher?q=${id}`, `${tag}-author`)));
        });
        parts.push(p);
      }
    }
    parts.push(el("p", "fwcipm-source", t.source));
    panel.replaceChildren(...parts);
  }

  // ---- 3. PubMed lists and paper pages ----
  function runPubMed() {
    const t = PAPER_TEXT;
    const seen = new WeakSet();
    const rows = new Map();
    let bar = null;
    let sorted = false;
    let place = 0;

    const pmidOf = (entry) =>
      FwciLib.cleanPmid((entry.querySelector(".docsum-pmid") || {}).textContent) ||
      FwciLib.cleanPmid((entry.querySelector(".docsum-title") || { dataset: {} }).dataset.articleId);

    function drawLine(rec) {
      const line = el("div", "fwcipm fwcipm-line");
      line.lang = lang;
      if (rec.r) line.append(el("span", "fwcipm-retracted", t.retracted));
      line.append(
        rec.f == null
          ? el("span", "fwcipm-part", t.noFwci)
          : anchor(`${t.fwci} ${FwciLib.fwciText(rec.f)}`, link(checkPath(rec.w), "pubmed-list"), "fwcipm-lead"),
      );
      if (rec.p != null) {
        line.append(
          el("span", rec.t ? "fwcipm-part fwcipm-top" : "fwcipm-part", rec.t ? t.top(rec.t) : `${t.percentile} ${t.percent(Math.floor(rec.p * 100))}`),
        );
      }
      if (rec.c != null) line.append(el("span", "fwcipm-part", t.cited(rec.c)));
      return line;
    }

    const applyOrder = () =>
      order(
        [...rows].filter(([, row]) => row.result).map(([entry, row]) => ({ entry, ...row })),
        sorted,
      );

    function drawBar(first) {
      if (bar && bar.isConnected) return;
      bar = el("div", "fwcipm fwcipm-bar");
      bar.lang = lang;
      const button = sortButton(t.sort, t.unsort, (now) => { sorted = now; applyOrder(); });
      bar.append(button, el("span", "fwcipm-word", t.what));
      first.parentNode.insertBefore(bar, first);
    }

    async function readLists() {
      const entries = [];
      for (const entry of document.querySelectorAll(".full-docsum")) {
        if (seen.has(entry)) continue;
        seen.add(entry);
        const pmid = pmidOf(entry);
        if (pmid) entries.push({ entry, pmid, place: place++, result: entry.matches("article") });
      }
      if (!entries.length) return;
      const answer = await fetchPapers(entries.map((x) => x.pmid));
      if (!answer) return;
      let count = 0;
      for (const x of entries) {
        const rec = answer.records[x.pmid];
        const known = rec && !rec.n ? rec : null;
        rows.set(x.entry, { record: known, place: x.place, result: x.result });
        if (!known) continue;
        if (x.result) count++;
        const under = x.entry.querySelector(".docsum-citation");
        if (under && under.parentNode) under.after(drawLine(known));
      }
      const first = entries.find((x) => x.result);
      if (first && count > 1) drawBar(first.entry);
      if (sorted) applyOrder();
    }

    async function readPaper() {
      const heading = document.querySelector("#full-view-heading");
      if (!heading || document.querySelector(".fwcipm-panel")) return;
      const pmid =
        FwciLib.cleanPmid((document.querySelector('meta[name="citation_pmid"]') || {}).content) ||
        FwciLib.cleanPmid((heading.querySelector(".current-id") || {}).textContent) ||
        FwciLib.cleanPmid((location.pathname.match(/^\/(\d+)\/?$/) || [])[1]);
      if (!pmid) return;
      const panel = el("section", "fwcipm fwcipm-panel");
      panel.lang = lang;
      panel.setAttribute("aria-label", t.heading);
      const answer = await fetchPapers([pmid]);
      if (!answer) return;
      const kept = answer.records[pmid];
      const rec = kept && !kept.n ? kept : null;
      renderPaperPanel(panel, rec, null, answer, "pubmed");
      (heading.closest("header") || heading).after(panel);
      if (!rec) return;
      const detail = await fetchDetail(rec.w);
      if (detail) renderPaperPanel(panel, rec, detail, answer, "pubmed");
    }

    readPaper();
    readLists();
    let timer = null;
    new MutationObserver(() => {
      if (!timer) timer = setTimeout(() => { timer = null; readLists(); }, 300);
    }).observe(document.body, { childList: true, subtree: true });
  }

  // ---- 4. arXiv abstract pages ----
  async function runArxiv() {
    if (document.querySelector(".fwcipm-panel")) return;
    const raw = (location.pathname.match(/^\/abs\/(.+?)\/?$/) || [])[1];
    const arxivId = FwciLib.cleanArxiv(raw);
    if (!arxivId) return;
    const anchorEl = document.querySelector(".abstract") || document.querySelector("#abs");
    if (!anchorEl) return;
    const doiMeta = (document.querySelector('meta[name="citation_doi"]') || {}).content || "";
    const publishedDoi = /^10\.\d{4,9}\/\S+/.test(doiMeta) && !/arxiv/i.test(doiMeta) ? doiMeta.trim() : null;
    const panel = el("section", "fwcipm fwcipm-panel");
    panel.lang = lang;
    panel.setAttribute("aria-label", PAPER_TEXT.heading);
    const answer = await fetchArxivPaper(arxivId, publishedDoi);
    if (!answer) return;
    renderPaperPanel(panel, answer.record, null, answer, "arxiv");
    anchorEl.after(panel);
    if (!answer.record) return;
    const detail = await fetchDetail(answer.record.w);
    if (detail) renderPaperPanel(panel, answer.record, detail, answer, "arxiv");
  }

  // ---- 5. bioRxiv & medRxiv preprint pages ----
  async function runPreprint(tag) {
    if (document.querySelector(".fwcipm-panel")) return;
    const metaDoi = (document.querySelector('meta[name="citation_doi"]') || {}).content || "";
    const pathMatch = location.pathname.match(/\/content\/(10\.\d{4,9}\/[^/?#]+)/i);
    const preprintDoi = FwciLib.cleanPreprintDoi(metaDoi) || FwciLib.cleanPreprintDoi(pathMatch ? pathMatch[1] : "");
    if (!preprintDoi) return;
    const anchorEl =
      document.querySelector("#abstract-1") ||
      document.querySelector(".section.abstract") ||
      document.querySelector(".highwire-cite");
    if (!anchorEl) return;
    const pubLink = document.querySelector('.pub_jnl a[href*="doi.org/"], .highwire-cite-metadata a[href*="doi.org/"]');
    const pubHref = pubLink ? pubLink.getAttribute("href") || "" : "";
    const publishedDoi = FwciLib.cleanPreprintDoi(pubHref);
    const panel = el("section", "fwcipm fwcipm-panel");
    panel.lang = lang;
    panel.setAttribute("aria-label", PAPER_TEXT.heading);
    const answer = await fetchPreprintPaper(preprintDoi, publishedDoi);
    if (!answer) return;
    renderPaperPanel(panel, answer.record, null, answer, tag);
    anchorEl.after(panel);
    if (!answer.record) return;
    const detail = await fetchDetail(answer.record.w);
    if (detail) renderPaperPanel(panel, answer.record, detail, answer, tag);
  }

  // ---- Bootstrap ----
  injectStyle(CSS);
  pruneOldCache();
  const host = location.hostname.toLowerCase();
  if (host.startsWith("scholar.google.")) {
    if (!runScholarProfile()) runScholarResults();
  } else if (host === "pubmed.ncbi.nlm.nih.gov") {
    runPubMed();
  } else if (host === "arxiv.org" && location.pathname.startsWith("/abs/")) {
    runArxiv();
  } else if ((host === "www.biorxiv.org" || host === "biorxiv.org") && location.pathname.startsWith("/content/")) {
    runPreprint("biorxiv");
  } else if ((host === "www.medrxiv.org" || host === "medrxiv.org") && location.pathname.startsWith("/content/")) {
    runPreprint("medrxiv");
  }
})();
