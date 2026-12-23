/**
 * What the pages share: the reader's language, links to Frontier, and the parts figures are drawn with. Every node is
 * built by hand and every text set as text, so nothing read from OpenAlex or from the page can become markup.
 */
var FwciUi = (() => {
  const SITE = "https://frontierresearch.co";
  const chinese = String(chrome.i18n.getUILanguage() || "").toLowerCase().startsWith("zh");
  const lang = chinese ? "zh-Hans" : "en";
  const link = (source, path, place) => `${SITE}${path}${path.includes("?") ? "&" : "?"}utm_source=${source}&utm_medium=addon&utm_campaign=${place}`;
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
  function figure(label, value, word, lead) {
    const box = el("div", `fwcipm-figure${lead ? " fwcipm-first" : ""}`);
    box.append(el("div", "fwcipm-label", label), el("div", "fwcipm-value", value));
    if (word) box.append(el("div", "fwcipm-word", word));
    return box;
  }
  /** Why there are no figures, when OpenAlex gave none: its answer's state, and the hour the allowance renews. */
  function refusal({ state, until }) {
    if (state === "spent") {
      const hour = until > Date.now() ? new Date(until).toLocaleTimeString(chinese ? "zh-CN" : "en", { hour: "2-digit", minute: "2-digit", hour12: false }) : "";
      return chinese
        ? `您所在网络今天的 OpenAlex 免费额度已用完${hour ? `，将在 ${hour} 恢复` : ""}。同一网络的所有人共用这一额度。`
        : `OpenAlex's free daily allowance, shared by everyone on your network, is used up.${hour ? ` It renews at ${hour}.` : ""}`;
    }
    return state === "offline" ? (chinese ? "暂时无法读取 OpenAlex，请刷新页面重试。" : "OpenAlex could not be read just now. Reload the page to try again.") : "";
  }
  /** Rows in the page's own order or by FWCI. Each stays inside the block the page put it in. Every row is { entry, place, record }. */
  function order(rows, sorted) {
    const blocks = new Map();
    for (const row of rows) {
      if (!row.entry.parentNode) continue;
      if (!blocks.has(row.entry.parentNode)) blocks.set(row.entry.parentNode, []);
      blocks.get(row.entry.parentNode).push(row);
    }
    for (const [parent, list] of blocks) {
      const end = document.createComment("");
      parent.insertBefore(end, list.reduce((a, b) => (a.entry.compareDocumentPosition(b.entry) & Node.DOCUMENT_POSITION_PRECEDING ? a : b)).entry.nextSibling);
      list.sort(sorted ? FwciLib.byFwci : (a, b) => a.place - b.place);
      for (const x of list) parent.insertBefore(x.entry, end);
      end.remove();
    }
  }
  /** A button that sorts and unsorts; `onChange` hears which. */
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
  return { chinese, lang, link, ask, el, anchor, figure, refusal, order, sortButton };
})();
