const fs = require('fs');
// Manual import: holders-manual.txt -> holders.json (verified Agent ID only).
(async () => {
  const lines = fs.readFileSync('holders-manual.txt', 'utf8').split('\n');
  const addrs = [...new Set(lines.map((l) => l.split('#')[0].trim().toLowerCase()).filter((a) => /^0x[0-9a-f]{40}$/.test(a)))];
  console.log('listed:', addrs.length);
  const out = [];
  for (const a of addrs) {
    let handle = null;
    try {
      const r = await fetch(`https://agentid.prd.space.id/v1/addresses/${a}`, { signal: AbortSignal.timeout(15000) });
      if (r.status === 200) {
        const j = await r.json();
        if (typeof j?.handle === 'string' && j.handle) handle = j.handle;
      }
    } catch {}
    console.log(a, '->', handle ?? 'NO HANDLE (skipped)');
    if (handle) out.push({ owner: a, handle });
    await new Promise((r) => setTimeout(r, 200));
  }
  fs.writeFileSync('holders.json', JSON.stringify(out, null, 1));
  console.log('HOLDERS =', out.length);
})();
