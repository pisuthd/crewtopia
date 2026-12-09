const fs = require('fs');
// handles.txt -> forward-resolve owners -> merge into holders.json.
// Fast path: skips handles already in holders.json, 10 concurrent lookups,
// 8s timeout, one retry pass for failures.
const CONC = 10;
const TIMEOUT = 8000;
async function resolveHandle(h) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), TIMEOUT);
  try {
    const r = await fetch(`https://agentid.prd.space.id/v1/handles/${h}`, { signal: ctl.signal });
    if (r.status === 200) {
      const j = await r.json();
      const owner = (j?.owner ?? '').toLowerCase();
      if (/^0x[0-9a-f]{40}$/.test(owner)) return { owner, handle: j.handle ?? h };
    }
    return { fail: `http ${r.status}` };
  } catch (e) {
    return { fail: 'timeout/error' };
  } finally {
    clearTimeout(t);
  }
}
(async () => {
  const raws = fs.readFileSync('handles.txt', 'utf8').split('\n')
    .map((l) => l.split('#')[0].trim().toLowerCase().replace(/\.ai$/, ''))
    .filter((h) => /^[a-z0-9-]{1,64}$/.test(h));
  const handles = [...new Set(raws)];
  let holders = [];
  try { holders = JSON.parse(fs.readFileSync('holders.json', 'utf8')); } catch {}
  const knownOwners = new Set(holders.map((h) => h.owner));
  const knownHandles = new Set(holders.map((h) => (h.handle || '').toLowerCase()));
  const todo = handles.filter((h) => !knownHandles.has(h));
  console.log(`listed: ${handles.length}, already known: ${handles.length - todo.length}, to resolve: ${todo.length}`);
  const failed = [];
  let added = 0;
  let i = 0;
  async function worker() {
    while (i < todo.length) {
      const h = todo[i++];
      const r = await resolveHandle(h);
      if (r.owner) {
        if (!knownOwners.has(r.owner)) {
          holders.push({ owner: r.owner, handle: r.handle });
          knownOwners.add(r.owner);
          added++;
        }
      } else {
        failed.push(h);
      }
      if ((i % 25) === 0) console.log(`... ${i}/${todo.length} (+${added})`);
    }
  }
  await Promise.all(Array.from({ length: CONC }, worker));
  // one retry pass, serial and gentle
  for (const h of [...new Set(failed)]) {
    await new Promise((r) => setTimeout(r, 500));
    const r2 = await resolveHandle(h);
    if (r2.owner && !knownOwners.has(r2.owner)) {
      holders.push({ owner: r2.owner, handle: r2.handle });
      knownOwners.add(r2.owner);
      added++;
      console.log(`retry ok: ${h}`);
    }
  }
  fs.writeFileSync('holders.json', JSON.stringify(holders, null, 1));
  console.log(`HOLDERS = ${holders.length} (+${added} new)`);
})();
