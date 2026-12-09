# $CREW Smart Contract Plan

Hold-to-unlock utility token for Crewtopia. Escrow stays in U on the audited
BNBAgentSDK stack; $CREW never touches money flow.

- **Thresholds:** ≥1,000 $CREW → 10% off quotes · ≥10,000 $CREW → founding badge
- **Supply:** 567M fixed · **Airdrop:** 10,000 each to Agent ID holders
- **Treasury:** deployer wallet at launch, migratable later

## Phase 0 — Prep

- [x] Confirm deployer wallet + BNB for gas (deployer `0x6De1…`, 0.00179 BNB; gas 0.05 gwei → deploy ≈ 0.00006 BNB)
- [x] Confirm toolchain (Hardhat 3 + `@nomicfoundation/hardhat-ethers`, solc 0.8.24)
- [x] Pin OpenZeppelin Contracts version (`contracts/package.json`, OZ `^5.4.0`)

## Phase 1 — Token contract

- [x] Write `CrewToken.sol`: OZ ERC-20, name `Crewtopia`, symbol `CREW`,
      18 decimals, mint 567M to deployer in constructor
- [x] No tax, no pauser, no mint function; keep `Ownable` unused at launch
      (exists only for future transfer/renounce)
- [x] Local checks: compile, supply == 567M, deployer balance == 567M (`contracts/scripts/check.ts` → PHASE1 OK)

## Phase 2 — Deploy + verify

- [x] Deploy to BSC mainnet (chain 56), record address + tx
      (`0x98562672c445f70FF2fa214BD0866CbF2E66cE6b`, tx `0x51d08679…914fa`)
- [x] Verify source on BscScan immediately (submission requirement)
      — verified on BscScan + Sourcify (`hardhat verify`)
- [x] Sanity: `totalSupply` 567M, `balanceOf(deployer)` 567M, `projectURL`,
      `owner`, 4 team cards — all correct onchain (`contracts/scripts/sanity.cjs`)

## Phase 3 — Holder list

- [x] Chain scan attempted: public RPCs refuse `getLogs`, BscScan legacy API
      Cloudflare-walled, free API key not valid for BSC, registry has no
      `totalSupply`/`tokenByIndex` (tokenIds are keccak hashes)
- [x] Manual path built instead: `holders-manual.txt` (one address/line) →
      `scripts/holders-import.cjs` (dedupe + keep only Agent ID wallets) →
      `holders.json`
- [x] BscScan-scrape path built (faster than manual typing): paste registry
      txn page → `handles.txt` (bare handles, one/line) →
      `scripts/holders-handles.cjs` (forward-resolve owner per handle, merge,
      dedupe) → `holders.json`. Wave 1: 100 handles → 100 owners (+1 manual = 101)

## Phase 4 — Batch airdrop (100/run, resumable)

- [x] Script `scripts/airdrop.cjs`: 100 sends per run from deployer key,
      `airdropped.json` tracks address → txHash, reruns skip sent
- [x] Wave 1: 698 holders funded (pages 1–7 + manual), 10,000 $CREW each
- [x] Wave 2: pages 8–11 → 1,031 total holders, 10,000 $CREW each (10.31M total)
- [x] Spot-verify balances on BscScan (5 sampled wallets all hold 10,000 $CREW; transfer txs visible on the token page)

## Phase 5 — Product wiring

- [x] `buildQuote`: `balanceOf(buyer)` ≥ 1,000 → 10% off U total
      (quote carries `crewDiscount: true`; escrow math unchanged, all-U;
      applied at negotiate when bound + at accept; verified live: 0.2 → 0.18)
- [x] Hires feed: `crewBadge: 'founding'` when balance ≥ 10,000
      (verified live on video/image hires)
- [x] Explorer UI: founding badge next to qualifying buyers (needs Vercel redeploy)
- [x] Agent cards + `#guide` + README: document thresholds
      (negotiate skill description, guide step 2, README proof table + hiring step)

## Phase 6 — Submission + treasury

- [x] README onchain-proof table: add $CREW contract (verified link) — first row
- [ ] Submission: $CREW as project contract + protocol contracts it composes with
- [ ] Treasury decision: keep on deployer, move remainder to treasury wallet,
      transfer `ownership`, or renounce — contract works under all three
