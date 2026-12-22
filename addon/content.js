/**
 * PubMed with its figures: a line under every paper in a list (search results, similar articles, cited by), a button that
 * sorts the page by FWCI, and a panel on a paper's own page. The page is only added to: no text of PubMed's is changed.
 */
(() => {
  const L = FwciLib;
  const SITE = "https://frontierresearch.co";
  const TEXT = {
    en: {
      fwci: "FWCI", percentile: "Citation percentile", citations: "Citations", others: "By others",
      times: (x) => `${x} times the citations expected for its field, type and year`,
      average: "The citations expected for its field, type and year",
      below: (x) => `${x} of the citations expected for its field, type and year`,
      noFwci: "No FWCI yet", noFwciWord: "OpenAlex has not calculated one for this paper yet",
      top: (n) => `Top ${n}%`, percent: (n) => `${n}%`,
      above: (n) => `Cited more than ${n}% of papers of its field, type and year`,
      topWord: (n) => `Among the ${n}% most cited of its field, type and year`,
      cited: (c) => (c === 1 ? "1 citation" : `${L.grouped(c)} citations`),
      othersWord: (a, b) => `${a} of ${b} citing papers share no author with it`,
      retracted: "Retracted", retractedWord: "OpenAlex records this paper as retracted.",
      what: "FWCI is a paper's citations against those expected for its field, type and year: 1.00 is what is expected.",
      sort: "Sort this page by FWCI", unsort: "Back to PubMed's order",
      heading: "Citation impact", none: "OpenAlex has no figures for this paper yet.",
      offline: "OpenAlex could not be read just now. Reload the page to try again.",
      spent: "OpenAlex's free daily allowance for your network is used up. It renews at midnight UTC.",
      full: "Full check of this paper", alert: "Email me when it is cited", authors: "Its authors' records: ",
      yours: "Your paper? See who cites your work", source: "Figures: OpenAlex. Shown by FWCI for PubMed, by Frontier.",
    },
    zh: {
      fwci: "FWCI", percentile: "引用百分位", citations: "被引次数", others: "他引",
      times: (x) => `为同领域、同类型、同年份论文预期被引的 ${x} 倍`,
      average: "与同领域、同类型、同年份论文的预期被引持平",
      below: (x) => `为同领域、同类型、同年份论文预期被引的 ${x}`,
      noFwci: "暂无 FWCI", noFwciWord: "OpenAlex 尚未计算这篇论文的 FWCI",
      top: (n) => `前 ${n}%`, percent: (n) => `${n}%`,
      above: (n) => `被引高于同领域、同类型、同年份 ${n}% 的论文`,
      topWord: (n) => `位列同领域、同类型、同年份被引最高的 ${n}%`,
      cited: (c) => `被引 ${L.grouped(c)} 次`,
      othersWord: (a, b) => `${b} 篇施引论文中有 ${a} 篇与本文没有共同作者`,
      retracted: "已撤稿", retractedWord: "OpenAlex 记录该论文已被撤稿。",
      what: "FWCI 是论文被引次数与同领域、同类型、同年份论文预期被引的比值，1.00 为预期水平。",
      sort: "按 FWCI 排列本页", unsort: "恢复 PubMed 的顺序",
      heading: "引用影响力", none: "OpenAlex 暂无这篇论文的数据。",
      offline: "暂时无法读取 OpenAlex，请刷新页面重试。",
      spent: "您所在网络今天的 OpenAlex 免费额度已用完，将在 UTC 零点恢复。",
      full: "查看这篇论文的完整检查", alert: "有新引用时邮件通知我", authors: "作者的学术记录：",
      yours: "这是您的论文？查看谁在引用您的研究", source: "数据来源：OpenAlex。由 FWCI for PubMed, by Frontier 显示。",
    },
  };
  const chinese = String(chrome.i18n.getUILanguage() || "").toLowerCase().startsWith("zh");
  const t = chinese ? TEXT.zh : TEXT.en;
  const lang = chinese ? "zh-Hans" : "en";

  const link = (path, place) => `${SITE}${path}${path.includes("?") ? "&" : "?"}utm_source=pubmed-addon&utm_medium=addon&utm_campaign=${place}`;
  const ask = async (message) => {
    try { return await chrome.runtime.sendMessage(message); } catch (e) { return null; }
  };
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

  // ---- Lists ----------------------------------------------------------------------------------------------------------
  const seen = new WeakSet();
  const rows = new Map();
  let bar = null;
  let sorted = false;

  const pmidOf = (entry) =>
    L.cleanPmid((entry.querySelector(".docsum-pmid") || {}).textContent) || L.cleanPmid((entry.querySelector(".docsum-title") || { dataset: {} }).dataset.articleId);

  function drawLine(record) {
    const line = el("div", "fwcipm fwcipm-line");
    line.lang = lang;
    if (record.r) line.append(el("span", "fwcipm-retracted", t.retracted));
    line.append(record.f == null ? el("span", "fwcipm-part", t.noFwci) : anchor(`${t.fwci} ${L.fwciText(record.f)}`, link(`/check?q=${record.w}`, "list"), "fwcipm-lead"));
    if (record.p != null) line.append(el("span", record.t ? "fwcipm-part fwcipm-top" : "fwcipm-part", record.t ? t.top(record.t) : `${t.percentile} ${t.percent(Math.floor(record.p * 100))}`));
    if (record.c != null) line.append(el("span", "fwcipm-part", t.cited(record.c)));
    return line;
  }

  /** The search results in their own order or by FWCI. Each stays inside the block PubMed put it in. */
  function order() {
    const blocks = new Map();
    for (const [entry, row] of rows) {
      if (!row.result || !entry.parentNode) continue;
      if (!blocks.has(entry.parentNode)) blocks.set(entry.parentNode, []);
      blocks.get(entry.parentNode).push({ entry, ...row });
    }
    for (const [parent, list] of blocks) {
      const end = document.createComment("");
      parent.insertBefore(end, list.reduce((a, b) => (a.entry.compareDocumentPosition(b.entry) & Node.DOCUMENT_POSITION_PRECEDING ? a : b)).entry.nextSibling);
      list.sort(sorted ? L.byFwci : (a, b) => a.place - b.place);
      for (const x of list) parent.insertBefore(x.entry, end);
      end.remove();
    }
  }

  function drawBar(first) {
    if (bar && bar.isConnected) return;
    bar = el("div", "fwcipm fwcipm-bar");
    bar.lang = lang;
    const button = el("button", "fwcipm-button", t.sort);
    button.type = "button";
    button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", () => {
      sorted = !sorted;
      button.textContent = sorted ? t.unsort : t.sort;
      button.setAttribute("aria-pressed", String(sorted));
      order();
    });
    bar.append(button, el("span", "fwcipm-word", t.what));
    first.parentNode.insertBefore(bar, first);
  }

  let place = 0;
  async function readLists() {
    const entries = [];
    for (const entry of document.querySelectorAll(".full-docsum")) {
      if (seen.has(entry)) continue;
      seen.add(entry);
      const pmid = pmidOf(entry);
      if (pmid) entries.push({ entry, pmid, place: place++, result: entry.matches("article") });
    }
    if (!entries.length) return;
    const answer = await ask({ ask: "papers", pmids: entries.map((x) => x.pmid) });
    if (!answer) return;
    let results = 0;
    for (const x of entries) {
      const record = answer.records[x.pmid];
      const known = record && !record.n ? record : null;
      rows.set(x.entry, { record: known, place: x.place, result: x.result });
      if (!known) continue;
      if (x.result) results++;
      const under = x.entry.querySelector(".docsum-citation");
      if (under && under.parentNode) under.after(drawLine(known));
    }
    const first = entries.find((x) => x.result);
    if (first && results > 1) drawBar(first.entry);
    if (sorted) order();
  }

  // ---- One paper ------------------------------------------------------------------------------------------------------
  function figure(label, value, word, lead) {
    const box = el("div", `fwcipm-figure${lead ? " fwcipm-first" : ""}`);
    box.append(el("div", "fwcipm-label", label), el("div", "fwcipm-value", value));
    if (word) box.append(el("div", "fwcipm-word", word));
    return box;
  }
  const fwciWord = (f) => {
    if (f == null) return t.noFwciWord;
    const x = L.fwciText(f);
    return x === "1.00" ? t.average : f > 1 ? t.times(x) : t.below(x);
  };

  function drawPanel(panel, record, detail, state) {
    const parts = [el("h2", "fwcipm-heading", t.heading)];
    if (!record) {
      parts.push(el("p", "fwcipm-word", state === "spent" ? t.spent : state === "offline" ? t.offline : t.none));
    } else {
      if (record.r) parts.push(el("p", "fwcipm-alert", t.retractedWord));
      const figures = el("div", "fwcipm-figures");
      figures.append(figure(t.fwci, record.f == null ? "-" : L.fwciText(record.f), fwciWord(record.f), true));
      if (record.p != null) {
        const n = Math.floor(record.p * 100);
        figures.append(figure(t.percentile, record.t ? t.top(record.t) : t.percent(n), record.t ? t.topWord(record.t) : t.above(n)));
      }
      if (record.c != null) figures.append(figure(t.citations, L.grouped(record.c)));
      if (detail && detail.c) figures.append(figure(t.others, `${Math.floor((detail.o / detail.c) * 100)}%`, t.othersWord(L.grouped(detail.o), L.grouped(detail.c))));
      parts.push(figures);
      const next = el("p", "fwcipm-next");
      next.append(
        anchor(t.full, link(`/check?q=${record.w}`, "paper"), "fwcipm-strong"),
        anchor(t.alert, link(`/citation-alerts?q=${record.w}`, "alert")),
        anchor(t.yours, link("/check/citations", "own-record")),
      );
      parts.push(next);
      if (detail && detail.a.length) {
        const p = el("p", "fwcipm-word");
        p.append(t.authors);
        detail.a.forEach(([id, name], i) => {
          if (i) p.append(i === detail.a.length - 1 && detail.m > 0 ? " ... " : ", ");
          p.append(anchor(name, link(`/check/researcher?q=${id}`, "author")));
        });
        parts.push(p);
      }
    }
    parts.push(el("p", "fwcipm-source", t.source));
    panel.replaceChildren(...parts);
  }

  async function readPaper() {
    const heading = document.querySelector("#full-view-heading");
    if (!heading || document.querySelector(".fwcipm-panel")) return;
    const pmid = L.cleanPmid((document.querySelector('meta[name="citation_pmid"]') || {}).content)
      || L.cleanPmid((heading.querySelector(".current-id") || {}).textContent)
      || L.cleanPmid((location.pathname.match(/^\/(\d+)\/?$/) || [])[1]);
    if (!pmid) return;
    const panel = el("section", "fwcipm fwcipm-panel");
    panel.lang = lang;
    panel.setAttribute("aria-label", t.heading);
    const answer = await ask({ ask: "papers", pmids: [pmid] });
    if (!answer) return;
    const kept = answer.records[pmid];
    const record = kept && !kept.n ? kept : null;
    drawPanel(panel, record, null, answer.state);
    // PubMed keeps two titles in one header, one for wide windows and one for narrow: the panel goes under both.
    (heading.closest("header") || heading).after(panel);
    if (!record) return;
    const detail = await ask({ ask: "detail", work: record.w });
    if (detail) drawPanel(panel, record, detail, answer.state);
  }

  readPaper();
  readLists();
  // PubMed adds papers to a page after it has loaded ("Show more results", similar articles).
  let timer = null;
  new MutationObserver(() => {
    if (!timer) timer = setTimeout(() => { timer = null; readLists(); }, 300);
  }).observe(document.body, { childList: true, subtree: true });
})();
