/**
 * A Google Scholar profile with its figures: a box above the list of papers, a line under each paper, and a button that
 * sorts the list by FWCI. Only the page the reader opened is read, and nothing more is asked of Google.
 */
(() => {
  const L = FwciLib;
  const { chinese, lang, ask, el, anchor, figure } = FwciUi;
  const TEXT = {
    en: {
      heading: "Citation impact", fwci: "FWCI", mean: "Average FWCI", tops: "In the top 10%", others: "By others", retracted: "Retracted", noFwci: "No FWCI",
      meanWord: (n) => `Over ${n} papers. 1.00 is what is expected for their field, type and year`,
      topsWord: (a, b) => `${a} of ${b} papers are among the 10% most cited of their field, type and year`,
      othersWord: (a, b, p) => (p < 100 ? `${a} of ${b} citing papers were written without this researcher` : `${a} of ${b} papers citing the 100 most cited were written without this researcher`),
      top: (n) => `Top ${n}%`,
      cut: (n, all) => `The ${n} most cited of ${all} works are counted.`,
      sort: "Sort the list by FWCI", unsort: "Back to Scholar's order",
      who: "See who cites this record, co-authors set apart", full: "Full check of this record",
      none: "No record in OpenAlex could be matched with this profile.", search: "Look this name up on Frontier",
      offline: "OpenAlex could not be read just now. Reload the page to try again.",
      spent: "OpenAlex's free daily allowance for your network is used up. It renews at midnight UTC.",
      source: "Figures: OpenAlex, which counts fewer citing documents than Google Scholar. Shown by FWCI for Google Scholar & PubMed, by Frontier.",
    },
    zh: {
      heading: "引用影响力", fwci: "FWCI", mean: "平均 FWCI", tops: "前 10% 论文", others: "他引", retracted: "已撤稿", noFwci: "暂无 FWCI",
      meanWord: (n) => `基于 ${n} 篇论文，1.00 为同领域、同类型、同年份的预期水平`,
      topsWord: (a, b) => `${b} 篇论文中有 ${a} 篇位列同领域、同类型、同年份被引最高的 10%`,
      othersWord: (a, b, p) => (p < 100 ? `${b} 篇施引论文中有 ${a} 篇不含该学者` : `在引用其被引最高 100 篇论文的 ${b} 篇论文中，有 ${a} 篇不含该学者`),
      top: (n) => `前 ${n}%`,
      cut: (n, all) => `共 ${all} 篇作品，仅统计被引最高的 ${n} 篇。`,
      sort: "按 FWCI 排列列表", unsort: "恢复 Scholar 的顺序",
      who: "查看谁在引用这些论文（合作者单独列出）", full: "查看这份学术记录的完整检查",
      none: "未能在 OpenAlex 中找到与此主页对应的学术记录。", search: "在 Frontier 上查找这个姓名",
      offline: "暂时无法读取 OpenAlex，请刷新页面重试。",
      spent: "您所在网络今天的 OpenAlex 免费额度已用完，将在 UTC 零点恢复。",
      source: "数据来源：OpenAlex，其收录的施引文献少于 Google Scholar。由 FWCI for Google Scholar & PubMed, by Frontier 显示。",
    },
  };
  const t = chinese ? TEXT.zh : TEXT.en;
  const link = (path, place) => FwciUi.link("scholar-addon", path, place);

  const list = document.querySelector("#gsc_a_b");
  const user = L.profileOf(location.href);
  if (!list || !user) return;
  const titleOf = (row) => (row.querySelector(".gsc_a_at") || {}).textContent || "";
  const name = ((document.querySelector("#gsc_prf_in") || {}).textContent || "").trim();

  const seen = new Map();
  let papers = null;
  let place = 0;
  let sorted = false;

  /** Every row not met before gets its line; Scholar adds rows when "Show more" is pressed. */
  function readRows() {
    let added = false;
    for (const row of list.querySelectorAll("tr.gsc_a_tr")) {
      if (seen.has(row)) continue;
      const p = L.byTitle(titleOf(row), papers);
      seen.set(row, { place: place++, record: p ? { f: p[1] } : null });
      added = true;
      if (!p) continue;
      const line = el("div", "fwcipm fwcipm-line");
      line.lang = lang;
      if (p[4]) line.append(el("span", "fwcipm-retracted", t.retracted));
      line.append(p[1] == null ? el("span", "fwcipm-part", t.noFwci) : anchor(`${t.fwci} ${L.fwciText(p[1])}`, link(`/check?q=${p[0]}`, "list"), "fwcipm-lead"));
      if (p[2]) line.append(el("span", "fwcipm-part fwcipm-top", t.top(p[2])));
      row.querySelector(".gsc_a_t").append(line);
    }
    if (added && sorted) order();
  }
  function order() {
    const rows = [...seen].filter(([row]) => row.parentNode === list).map(([row, x]) => ({ row, ...x }));
    rows.sort(sorted ? L.byFwci : (a, b) => a.place - b.place);
    list.append(...rows.map((x) => x.row));
  }

  function sortButton() {
    const button = el("button", "fwcipm-button", t.sort);
    button.type = "button";
    button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", () => {
      sorted = !sorted;
      button.textContent = sorted ? t.unsort : t.sort;
      button.setAttribute("aria-pressed", String(sorted));
      order();
    });
    return button;
  }

  function drawPanel({ record, state }) {
    const panel = el("section", "fwcipm fwcipm-panel fwcipm-record");
    panel.lang = lang;
    panel.setAttribute("aria-label", t.heading);
    panel.append(el("h2", "fwcipm-heading", t.heading));
    if (!record || !record.q) {
      panel.append(el("p", "fwcipm-word", state === "spent" ? t.spent : state === "offline" ? t.offline : t.none));
      if (state === "read" && name) panel.append(anchor(t.search, link(`/check/researcher?q=${encodeURIComponent(name)}`, "name")));
    } else {
      const figures = el("div", "fwcipm-figures");
      if (record.m != null) figures.append(figure(t.mean, L.fwciText(record.m), t.meanWord(L.grouped(record.w)), true));
      figures.append(figure(t.tops, `${Math.round((record.k / record.q) * 100)}%`, t.topsWord(L.grouped(record.k), L.grouped(record.q))));
      if (record.c) figures.append(figure(t.others, `${Math.floor((record.o / record.c) * 100)}%`, t.othersWord(L.grouped(record.o), L.grouped(record.c), record.p)));
      const who = encodeURIComponent(record.a.join("|"));
      const next = el("p", "fwcipm-next");
      next.append(anchor(t.who, link(`/check/citations?q=${who}`, "own-record"), "fwcipm-strong"), anchor(t.full, link(`/check/researcher?q=${who}`, "record")));
      panel.append(figures, next, sortButton());
      if (record.all > L.PAGE * L.PAGES) panel.append(el("p", "fwcipm-word", t.cut(L.PAGE * L.PAGES, L.grouped(record.all))));
    }
    panel.append(el("p", "fwcipm-source", t.source));
    (list.closest("#gsc_art") || list.closest("table")).prepend(panel);
  }

  (async () => {
    const rows = [...list.querySelectorAll("tr.gsc_a_tr")];
    if (!rows.length || document.querySelector(".fwcipm-record")) return;
    const answer = await ask({ ask: "profile", user, name, titles: rows.map(titleOf) });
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
})();
