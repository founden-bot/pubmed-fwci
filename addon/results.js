/**
 * Google Scholar's search results, and its "cited by" and library pages, which are built the same way: an FWCI under each
 * paper and a button that sorts the page by it. Only the page the reader opened is read, and nothing more is asked of Google.
 */
(() => {
  const L = FwciLib;
  const { chinese, lang, ask, el, anchor } = FwciUi;
  const TEXT = {
    en: {
      fwci: "FWCI", noFwci: "No FWCI", retracted: "Retracted", top: (n) => `Top ${n}%`,
      sort: "Sort this page by FWCI", unsort: "Back to Scholar's order",
      what: (a, b) => `Found for ${a} of ${b} results. FWCI is a paper's citations against those expected for its field, type and year: 1.00 is what is expected.`,
      more: (n) => `Look up ${n} more by title`, reading: "Looking them up",
    },
    zh: {
      fwci: "FWCI", noFwci: "暂无 FWCI", retracted: "已撤稿", top: (n) => `前 ${n}%`,
      sort: "按 FWCI 排列本页", unsort: "恢复 Scholar 的顺序",
      what: (a, b) => `${b} 条结果中有 ${a} 条查到 FWCI。FWCI 是论文被引次数与同领域、同类型、同年份论文预期被引的比值，1.00 为预期水平。`,
      more: (n) => `按标题再查 ${n} 篇`, reading: "正在查询",
    },
  };
  const t = chinese ? TEXT.zh : TEXT.en;

  const list = document.querySelector("#gs_res_ccl_mid");
  if (!list || document.querySelector(".fwcipm-results")) return;

  /** What a result says of its paper. "[PDF]", "[BOOK]" and "[CITATION]" stand inside the heading, before the title. */
  function read(entry) {
    const heading = entry.querySelector("h3.gs_rt");
    if (!heading) return null;
    const a = heading.querySelector("a[href]");
    if (a && a.hostname === location.hostname) return null; // A court case, or another page of Scholar's own.
    let raw = a ? a.textContent : "";
    if (!a) {
      const copy = heading.cloneNode(true);
      for (const mark of copy.querySelectorAll(".gs_ctc, .gs_ctu")) mark.remove();
      raw = copy.textContent;
    }
    const key = a ? L.keyOf(a.href) : null;
    const title = L.telling([raw])[0] || null;
    const year = L.yearOf((entry.querySelector(".gs_a") || {}).textContent);
    return key || title ? { id: key || `${title}|${year || ""}`, key, title, year } : null;
  }

  const rows = [...list.querySelectorAll(".gs_r.gs_or")].map((entry, place) => ({ entry, place, record: null, paper: read(entry), line: null }));
  const papers = rows.filter((r) => r.paper);
  if (!papers.length) return;

  let sorted = false;
  const bar = el("section", "fwcipm fwcipm-bar fwcipm-results");
  bar.lang = lang;
  bar.setAttribute("aria-label", "FWCI");
  const sort = FwciUi.sortButton(t.sort, t.unsort, (now) => { sorted = now; FwciUi.order(rows, sorted); });
  const word = el("span", "fwcipm-word");
  const more = el("button", "fwcipm-button");
  more.type = "button";
  more.addEventListener("click", () => {
    more.disabled = true;
    more.textContent = t.reading;
    draw(true);
  });

  function drawLine(record) {
    const line = el("div", "fwcipm fwcipm-line");
    line.lang = lang;
    if (record.r) line.append(el("span", "fwcipm-retracted", t.retracted));
    line.append(record.f == null ? el("span", "fwcipm-part", t.noFwci) : anchor(`${t.fwci} ${L.fwciText(record.f)}`, FwciUi.link("scholar-addon", `/check?q=${record.w}`, "results"), "fwcipm-lead"));
    if (record.t) line.append(el("span", "fwcipm-part fwcipm-top", t.top(record.t)));
    return line;
  }

  async function draw(all) {
    const answer = await ask({ ask: "results", rows: papers.map((r) => r.paper), all });
    if (!answer) return;
    for (const row of papers) {
      const record = answer.records[row.paper.id];
      if (row.line || !record || record.n) continue;
      row.record = record;
      row.line = drawLine(record);
      const under = [...row.entry.querySelectorAll(".gs_ri > .gs_fl")].pop();
      if (under) under.before(row.line);
      else (row.entry.querySelector(".gs_ri") || row.entry).append(row.line);
    }
    const found = papers.filter((r) => r.record && r.record.f != null).length;
    const refused = FwciUi.refusal(answer);
    if (!found && !refused && !answer.waiting) return bar.remove();
    word.textContent = [found ? t.what(found, rows.length) : "", refused].filter(Boolean).join(" ");
    more.disabled = false;
    more.textContent = t.more(answer.waiting);
    bar.replaceChildren(...(found > 1 ? [sort] : []), ...(answer.waiting ? [more] : []), word);
    if (!bar.isConnected) list.prepend(bar);
    if (sorted) FwciUi.order(rows, sorted);
  }
  draw(false);
})();
