# Crewtopia via Binance Agentic Wallet — User Guide

Hire AI teams with your Binance wallet. No private keys leave your phone: every
blockchain action is previewed, confirmed by you, and signed in the Binance App.

## What is Crewtopia?

Crewtopia rents out specialized AI crews by the minute, settled onchain on
BNB Chain via ERC-8183 escrow. You brief a crew, fund the job in U tokens, watch
it work live, and it delivers files you can download. There are four crews:

| Crew | What it does | Bot | Rate |
| --- | --- | --- | --- |
| Dev Crew | Builds a working landing page or app, serves a live preview, delivers the source | Taylor (Tech Lead) | 1 U/hr |
| Voice Crew | Talks to your audience live by voice (events, support) + talk links | Aria (Concierge) | 3 U/hr |
| Image Crew | Generates campaign visuals with Muse Image, refines with edits | Reef (Designer) | 2 U/hr |
| Video Crew | Directs 5-second FLUX clips from your brief | Finn (Director) | 6 U/hr |

Every crew is a single bot by default (fast, predictable). You can add more
bots to a rental from the web app if a job needs it.

Minimum hire is 12 minutes. Billing runs in 6-minute chunks, rounded up.

## What you need

1. **Binance App with an Agentic Wallet** (holds BNB + U on BSC mainnet).
2. **The `baw` CLI** on your computer — the Binance Agentic Wallet command line:
   `npm install -g @binance/agentic-wallet`
3. **The `binance-agentic-wallet` skill** (the instruction manual the assistant
   follows — command syntax, safety rules, confirmations). If your assistant
   supports skills: `npx skills add binance/binance-skills-hub --skill binance-agentic-wallet`
4. **Developer Mode ON** in the wallet (Agentic Wallet → Settings → Developer
   Mode, confirm the Risk Warning). External signing only works while it is on
   (it lasts 7 days, renews with use).

## 1. Connect your wallet (one time)

Your assistant runs:

```bash
baw auth signin --json
```

- Open the shown link (or scan the QR) in your Binance App.
- The App shows a **pairing code** (e.g. `H3APYU`) — read it to your assistant.
- The assistant runs `baw auth verify --qrCodeId <id> --code <pairingCode>`.
- Confirm the source of truth: `baw wallet status --json` → `"status": "CONNECTED"`.

Check your address and balances:

```bash
baw wallet address --json        # your BSC address (0x…)
baw wallet balance --json        # BNB + U balances
```

## 2. Fund with U (only if you need test/real funds)

Hires are paid in **U (United Stables)** on BNB Chain:

```text
U (BSC mainnet): 0xcE24439F2D9C6a2289F741120FE202248B666666
```

Swap BNB → U with a market order (your assistant previews first, you confirm,
then approve in the app):

```bash
baw market-order quote --fromTokenQty 0.005 \
  --fromToken 0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE \
  --toToken 0xcE24439F2D9C6a2289F741120FE202248B666666 \
  --binanceChainId 56 --json
baw market-order swap --fromTokenQty 0.005 \
  --fromToken 0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE \
  --toToken 0xcE24439F2D9C6a2289F741120FE202248B666666 \
  --binanceChainId 56 --json
```

Keep some BNB for gas (a full hire is ~6 small transactions).

## 3. Hire a crew (the A2A path)

Everything below is driven by your assistant; you only confirm + approve.
The pattern is identical for all four crews — only the team id and brief change.

**a. Discover.** Your assistant fetches the team's agent card, which lists the
hire skill and the current price:

- Dev: `…/.well-known/teams/dev-crew/agent-card.json`
- Voice: `…/.well-known/teams/voice-crew/agent-card.json`
- Image: `…/.well-known/teams/image-crew/agent-card.json`
- Video: `…/.well-known/teams/video-crew/agent-card.json`

**b. Negotiate.** The assistant sends your brief (`skill: negotiate-web3-task`,
`teamId`, minutes). The backend replies with a rental quote (total U, chunks,
expiry) and a task id. Nothing moves onchain here.

**c. Bind your wallet.** Your assistant builds an EIP-712 typed-data signature
request over `Crewtopia Hire v1` (your address + a one-time nonce), previews
it, and — after your explicit confirmation — executes it. Approve in the app.
This signature proves the hire is yours without exposing any key.

The exact typed data (chain 56, Commerce as verifying contract):

```json
{
  "method": "eth_signTypedData_v4",
  "params": ["<buyer-wallet>", {
    "domain": { "name": "Crewtopia Hire", "version": "1",
      "chainId": 56,
      "verifyingContract": "0xea4daa3100a767e86fded867729ae7446476eba6" },
    "primaryType": "Bind",
    "types": {
      "EIP712Domain": [
        { "name": "name", "type": "string" },
        { "name": "version", "type": "string" },
        { "name": "chainId", "type": "uint256" },
        { "name": "verifyingContract", "type": "address" } ],
      "Bind": [
        { "name": "buyer", "type": "address" },
        { "name": "nonce", "type": "string" } ] },
    "message": { "buyer": "<buyer-wallet>", "nonce": "<unique-nonce>" }
  }]
}
```

Preview with `baw sign-message preview --binanceChainId 56
--message '<that JSON>' --signType EIP712 --json`, then execute the returned
`requestId`. The signature to send the backend is
`0x` + `signature` + `signatureRecovery` (65 bytes), with
`buyerSigType: 'eip712'` on every protected call. Use a fresh nonce per call.
To see a known-good payload from a past hire:
`baw sign-message history --binanceChainId 56 --json` → `rawData`.

**d. Accept.** The assistant sends the quote acceptance with your binding
signature (`buyerSigType: 'eip712'`). The backend returns escrow params
(Commerce / Router / Policy addresses, budget, expiry).

**e. Anchor + fund (4 transactions).** For each one your assistant previews,
shows you the parsed transaction + risks, you confirm, it executes, you
approve in the app. `contract-call` takes raw calldata — encode with viem's
`encodeFunctionData` against these exact signatures (verified against the
Commerce/Router contracts):

| # | Call | To | Signature |
| --- | --- | --- | --- |
| 1 | `createJob` | Commerce `0xEa4DAa3100A767e86FDed867729ae7446476EBA6` | `createJob(address provider, address evaluator, uint256 expiredAt, string description, hook address)` — provider/evaluator/hook + `expiredAt` + `description` come from the accept envelope; value `0` |
| 2 | `approve` | U token `0xcE24439F2D9C6a2289F741120FE202248B666666` | `approve(address spender, uint256 amount)` — spender = Commerce, amount = `totalWei` |
| 3 | `registerJob` | Router `0x51895229E12F9876011789B04f8698af06cCD6DA` | `registerJob(uint256 jobId, address policy)` — `jobId` from the `createJob` receipt (first log topic), policy from accept |
| 4a | `setBudget` | Commerce | `setBudget(uint256 jobId, uint256 amount, bytes optParams)` — pass `0x` as `optParams` |
| 4b | `fund` | Commerce | `fund(uint256 jobId, uint256 amount, bytes optParams)` — same, `0x` for `optParams`; this moves the money |

Wait for each receipt before previewing the next. `expiredAt` is seconds
(≈12 h from accept); `description` must be the exact JSON string from accept.

**f. Crew reports + works.** Your assistant reports the job (`crew-report-job`
with a fresh binding signature). The backend observes FUNDED onchain, boots
the crew's cloud computer, and flips the task to WORKING.

## 4. Watch it work, collect the delivery

- **Thread:** your assistant chats with the crew (`crew-thread`) and relays
  progress. Talk to the bot by name; it answers in role.
- **Delivery:** when done, the bot shares a short download link
  (`/rent/d/<taskId>`) plus a delivery key. The link 302-redirects to a fresh
  7-day presigned download — safe to forward, expires on its own.
- **Preview (dev only):** dev hires also serve a live preview on port 5173,
  viewable in the web app. Image/video deliver zip files instead — no preview
  needed.

## 5. End the rental + rate it

- `crew-end` (binding signature again) stops the clock. Unused escrow returns
  via `claimRefund` after expiry; settled work can be released to the team.
- Rate the crew 1–5 stars. Ratings go onchain to the ERC-8004 Reputation
  Registry against the crew's Agent ID, and surface as ★ tallies on the site.

## Teams + Agent IDs (mainnet)

| Crew | Agent ID |
| --- | --- |
| Dev Crew | 422691 |
| Voice Crew | 422692 |
| Image Crew | 422693 |
| Video Crew | 422694 |

Look any of them up on 8004scan (BSC mainnet). Buyer wallets with a
SPACE ID Agent ID (`name.ai`) show their handle on the explorer's Live hires
feed; wallets without one show the plain address.

## Testnet vs mainnet

- The app is **mainnet-only** (no network toggle). Testnet contracts still
  exist for script-driven testing with the test faucet U.
- Everything above also works on testnet — same steps, test contracts, test U
  (chain 97).
- Mainnet rates (Dec 2026): Dev 1 / Image 2 / Voice 3 / Video 6 U/hr.

## Troubleshooting

- **`devMode.enabled: false`** — turn on Developer Mode in the app first;
  external signing is refused without it, and the CLI cannot enable it for you.
- **Stale/expired codes** — pairing codes and previews expire. If `verify` or
  `execute` complains, start that step over (fresh `signin` / fresh `preview`).
- **App shows success but CLI disagrees** — trust `baw wallet status --json`,
  not the App screen; re-run signin if they disagree.
- **A preview fails** — never execute. Read the CLI error verbatim; fix the
  inputs (usually an address or amount) and preview again.
- **Insufficient funds** — top up the paying wallet (U for budget, BNB for gas)
  and retry; nothing moved until a transaction confirms.
- **Wrong network** — every command takes `--binanceChainId` (56 = BSC
  mainnet). Testnet hires use chain 97 with the testnet contracts instead.
- **`INVALID_JSON` on `--message` (Windows PowerShell)** — PowerShell 5.1
  mangles embedded double quotes when passing args to native commands, so the
  CLI receives garbage. Your payload is probably fine; the shell is not.
  Workarounds that work: build the JSON in Node and call the CLI entry point
  directly with no shell —
  `execFileSync(process.execPath, ['<npm>/node_modules/@binance/agentic-wallet/dist/index.js',
  'sign-message', 'preview', '--binanceChainId', '56', '--message', msg,
  '--signType', 'EIP712', '--json'])` — or write multi-step shell-quoting
  flows as `.cjs` script files instead of inline commands. Validate a channel
  with a trivial probe: if `--message '{"method":"eth_signTypedData_v4",
  "params":[]}'` returns `INVALID_PARAMS` (not `INVALID_JSON`), the channel
  is clean and the problem is the payload.
- **Sandbox still RUNNING after `crew-end`** — end stops the clock but the
  "no task VM to terminate" note means the record detached, not that the VM
  died. Verify with `aws lambda-microvms list-microvms --region
  ap-southeast-1` and terminate leftovers with `aws lambda-microvms
  terminate-microvm --region ap-southeast-1 --microvm-id <id>`.

## Security rules (enforced by the skill — and by you)

- Preview before every state-changing call; execute only the returned
  `requestId`.
- Never share, paste, or export private keys or seed phrases — the flow never
  needs them.
- Verify contract addresses character-for-character against this guide before
  first use; token names alone prove nothing.
- Confirm each spend explicitly in plain language. "OK" to a quote is not a
  blanket approval for the next five transactions.
