/**
 * Reads OpenAlex for the pages (content.js asks, this answers) and keeps what it read in the browser's own storage.
 * What leaves the browser is PubMed IDs, to OpenAlex, with no cookie and no address of the page. Nothing goes to Frontier.
 */
/* global FwciLib, importScripts */
if (typeof FwciLib === "undefined" && typeof importScripts === "function") importScripts("lib.js");

const store = chrome.storage.local;
let spentUntil = 0;

async function call(address) {
  if (Date.now() < spentUntil) return { ok: false, state: "spent" };
  let res;
  try {
    res = await fetch(address, { headers: { Accept: "application/json" }, credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(20000) });
  } catch (e) {
    return { ok: false, state: "offline" };
  }
  if (res.status === 429) {
    const wait = Number(res.headers.get("retry-after") || res.headers.get("x-ratelimit-reset")) || 60;
    spentUntil = Date.now() + Math.min(wait, 86400) * 1000;
    return { ok: false, state: "spent" };
  }
  if (!res.ok) return { ok: false, state: "offline" };
  try {
    return { ok: true, data: await res.json() };
  } catch (e) {
    return { ok: false, state: "offline" };
  }
}

/** Figures of the papers on a page: those kept, and the rest read in groups. A paper OpenAlex does not know is { n: 1 }. */
async function papers(asked) {
  const pmids = [...new Set((asked || []).map(FwciLib.cleanPmid).filter(Boolean))].slice(0, 400);
  const day = FwciLib.today();
  const kept = await store.get(pmids.map((id) => `p:${id}`));
  const records = {};
  const missing = [];
  for (const id of pmids) {
    const record = kept[`p:${id}`];
    if (FwciLib.stale(record, day)) missing.push(id);
    else records[id] = record;
  }
  let state = "read";
  for (const group of FwciLib.batches(missing)) {
    const res = await call(FwciLib.batchAddress(group));
    if (!res.ok) {
      state = res.state;
      // An older figure is better than none.
      for (const id of group) if (kept[`p:${id}`]) records[id] = kept[`p:${id}`];
      continue;
    }
    const found = FwciLib.match(group, res.data.results, day);
    const write = {};
    for (const id of group) {
      records[id] = found.get(id) || { n: 1, at: day };
      write[`p:${id}`] = records[id];
    }
    await store.set(write).catch(() => {});
  }
  return { records, state };
}

/** One paper's authors, and how many of the papers citing it share none of them. */
async function detail(work) {
  if (!/^W\d+$/.test(work || "")) return null;
  const name = `d:${work}`;
  const kept = (await store.get(name))[name];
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
  const out = { a: authors.length > 4 ? [...authors.slice(0, 3), authors[authors.length - 1]] : authors, m: Math.max(0, authors.length - 4), o: null, c: null, at: FwciLib.today() };
  // One filter holds 100 authors, and OpenAlex cuts longer lists at 100: for a larger group no count is given.
  if (ids.length > 0 && ids.length < 100) {
    const [all, own] = await Promise.all([call(FwciLib.countAddress(work)), call(FwciLib.countAddress(work, ids))]);
    if (!all.ok || !own.ok) return out;
    out.c = all.data.meta.count;
    out.o = Math.max(0, all.data.meta.count - own.data.meta.count);
  }
  await store.set({ [name]: out }).catch(() => {});
  return out;
}

chrome.runtime.onMessage.addListener((message, _sender, answer) => {
  const work = message && message.ask === "papers" ? papers(message.pmids) : message && message.ask === "detail" ? detail(message.work) : null;
  if (!work) return false;
  work.then(answer, () => answer(null));
  return true;
});

/** What was read over a month ago is let go when the browser starts. */
chrome.runtime.onStartup.addListener(async () => {
  const all = await store.get(null);
  const old = Object.keys(all).filter((k) => FwciLib.stale(all[k]));
  if (old.length) await store.remove(old);
});
