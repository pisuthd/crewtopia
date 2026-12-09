require('dotenv').config();
const fs = require('fs');
const { createPublicClient, http, parseAbi, keccak256, toHex } = require('viem');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const KEY = process.env.ALCHEMY_API_KEY;
  const c = createPublicClient({ transport: http(`https://bnb-mainnet.g.alchemy.com/v2/${KEY}`, { timeout: 30000, retryCount: 2 }) });
  const REG = '0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F';
  const T0 = [
    keccak256(toHex('Registered(bytes32,address,string)')),
    keccak256(toHex('AdminRegistered(bytes32,address,string)')),
  ];
  const tip = await c.getBlockNumber();
  console.log('tip', String(tip));
  const seen = new Map();
  const SPAN = 10n;
  const WORKERS = 24;
  // today's blocks first: stride recent-first in segments; stop when enough
  let cursor = tip;
  const TARGET = 1500;
  const MAXCHUNKS = 200000; // ~2M blocks back
  let done = 0;
  let chunks = 0;
  async function worker() {
    while (!done) {
      const end = cursor;
      cursor -= SPAN;
      chunks++;
      if (chunks > MAXCHUNKS || seen.size >= TARGET) { done = 1; break; }
      const start = end - SPAN + 1n;
      for (const t0 of T0) {
        try {
          const body = { jsonrpc: '2.0', id: 1, method: 'eth_getLogs', params: [{ address: REG, topics: [t0], fromBlock: '0x' + start.toString(16), toBlock: '0x' + end.toString(16) }] };
          const r = await fetch(`https://bnb-mainnet.g.alchemy.com/v2/${KEY}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
          const j = await r.json();
          for (const l of j.result ?? []) {
            // topics[1]=labelhash, topics[2]=owner; data=handle (string, abi-encoded)
            const owner = ('0x' + l.topics[2].slice(26)).toLowerCase();
            if (!seen.has(owner)) {
              let handle = '';
              try {
                const len = parseInt(l.data.slice(66, 130), 16);
                handle = Buffer.from(l.data.slice(130, 130 + len * 2), 'hex').toString();
              } catch {}
              seen.set(owner, { handle, block: String(parseInt(l.blockNumber, 16)) });
            }
          }
        } catch {}
      }
      if (chunks % 2000 === 0) console.log('chunks', chunks, 'holders:', seen.size, 'at block', String(start));
      await sleep(50);
    }
  }
  await Promise.all(Array.from({ length: WORKERS }, worker));
  const out = [...seen.entries()].map(([owner, v]) => ({ owner, ...v }));
  fs.writeFileSync('holders.json', JSON.stringify(out, null, 1));
  console.log('HOLDERS =', out.length, 'chunks used:', chunks);
})();
