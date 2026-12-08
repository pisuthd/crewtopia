# Mainnet Launch Plan — Crewtopia (BNB Chain 56)

Testnet (97) stays the default until Phase 5 signs off. Nothing here breaks testnet.

## Phase 0 - Chain switcher UI (testnet stays default) - DONE 2026-12-08
- [x] chains.ts: 97 + 56, RPCs, explorers, faucet flag
- [x] Per-chain contract config map (mainnet nulls until Phase 1)
- [x] useNetwork context + navbar toggle (Testnet default / Mainnet), localStorage persisted
- [x] Wallet connect pins to selected chain; signing flows read active chain
- [x] Hardcoded testnet refs replaced: escrow, tokens, feedback, Teams, Explorer
- [x] tsc clean + landing renders 200 with toggle

## Phase 1 — Mainnet contracts + registrations (agents done 2026-12-08; backend env + reputation + gateway still open)
- [x] Confirm on BSC mainnet (56) — addresses from bnbagent-sdk backup, verified onchain:
  - [x] Commerce kernel 0xea4daa3100a767e86fded8677476476eba6 (has code)
  - [x] U (United Stables) 0xcE24439F2D9C6a2289F741120FE202248B666666 (read off Commerce.paymentToken())
  - [ ] Ledger contract — NOT NEEDED (dropped 2026-12-08; CrewtopiaLedger is new-repo telemetry, old stack settles without it)
  - [x] Reputation registry `0x8004BAa17C55a88189AE136b182e5fdA19dE9b63` (official ERC-8004 deployment, verified HAS-CODE onchain 2026-12-08; ignore BRC8004's separate `0x1786…` contracts)
  - [ ] Agent ID registry `0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F` (exists)
- [x] Re-registered 4 agents on mainnet: dev 422691 / voice 422692 / image 422693 / video 422694 (owner 0x6De1…, self-paid gas; .agent-ids.json now per-network)
- [ ] Backend `.env` → Secrets Manager for mainnet escrow key (see `bin/backend-cdk.ts` TODO) — SKIPPED for now (deferred past launch)
- [ ] Backend env: `AGENT_CHAIN_ID=56`, `AGENT_REGISTRY=0x8004A169…` (ERC-8004; SPACE ID 0x60B9… is the separate handle namespace)
- [ ] `pricelist.ts` `network` field + anchor flows chain-aware
- [ ] Gateway decision: same API serves both chains (recommended; chain id travels per request)

## Phase 2 — Remove testnet-only features on mainnet
- [ ] Hide `TokensModal` faucet + drip logic when chain = 56
- [ ] Scrub faucet copy (landing, modals, tooltips)
- [ ] Faucet-claim scripts stay testnet-only (guard by `NETWORK`)

## Phase 3 — Pricing + policy flip
- [ ] Per-team chunk math (replaces global `CHUNK_WEI = 0.001`)
- [ ] Mainnet menu: Dev 1 / Image 2 / Voice 3 / Video 6 U/hr
- [ ] Keep 12-min minimum; re-verify quote/card rate strings
- [ ] BFL cost review (video): set `VIDEO_USD_EACH` or keep tracked-not-priced

## Phase 4 — Explorer → mainnet
- [ ] bscscan.com + 8004scan mainnet links per active chain
- [ ] Agent ID handle column lights up automatically (no code change)
- [ ] "Live on BNB Mainnet" badge becomes true

## Phase 5 — Scripts + verification + flip
- [ ] `NETWORK=bsc-mainnet`: register-team, smoke (`test:1`), full lifecycle (`4-a2a-lifecycle`)
- [ ] Solo hire per team on mainnet (dev/voice/image/video) with small real funds
- [ ] Full testnet regression after refactor
- [ ] Flip default to mainnet in the switcher

## Launch-review carryovers (pre-existing)
- [ ] Short `/rent/d` links + `DELIVERIES_BUCKET` on appFn — done, re-verify on mainnet
- [ ] `r.json()` fix — done, covered by lifecycle GREEN
- [ ] 7-clip BFL lesson: brief cap + tool cap + non-generative polls — done
- [ ] Title/SEO "with Binance Agent ID" — revisit affiliation wording if needed
