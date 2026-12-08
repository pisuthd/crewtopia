'use client';

import { decodeErrorResult, encodeFunctionData, formatUnits, getAddress, parseEventLogs, type WalletClient } from 'viem';
import { chainKeyFromId, getChainConfig, getExplorerTxUrl, getPublicClient, type ChainKey } from './chains';

/** Commerce (escrow) + U token addresses per chain — mirrors @bnbagent/sdk config.
 * Mainnet fills in at Phase 1; reads throw a clear error until then. */
export function contractsFor(chainKey: ChainKey): { commerce: `0x${string}`; uToken: `0x${string}` } {
  const cfg = getChainConfig(chainKey);
  if (!cfg.contracts.commerce || !cfg.contracts.uToken) {
    throw new Error(`${cfg.label} contracts are not deployed yet — stay on BNB Testnet for now`);
  }
  return { commerce: getAddress(cfg.contracts.commerce), uToken: getAddress(cfg.contracts.uToken) };
}

function contractsForChainId(chainId: number): { key: ChainKey; commerce: `0x${string}`; uToken: `0x${string}` } {
  const key = chainKeyFromId(chainId);
  return { key, ...contractsFor(key) };
}

const ERC20_ABI = [
  { type: 'function', name: 'balanceOf', stateMutability: 'view', inputs: [{ type: 'address' }], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'allowance', stateMutability: 'view', inputs: [{ type: 'address' }, { type: 'address' }], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'approve', stateMutability: 'nonpayable', inputs: [{ type: 'address' }, { type: 'uint256' }], outputs: [{ type: 'bool' }] },
] as const;

const COMMERCE_ABI = [
  { type: 'function', name: 'createJob', stateMutability: 'nonpayable', inputs: [{ type: 'address' }, { type: 'address' }, { type: 'uint256' }, { type: 'string' }, { type: 'address' }], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'setBudget', stateMutability: 'nonpayable', inputs: [{ type: 'uint256' }, { type: 'uint256' }, { type: 'bytes' }], outputs: [] },
  { type: 'function', name: 'fund', stateMutability: 'nonpayable', inputs: [{ type: 'uint256' }, { type: 'uint256' }, { type: 'bytes' }], outputs: [] },
  { type: 'event', name: 'JobCreated', inputs: [{ type: 'uint256', indexed: true, name: 'jobId' }, { type: 'address', indexed: true, name: 'client' }, { type: 'address', indexed: true, name: 'provider' }, { type: 'address', indexed: false, name: 'evaluator' }, { type: 'uint256', indexed: false, name: 'expiredAt' }, { type: 'address', indexed: false, name: 'hook' }] },
  // Zero-input custom errors (match SDK ABI) — decode-only, for debug.
  { type: 'error', name: 'Unauthorized', inputs: [] },
  { type: 'error', name: 'NotClient', inputs: [] },
  { type: 'error', name: 'WrongStatus', inputs: [] },
  { type: 'error', name: 'InvalidJob', inputs: [] },
  { type: 'error', name: 'BudgetMismatch', inputs: [] },
  { type: 'error', name: 'ZeroBudget', inputs: [] },
] as const;

const ROUTER_ABI = [
  { type: 'function', name: 'registerJob', stateMutability: 'nonpayable', inputs: [{ type: 'uint256' }, { type: 'address' }], outputs: [] },
] as const;

/** Buyer-side escrow params (from the accept skill artifact). */
export interface JobParams {
  commerce: `0x${string}`;
  router: `0x${string}`;
  policy: `0x${string}`;
  provider: `0x${string}`;
  evaluator: `0x${string}`;
  hook: `0x${string}`;
  expiredAt: string;
  description: string;
  totalWei: string;
  totalU: string;
  token: string;
  renewal: boolean;
  buyer: string;
}

const API = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, '') ?? '';

const publicClient = (key: ChainKey = 'testnet') => getPublicClient(key);

async function gasPriceBuffered(key: ChainKey) {
  const price = await publicClient(key).getGasPrice();
  return (price * BigInt(120)) / BigInt(100);
}

/** Canonical buyer-binding message — must match backend lambda/a2a/messages.ts. */
export function bindMessage(buyerAddress: string, nonce: string): string {
  return `Crewtopia hire binding v1\nbuyer: ${buyerAddress}\nnonce: ${nonce}`;
}

export async function getUBalance(address: `0x${string}`, chainKey: ChainKey = 'testnet'): Promise<string> {
  const { uToken } = contractsFor(chainKey);
  const bal = (await publicClient(chainKey).readContract({
    address: uToken,
    abi: ERC20_ABI,
    functionName: 'balanceOf',
    args: [address],
  })) as bigint;
  return formatUnits(bal, 18);
}

export async function approveU(client: WalletClient, account: `0x${string}`, amountWei: bigint): Promise<`0x${string}`> {
  const chainId = await client.getChainId();
  const { key, uToken, commerce } = contractsForChainId(chainId);
  const cfg = getChainConfig(key);
  return client.writeContract({
    address: uToken,
    abi: ERC20_ABI,
    functionName: 'approve',
    args: [commerce, amountWei],
    chain: cfg.viem,
    account,
    gasPrice: await gasPriceBuffered(key),
  });
}

export async function fundJob(
  client: WalletClient,
  account: `0x${string}`,
  jobId: bigint,
  amountWei: bigint,
): Promise<`0x${string}`> {
  const chainId = await client.getChainId();
  const { key, commerce } = contractsForChainId(chainId);
  return client.writeContract({
    address: commerce,
    abi: COMMERCE_ABI,
    functionName: 'fund',
    args: [jobId, amountWei, '0x'],
    chain: getChainConfig(key).viem,
    account,
    gasPrice: await gasPriceBuffered(key),
  });
}

/** Buyer anchors the escrow job as client (createJob on commerce). Returns jobId. */
export async function createEscrowJob(
  client: WalletClient,
  account: `0x${string}`,
  p: JobParams,
): Promise<string> {
  const chainId = await client.getChainId();
  const { key } = contractsForChainId(chainId);
  const cfg = getChainConfig(key);
  const hash = await client.writeContract({
    address: p.commerce,
    abi: COMMERCE_ABI,
    functionName: 'createJob',
    args: [p.provider, p.evaluator as `0x${string}`, BigInt(p.expiredAt), p.description, p.hook as `0x${string}`],
    chain: cfg.viem,
    account,
    gasPrice: await gasPriceBuffered(key),
  });
  const receipt = await publicClient(key).waitForTransactionReceipt({ hash });
  const logs = parseEventLogs({ abi: COMMERCE_ABI, logs: receipt.logs, eventName: 'JobCreated' });
  const jobId = (logs[0] as any)?.args?.jobId;
  if (jobId == null) throw new Error(`createJob confirmed (${hash}) but no JobCreated log — check the explorer and retry`);
  return String(jobId);
}

/** Buyer binds the policy on the router, then sets their own budget. */
export async function registerAndBudget(
  client: WalletClient,
  account: `0x${string}`,
  p: JobParams,
  jobId: bigint,
): Promise<void> {
  const chainId = await client.getChainId();
  const { key } = contractsForChainId(chainId);
  const cfg = getChainConfig(key);
  const gasPrice = await gasPriceBuffered(key);
  const h1 = await client.writeContract({
    address: p.router, abi: ROUTER_ABI, functionName: 'registerJob',
    args: [jobId, p.policy as `0x${string}`], chain: cfg.viem, account, gasPrice,
  });
  await publicClient(key).waitForTransactionReceipt({ hash: h1 });
  const h2 = await client.writeContract({
    address: p.commerce, abi: COMMERCE_ABI, functionName: 'setBudget',
    args: [jobId, BigInt(p.totalWei), '0x'], chain: cfg.viem, account, gasPrice,
  });
  await publicClient(key).waitForTransactionReceipt({ hash: h2 });
}

/** eth_call dry-run of fund(): returns the decoded custom error (if any)
 * without spending gas. Debug only — the real tx may still differ. */
export async function simulateFund(
  account: `0x${string}`,
  jobId: bigint,
  amountWei: bigint,
  chainKey: ChainKey = 'testnet',
): Promise<{ ok: boolean; revert?: string; raw?: string }> {
  const { commerce } = contractsFor(chainKey);
  const data = encodeFunctionData({ abi: COMMERCE_ABI, functionName: 'fund', args: [jobId, amountWei, '0x'] });
  try {
    await publicClient(chainKey).call({ account, to: commerce, data });
    return { ok: true };
  } catch (e: any) {
    // viem nests the returndata variously — dig for the first 0x bytes.
    const raw: string | undefined =
      e?.cause?.data ?? e?.data?.data ?? e?.cause?.cause?.data ?? (typeof e?.cause === 'string' ? e.cause : undefined);
    if (raw && typeof raw === 'string' && raw.startsWith('0x')) {
      try {
        const decoded = decodeErrorResult({ abi: COMMERCE_ABI, data: raw as `0x${string}` });
        return { ok: false, revert: decoded.errorName, raw };
      } catch {
        return { ok: false, revert: `(undecodable ${raw.slice(0, 10)})`, raw };
      }
    }
    return { ok: false, revert: e instanceof Error ? e.message.slice(0, 160) : String(e).slice(0, 160) };
  }
}

/** U allowance the escrow can pull from this wallet (debug). */
export async function getUAllowance(owner: `0x${string}`, chainKey: ChainKey = 'testnet'): Promise<string> {
  const { uToken, commerce } = contractsFor(chainKey);
  const raw = (await publicClient(chainKey).readContract({
    address: uToken,
    abi: ERC20_ABI,
    functionName: 'allowance',
    args: [owner, commerce],
  })) as bigint;
  return formatUnits(raw, 18);
}

/** Public A2A call (no session needed) — accept quote / poll status. */
export async function a2aSend(data: Record<string, unknown>): Promise<{ text: string; artifacts: any[] }> {
  let res: Response;
  try {
    res = await fetch(`${API}/a2a/message/send`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'message/send',
        params: { message: { messageId: crypto.randomUUID(), role: 'user', parts: [{ kind: 'data', data }] } },
      }),
    });
  } catch {
    throw new Error('Network unreachable — check your connection and retry. Nothing moved on-chain from this step alone.');
  }
  if (!res.ok) {
    if (res.status === 504 || res.status === 502 || res.status === 503) {
      throw new Error('Server timed out after 29s — on-chain work may still have completed. Retry: the card resumes from anything already created.');
    }
    throw new Error(`Server error ${res.status} — retry in a moment.`);
  }
  let body: any;
  try {
    body = await res.json();
  } catch {
    throw new Error('Unreadable server reply — retry. On-chain work may still have completed; the card resumes it.');
  }
  if (body?.error) throw new Error(body.error.message ?? 'A2A call failed');
  const msg = body?.result?.status?.message;
  const text: string = msg?.parts?.[0]?.text ?? '';
  const artifacts: any[] = body?.result?.artifacts ?? [];
  return { text, artifacts };
}

export function parseStatus(text: string): string | null {
  return /status=(\w+)/.exec(text)?.[1] ?? null;
}

export const explorerTx = (hash: string, key: ChainKey = 'testnet'): string => getExplorerTxUrl(hash, key);
