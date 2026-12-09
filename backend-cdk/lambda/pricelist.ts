// Rental pricelist for Crewtopia teams.
// Per-team rate, billed in 6-minute chunks (1/10th of the hourly rate).
// On-chain settle pays the full chunk budget (no prorated payout
// exists on receipts), so quotes round requested time UP to whole chunks.
// Sessions chain via A2A contextId (same workspace resumed); stop = buyer
// doesn't renew; unused escrow returns via claimRefund after expiry.
// `budgetU` (buyer max) caps the chunk count.
//
// Multi-team (option B): one entry per crew. buildQuote takes the team
// explicitly; wire callers pass `teamId` (defaults to dev-crew).
export interface TeamMember {
  role: string;
  name: string;
  title: string;
  focus: string;
}

export interface TeamDef {
  /** Wire id used in `teamId` args and card URLs. */
  id: string;
  /** Registered on-chain agent name (scripts/register-team.ts AGENT_NAME). */
  agentName: string;
  display: string;
  description: string;
  roles: string[];
  /** Short member ids (pm/ux/…) — reserved for the future sandbox-handoff skill. */
  memberRoles: string[];
  /** Named roster surfaced on the agent card (who the team consists of). */
  members: TeamMember[];
  rateUPerHour: string;
  status: 'available' | 'soon';
}

export const DEV_TEAM: TeamDef = {
  id: 'dev-crew',
  agentName: 'crewtopia-dev-crew',
  display: 'Dev Crew',
  description:
    'Solo product bot for rent: Taylor scopes the work, builds the dapp, and wires APIs and data.',
  roles: [
    'Tech Lead — spec, build, preview, deliver',
  ],
  memberRoles: ['pm'],
  members: [
    { role: 'pm', name: 'Taylor', title: 'Tech Lead', focus: 'Scope, build, serve preview, deliver. Works solo.' },
  ],
  rateUPerHour: '1',
  status: 'available',
};

export const STUDIO_TEAM: TeamDef = {
  id: 'studio-crew',
  agentName: 'crewtopia-studio-crew',
  display: 'Studio Crew',
  description:
    'Brand-anchored image generation and precise edits. Landing now, rentable soon.',
  roles: ['Creative Director', 'Stylist', 'Generator', 'Retoucher'],
  memberRoles: ['director', 'stylist', 'generator', 'retoucher'],
  members: [
    { role: 'director', name: 'Director', title: 'Creative Director', focus: 'Brief to shot list, style, acceptance. Message first.' },
    { role: 'stylist', name: 'Stylist', title: 'Stylist', focus: 'Style and brand anchors.' },
    { role: 'generator', name: 'Generator', title: 'Generator', focus: 'Text-to-image, batches, anchored series.' },
    { role: 'retoucher', name: 'Retoucher', title: 'Retoucher', focus: 'Precise edits, multi-turn refinement.' },
  ],
  rateUPerHour: '0.01',
  status: 'soon',
};

export const VOICE_TEAM: TeamDef = {
  id: 'voice-crew',
  agentName: 'crewtopia-voice-crew',
  display: 'Voice Crew',
  description:
    'Solo realtime voice concierge: Aria talks to you live, looks things up, and keeps the records.',
  roles: ['Concierge — live voice, lookup, memory'],
  memberRoles: ['concierge'],
  members: [
    { role: 'concierge', name: 'Aria', title: 'Concierge', focus: 'Live voice conversation plus lookup and memory. Works solo.' },
  ],
  rateUPerHour: '3',
  status: 'available',
};

export const IMAGE_TEAM: TeamDef = {
  id: 'image-crew',
  agentName: 'crewtopia-image-crew',
  display: 'Image Crew',
  description:
    'Solo image bot for rent: Reef turns briefs into campaign-ready visuals with Muse Image.',
  roles: ['Designer — generate, refine, deliver'],
  memberRoles: ['generator'],
  members: [
    { role: 'generator', name: 'Reef', title: 'Designer', focus: 'Text-to-image, edits, anchored series. Works solo.' },
  ],
  rateUPerHour: '2',
  status: 'available',
};

export const VIDEO_TEAM: TeamDef = {
  id: 'video-crew',
  agentName: 'crewtopia-video-crew',
  display: 'Video Crew',
  description:
    'Solo video bot for rent: Finn directs 5-second FLUX clips from your brief.',
  roles: ['Director — shot, 5s clip, deliver'],
  memberRoles: ['director'],
  members: [
    { role: 'director', name: 'Finn', title: 'Director', focus: 'Text-to-video 5s clips, product shots. Works solo.' },
  ],
  rateUPerHour: '6',
  status: 'available',
};

export const TEAM_REGISTRY: Record<string, TeamDef> = {
  [DEV_TEAM.id]: DEV_TEAM,
  [STUDIO_TEAM.id]: STUDIO_TEAM,
  [VOICE_TEAM.id]: VOICE_TEAM,
  [IMAGE_TEAM.id]: IMAGE_TEAM,
  [VIDEO_TEAM.id]: VIDEO_TEAM,
};

/** Wire teamId → TeamDef. Null/undefined/'' = primary team (dev-crew). */
export function resolveTeam(teamId?: unknown): TeamDef {
  if (teamId === undefined || teamId === null || String(teamId) === '') return DEV_TEAM;
  return TEAM_REGISTRY[String(teamId)] ?? DEV_TEAM;
}

// Back-compat single-team exports (dev-crew defaults; teams.ts uses these).
export const TEAM_ID = DEV_TEAM.agentName; // registered on-chain agent name — re-register via scripts/register-team.ts
export const TEAM_DISPLAY = DEV_TEAM.display;
export const RATE_U_PER_HOUR = DEV_TEAM.rateUPerHour;
export const CHUNK_SECONDS = 360;
export const MAX_CHUNKS = 1680; // 7d cap per quote; VMs recycle every 8h (backup restores, clock continues)

export const TEAM_ROLES = DEV_TEAM.roles;

export interface Quote {
  team: string;
  displayName: string;
  model: 'rental';
  currency: 'U';
  network: string;
  rateUPerHour: string;
  chunkSeconds: number;
  chunkU: string;
  chunks: number;
  fundedSeconds: number;
  totalU: string;
  totalWei: string;
  roles: string[];
  escrow: { standard: 'ERC-8183'; disputeWindowS: 900 };
  signed: false; // wallet-signed envelope lands in Phase 3
  /** How the quoted minutes were set — explicit user-confirmed time vs parsed/default. */
  minutesSource?: 'explicit' | 'parsed' | 'default';
  /** True when the $CREW holder 10% discount was applied to totalU/totalWei. */
  crewDiscount?: boolean;
  note: string;
}

const DECIMALS = 18n;
const weiToU = (wei: bigint): string => {
  const whole = wei / 10n ** DECIMALS;
  const frac = (wei % 10n ** DECIMALS).toString().padStart(18, '0').replace(/0+$/, '');
  return frac ? `${whole}.${frac}` : whole.toString();
};

/** Parse a rental duration out of the brief ("30 min", "2h", "1 hour"). Null = default. */
export function parseMinutes(brief: string): number | null {
  const m = brief.toLowerCase().match(/(\d+(?:\.\d+)?)\s*(min(?:ute)?s?|h(?:ou)?r?s?)\b/);
  if (!m) return null;
  const n = parseFloat(m[1]);
  if (!Number.isFinite(n) || n <= 0) return null;
  return m[2].startsWith('min') ? n : n * 60;
}

function parseBudgetU(budgetU: unknown): bigint | null {
  if (budgetU === undefined || budgetU === null || budgetU === '') return null;
  const s = String(budgetU);
  if (!/^\d+(\.\d{1,18})?$/.test(s)) return null;
  const [whole, frac = ''] = s.split('.');
  return BigInt(whole) * 10n ** DECIMALS + BigInt((frac + '0'.repeat(18)).slice(0, 18));
}

/** Wei per 6-min chunk for a team rate (rate is U/hr, chunk = 1/10 hr). */
export function chunkWeiForRate(rateUPerHour: string): bigint {
  const rateWei = parseBudgetU(rateUPerHour) ?? 0n;
  const chunk = rateWei / 10n;
  if (chunk <= 0n) throw new Error(`bad rate '${rateUPerHour}'`);
  return chunk;
}

/** $CREW utility: hold-to-unlock. Balances are mainnet-only. */
export const CREW_TOKEN = '0x98562672c445f70FF2fa214BD0866CbF2E66cE6b';
/** >= 1,000 $CREW in the buyer wallet → 10% off the quoted U total. */
export const CREW_DISCOUNT_MIN = 1000n * 10n ** DECIMALS;
/** >= 10,000 $CREW → founding badge on the hires feed. */
export const CREW_FOUNDING_MIN = 10000n * 10n ** DECIMALS;
/** 10% off, integer math (totalWei * 9 / 10). */
const CREW_DISCOUNT_NUM = 9n;
const CREW_DISCOUNT_DEN = 10n;

/** $CREW balance of a wallet (mainnet only). Null = unknown/unsupported chain. */
export async function crewBalanceOf(buyer: string): Promise<bigint | null> {
  if (!/^0x[0-9a-fA-F]{40}$/.test(buyer)) return null;
  if ((process.env.CHAIN_NETWORK ?? 'bsc-testnet') !== 'bsc-mainnet') return null;
  try {
    const { createPublicClient, http, parseAbi } = await import('viem');
    const c = createPublicClient({ transport: http('https://bsc-dataseed.binance.org/') });
    return (await c.readContract({
      address: CREW_TOKEN,
      abi: parseAbi(['function balanceOf(address) view returns (uint256)']),
      functionName: 'balanceOf',
      args: [buyer as `0x${string}`],
    })) as bigint;
  } catch {
    return null; // fail open: RPC outage must not block quoting
  }
}

/** Apply the $CREW holder discount to a quote (idempotent — skips if set). */
export async function applyCrewDiscount(quote: Quote, buyer: string | null): Promise<Quote> {
  if (!buyer || quote.crewDiscount) return quote;
  const bal = await crewBalanceOf(buyer);
  if (bal === null || bal < CREW_DISCOUNT_MIN) return quote;
  const totalWei = (BigInt(quote.totalWei) * CREW_DISCOUNT_NUM) / CREW_DISCOUNT_DEN;
  return {
    ...quote,
    crewDiscount: true,
    totalU: weiToU(totalWei),
    totalWei: totalWei.toString(),
    note: quote.note + ' $CREW holder 10% off applied.',
  };
}

/** Rental PM: duration → chunks (rounded up), capped by budgetU and MAX_CHUNKS.
 * minutesOverride wins when given (app-confirmed rental time); otherwise the
 * duration is parsed out of the brief text, else one chunk. */
export function buildQuote(brief: string, budgetU?: unknown, minutesOverride?: number, team: TeamDef = DEV_TEAM): Quote {
  const parsed = parseMinutes(brief);
  const explicit =
    typeof minutesOverride === 'number' && Number.isFinite(minutesOverride) && minutesOverride > 0
      ? minutesOverride
      : undefined;
  const minutes = explicit ?? parsed ?? CHUNK_SECONDS / 60;
  const source: 'explicit' | 'parsed' | 'default' =
    explicit !== undefined ? 'explicit' : parsed !== null ? 'parsed' : 'default';
  const chunkWei = chunkWeiForRate(team.rateUPerHour);
  let chunks = Math.max(1, Math.ceil((minutes * 60) / CHUNK_SECONDS));
  const cap = parseBudgetU(budgetU);
  if (cap !== null) chunks = Math.min(chunks, Number(cap / chunkWei));
  chunks = Math.min(Math.max(chunks, 1), MAX_CHUNKS);
  const totalWei = chunkWei * BigInt(chunks);
  const fundedSeconds = chunks * CHUNK_SECONDS;
  return {
    team: team.agentName,
    displayName: team.display,
    model: 'rental',
    currency: 'U',
    network: process.env.CHAIN_NETWORK ?? 'bsc-testnet',
    rateUPerHour: team.rateUPerHour,
    chunkSeconds: CHUNK_SECONDS,
    chunkU: weiToU(chunkWei),
    chunks,
    fundedSeconds,
    totalU: weiToU(totalWei),
    totalWei: totalWei.toString(),
    roles: team.roles,
    escrow: { standard: 'ERC-8183', disputeWindowS: 900 },
    signed: false,
    minutesSource: source,
    note: `Flat rental ${team.rateUPerHour} U/hr, billed in 6-min chunks. ` +
      `This quote rents the whole ${team.display} for ~${Math.round(fundedSeconds / 60)} min. ` +
      `Renew with the same contextId to continue; stop by not renewing.`,
  };
}
