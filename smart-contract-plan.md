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

- [ ] Deploy to BSC mainnet (chain 56), record address + tx
- [ ] Verify source on BscScan immediately (submission requirement)
- [ ] Sanity: `totalSupply`, `balanceOf(deployer)` on BscScan

## Phase 3 — Holder list

- [ ] Index `Registered` events from Agent ID registry
      `0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F` (from block 127950748)
- [ ] Dedupe owners → `holders.json` (target: first 500–1,000)

## Phase 4 — Batch airdrop (500/batch, resumable)

- [ ] Script sends 10,000 $CREW per holder, 500 wallets per batch run
- [ ] State file `airdropped.json`: address → txHash; reruns skip sent
- [ ] Track progress per batch; verify spot balances on BscScan

## Phase 5 — Product wiring

- [ ] `buildQuote`: `balanceOf(buyer)` ≥ 1,000 → 10% off U total
      (quote carries `crewDiscount: true`; escrow math unchanged, all-U)
- [ ] Hires feed: `crewBadge: 'founding'` when balance ≥ 10,000
- [ ] Explorer UI: founding badge next to qualifying buyers
- [ ] Agent cards + `#guide` + README: document thresholds

## Phase 6 — Submission + treasury

- [ ] README onchain-proof table: add $CREW contract (verified link)
- [ ] Submission: $CREW as project contract + protocol contracts it composes with
- [ ] Treasury decision: keep on deployer, move remainder to treasury wallet,
      transfer `ownership`, or renounce — contract works under all three
