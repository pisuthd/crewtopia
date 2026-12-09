const { createPublicClient, http, parseAbi, formatEther } = require('viem');
(async () => {
  const c = createPublicClient({ transport: http('https://bsc-dataseed.binance.org/') });
  const CREW = '0x98562672c445f70FF2fa214BD0866CbF2E66cE6b';
  const abi = parseAbi(['function totalSupply() view returns (uint256)', 'function balanceOf(address) view returns (uint256)', 'function projectURL() view returns (string)', 'function teamCount() view returns (uint256)', 'function teamIdAt(uint256) view returns (string)', 'function teamCard(string) view returns (string)', 'function owner() view returns (address)']);
  console.log('totalSupply:', formatEther(await c.readContract({ address: CREW, abi, functionName: 'totalSupply' })));
  console.log('deployerBal:', formatEther(await c.readContract({ address: CREW, abi, functionName: 'balanceOf', args: ['0x6De1D9BeCF6f9dd17a0487502006890EA429D844'] })));
  console.log('projectURL:', await c.readContract({ address: CREW, abi, functionName: 'projectURL' }));
  console.log('owner:', await c.readContract({ address: CREW, abi, functionName: 'owner' }));
  const n = await c.readContract({ address: CREW, abi, functionName: 'teamCount' });
  console.log('teamCount:', String(n));
  for (let i = 0n; i < n; i++) {
    const id = await c.readContract({ address: CREW, abi, functionName: 'teamIdAt', args: [i] });
    const url = await c.readContract({ address: CREW, abi, functionName: 'teamCard', args: [id] });
    console.log(' ', id, '->', url.slice(0, 70));
  }
})();
