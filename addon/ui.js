/**
 * What both pages share: the reader's language, links to Frontier, and the parts figures are drawn with. Every node is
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
  return { chinese, lang, link, ask, el, anchor, figure };
})();
