require('dotenv').config();
const fs = require('fs');
const { createWalletClient, createPublicClient, http, parseAbi, formatEther } = require('viem');
const { privateKeyToAccount } = require('viem/accounts');
const { bsc } = require('viem/chains');
// Batch airdrop: 100 sends per run, resumable via airdropped.json.
// Usage: node scripts/airdrop.cjs [count]   (default 100)
(async () => {
  const CREW = '0x98562672c445f70FF2fa214BD0866CbF2E66cE6b';
  const AMOUNT = 10000n * 10n ** 18n;
  const BATCH = Number(process.argv[2] || 100);
  const pk = (process.env.CREW_DEPLOYER_KEY || '').trim();
  if (!/^0x[0-9a-fA-F]{64}$/.test(pk)) throw new Error('CREW_DEPLOYER_KEY missing/invalid in contracts/.env');
  const acc = privateKeyToAccount(pk);
  const wallet = createWalletClient({ account: acc, chain: bsc, transport: http('https://bsc-dataseed.binance.org/') });
  const pub = createPublicClient({ chain: bsc, transport: http('https://bsc-dataseed.binance.org/') });
  const abi = parseAbi(['function transfer(address,uint256) returns (bool)', 'function balanceOf(address) view returns (uint256)']);
  const holders = JSON.parse(fs.readFileSync('holders.json', 'utf8'));
  let state = {};
  try { state = JSON.parse(fs.readFileSync('airdropped.json', 'utf8')); } catch {}
  const pending = holders.filter((h) => !state[h.owner]);
  console.log(`holders: ${holders.length}, sent: ${Object.keys(state).length}, pending: ${pending.length}, this run: ${Math.min(BATCH, pending.length)}`);
  const deployerBal = await pub.readContract({ address: CREW, abi, functionName: 'balanceOf', args: [acc.address] });
  console.log('deployer $CREW:', formatEther(deployerBal));
  let n = 0;
  for (const h of pending.slice(0, BATCH)) {
    try {
      const hash = await wallet.writeContract({ address: CREW, abi, functionName: 'transfer', args: [h.owner, AMOUNT] });
      const rc = await pub.waitForTransactionReceipt({ hash });
      if (rc.status !== 'success') throw new Error('reverted');
      state[h.owner] = hash;
      n++;
      console.log(`[${n}] ${h.owner} (${h.handle ?? '?'}) -> ${hash.slice(0, 18)}...`);
    } catch (e) {
      console.log(`FAIL ${h.owner}: ${(e.shortMessage || e.message).slice(0, 100)} — stopping, rerun resumes`);
      break;
    }
    fs.writeFileSync('airdropped.json', JSON.stringify(state, null, 1));
    await new Promise((r) => setTimeout(r, 500));
  }
  console.log(`done: ${n} sent this run, ${Object.keys(state).length} total`);
})();
