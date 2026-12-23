/**
 * Reads OpenAlex for the pages (pubmed.js, scholar.js and results.js ask, this answers) and keeps what it read in the
 * browser's own storage. What leaves the browser is the identifiers or titles of papers on the page, to OpenAlex, with no
 * cookie and no address of the page. Nothing goes to Google or to Frontier.
 */
/* global FwciLib, importScripts */
if (typeof FwciLib === "undefined" && typeof importScripts === "function") importScripts("lib.js");

const store = chrome.storage.local;
let spentUntil = 0;
/** The share of the day's free allowance this network has left, by OpenAlex's last answer. The whole network shares it. */
let left = null;
let nextTurn = 0;
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

/** OpenAlex takes ten requests a second from one network, so ours leave 150 ms apart. */
async function turn() {
  const now = Date.now();
  const at = Math.max(now, nextTurn);
  nextTurn = at + 150;
  if (at > now) await wait(at - now);
}

/**
 * One read of OpenAlex. It refuses with the same status (429) when the day's free allowance is used up and when too many
 * requests came at once, by this browser or by someone else on the network. Only the first is worth stopping for: the
 * second passes in a second or two, so it is asked again.
 */
async function call(address) {
  for (let attempt = 0; ; attempt++) {
    if (Date.now() < spentUntil) return { ok: false, state: "spent" };
    await turn();
    let res;
    try {
      res = await fetch(address, { headers: { Accept: "application/json" }, credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(20000) });
    } catch (e) {
      return { ok: false, state: "offline" };
    }
    const limit = Number(res.headers.get("x-ratelimit-limit"));
    const remaining = res.headers.get("x-ratelimit-remaining");
    if (limit > 0 && remaining != null) left = Number(remaining) / limit;
    if (res.status === 429) {
      const body = await res.json().catch(() => null);
      if (FwciLib.isSpent(body, remaining)) {
        spentUntil = Date.now() + Math.min(Number(res.headers.get("x-ratelimit-reset")) || 3600, 86400) * 1000;
        return { ok: false, state: "spent" };
      }
      if (attempt === 3) return { ok: false, state: "offline" };
      await wait(1000 * (attempt + 1));
      continue;
    }
    if (!res.ok) return { ok: false, state: "offline" };
    try {
      return { ok: true, data: await res.json() };
    } catch (e) {
      return { ok: false, state: "offline" };
    }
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

/**
 * A Google Scholar profile's record: whose it is (by the papers on the page and the name above them), each paper's figures
 * by title, and the record's own. Google is asked for nothing: the page in front of the reader is all that is read of it.
 */
async function profile({ user, name, titles }) {
  if (!/^[\w-]{12}$/.test(user || "")) return null;
  const key = `s:${user}`;
  const kept = (await store.get(key))[key];
  if (!FwciLib.stale(kept)) return { record: kept, state: "read" };
  const asked = FwciLib.telling(titles || []);
  if (!asked.length) return { record: null, state: "read" };
  const found = await call(FwciLib.ownersAddress(asked));
  if (!found.ok) return { record: kept || null, state: found.state };
  const ids = FwciLib.owners(found.data.group_by, name, asked.length);
  if (!ids.length) return { record: null, state: "read" };
  const first = await call(FwciLib.recordAddress(ids, 1));
  if (!first.ok) return { record: null, state: first.state };
  const total = first.data.meta.count;
  const pages = Math.min(FwciLib.PAGES, Math.ceil(total / FwciLib.PAGE));
  const rest = await Promise.all(Array.from({ length: Math.max(0, pages - 1) }, (_, i) => call(FwciLib.recordAddress(ids, i + 2))));
  // A page that could not be read would leave the record's figures wrong, so none are shown.
  const failed = rest.find((r) => !r.ok);
  if (failed) return { record: null, state: failed.state };
  const works = [first, ...rest].flatMap((r) => r.data.results || []);
  const out = FwciLib.record(works, total, FwciLib.today());
  out.a = ids;
  if (out.top.length) {
    const [all, own] = await Promise.all([call(FwciLib.citingAddress(out.top)), call(FwciLib.citingAddress(out.top, ids))]);
    if (all.ok && own.ok) {
      out.c = all.data.meta.count;
      out.o = Math.max(0, all.data.meta.count - own.data.meta.count);
    }
  }
  out.p = out.top.length;
  delete out.top;
  await store.set({ [key]: out }).catch(() => {});
  return { record: out, state: "read" };
}

/**
 * The figures of the papers on a page of Google Scholar's results. A result whose link carries an identifier costs one
 * credit with all the others; the rest are found by title, which costs ten. So titles are looked up by themselves only while
 * the network has room to spare, and otherwise when the reader asks (`all`). Each row is { id, key, title, year }.
 */
async function results({ rows, all }) {
  const day = FwciLib.today();
  const asked = (rows || []).slice(0, 40).filter((r) => r && r.id && (r.key || r.title));
  const kept = await store.get(asked.map((r) => `r:${r.id}`));
  const records = {};
  let missing = [];
  for (const row of asked) {
    const record = kept[`r:${row.id}`];
    if (FwciLib.stale(record, day)) missing.push(row);
    else records[row.id] = record;
  }
  let state = "read";
  const read = async (addresses, group) => {
    const answers = await Promise.all(addresses.map(call));
    const failed = answers.find((a) => !a.ok);
    if (failed) state = failed.state;
    const found = FwciLib.matchResults(group, answers.flatMap((a) => (a.ok ? a.data.results || [] : [])), day);
    const write = {};
    for (const [id, record] of found) write[`r:${id}`] = records[id] = record;
    if (found.size) await store.set(write).catch(() => {});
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
      // Asked for every way there is: OpenAlex does not hold these, so they are not asked for again for a few days.
      const write = {};
      for (const row of missing) write[`r:${row.id}`] = { n: 1, at: day };
      if (missing.length) await store.set(write).catch(() => {});
    }
  }
  return { records, state, waiting };
}

chrome.runtime.onMessage.addListener((message, _sender, answer) => {
  const work = message && message.ask === "papers" ? papers(message.pmids) : message && message.ask === "detail" ? detail(message.work)
    : message && message.ask === "profile" ? profile(message) : message && message.ask === "results" ? results(message) : null;
  if (!work) return false;
  // `until` is when the network's allowance renews: a day after its first use, not a fixed hour.
  work.then((x) => answer(x && { ...x, until: spentUntil }), () => answer(null));
  return true;
});

/** What was read over a month ago is let go when the browser starts. */
chrome.runtime.onStartup.addListener(async () => {
  const all = await store.get(null);
  const old = Object.keys(all).filter((k) => FwciLib.stale(all[k]));
  if (old.length) await store.remove(old);
});
