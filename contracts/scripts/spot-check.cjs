const { createPublicClient, http, parseAbi, formatEther } = require('viem');
const fs = require('fs');
(async () => {
  const c = createPublicClient({ transport: http('https://bsc-dataseed.binance.org/') });
  const CREW = '0x98562672c445f70FF2fa214BD0866CbF2E66cE6b';
  const abi = parseAbi(['function balanceOf(address) view returns (uint256)']);
  const state = JSON.parse(fs.readFileSync('airdropped.json', 'utf8'));
  const keys = Object.keys(state);
  console.log('airdropped.json entries:', keys.length);
  const sample = [keys[0], keys[99], keys[299], keys[499], keys[keys.length - 1]];
  for (const a of sample) {
    const b = await c.readContract({ address: CREW, abi, functionName: 'balanceOf', args: [a] });
    console.log(a, '->', formatEther(b), 'CREW');
  }
})();
