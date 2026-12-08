'use client';

import { bsc, bscTestnet } from 'viem/chains';
import { createPublicClient, fallback, http, type Chain } from 'viem';

export type ChainKey = 'testnet' | 'mainnet';

/** Default network: mainnet only. The backend serves exactly one chain per
 * deployment (single escrow stack), so the UI offers no switcher. */
export const DEFAULT_CHAIN_KEY: ChainKey = 'mainnet';
export const CHAIN_ORDER: ChainKey[] = ['testnet', 'mainnet'];

export interface ChainContracts {
  /** ERC-8183 Commerce (escrow). Null = not deployed on this chain yet. */
  commerce: `0x${string}` | null;
  /** U (United Stables) token. */
  uToken: `0x${string}` | null;
  /** Agent ID registry (ERC-8004 on testnet mock, SPACE ID on mainnet). */
  agentRegistry: `0x${string}` | null;
  /** Reputation registry for onchain feedback. */
  reputation: `0x${string}` | null;
}

export interface ChainConfig {
  key: ChainKey;
  id: number;
  label: string;
  short: string;
  viem: Chain;
  rpcUrls: string[];
  explorer: string;
  nativeSymbol: string;
  /** Faucet exists on this chain (testnet only). */
  faucet: boolean;
  contracts: ChainContracts;
  agentIds: Record<string, number>;
}

// Ordered fastest-first (probed 2026-11-22: publicnode ~0.3s, BNB seeds 1-2s).
// NEXT_PUBLIC_RPC_URLS (comma-separated) prepends env URLs so local/dev can
// pin a node. viem's fallback() tries in order, moving on on failure.
const ENV_URLS = (process.env.NEXT_PUBLIC_RPC_URLS ?? '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

export const CHAINS: Record<ChainKey, ChainConfig> = {
  testnet: {
    key: 'testnet',
    id: bscTestnet.id, // 97
    label: 'BNB Testnet',
    short: 'Testnet',
    viem: bscTestnet,
    rpcUrls: [
      ...ENV_URLS,
      'https://bsc-testnet-rpc.publicnode.com',
      ...bscTestnet.rpcUrls.default.http,
      'https://data-seed-prebsc-2-s1.bnbchain.org:8545',
    ],
    explorer: 'https://testnet.bscscan.com',
    nativeSymbol: 'tBNB',
    faucet: true,
    contracts: {
      commerce: '0xa206c0517b6371c6638cd9e4a42Cc9f02A33B0DE',
      uToken: '0xc70B8741B8B07A6d61E54fd4B20f22Fa648E5565',
      agentRegistry: '0x2f8ac6f68311A4d61150205cFB85B85B0D58dd18f8d',
      reputation: '0x8004B663056A597Dffe9eCcC1965A193B7388713',
    },
    agentIds: {
      'dev-crew': 2919,
      'voice-crew': 2920,
      'image-crew': 3206,
      'video-crew': 3208,
      'crewtopia-dev-crew': 2919,
      'crewtopia-voice-crew': 2920,
      'crewtopia-image-crew': 3206,
      'crewtopia-video-crew': 3208,
    },
  },
  mainnet: {
    key: 'mainnet',
    id: bsc.id, // 56
    label: 'BNB Mainnet',
    short: 'Mainnet',
    viem: bsc,
    rpcUrls: [...ENV_URLS, 'https://bsc-rpc.publicnode.com', ...bsc.rpcUrls.default.http],
    explorer: 'https://bscscan.com',
    nativeSymbol: 'BNB',
    faucet: false,
    // Phase 1 values (verified onchain 2026-12-08): Commerce/U/Router/Policy
    // live on mainnet; ERC-8004 registry from the bnbagent-sdk preset.
    // Reputation registry TBD — feedback stays testnet-only until found.
    contracts: {
      commerce: '0xea4daa3100a767e86fded867729ae7446476eba6',
      uToken: '0xcE24439F2D9C6a2289F741120FE202248B666666',
      agentRegistry: '0x8004A169FB4a3325136EB29fA0ceB6D2e539a432',
      reputation: '0x8004BAa17C55a88189AE136b182e5fdA19dE9b63',
    },
    agentIds: {
      'dev-crew': 422691,
      'voice-crew': 422692,
      'image-crew': 422693,
      'video-crew': 422694,
      'crewtopia-dev-crew': 422691,
      'crewtopia-voice-crew': 422692,
      'crewtopia-image-crew': 422693,
      'crewtopia-video-crew': 422694,
    }, // filled after mainnet registration
  },
};

export function chainKeyFromId(id: number | null | undefined): ChainKey {
  if (id === bsc.id) return 'mainnet';
  return 'testnet';
}

export function getChainConfig(key: ChainKey): ChainConfig {
  return CHAINS[key] ?? CHAINS[DEFAULT_CHAIN_KEY];
}

export function publicTransport(key: ChainKey = DEFAULT_CHAIN_KEY) {
  const rpcUrls = getChainConfig(key).rpcUrls;
  return fallback(rpcUrls.map((url) => http(url)));
}

const clients = new Map<ChainKey, ReturnType<typeof createPublicClient>>();

export function getPublicClient(key: ChainKey = DEFAULT_CHAIN_KEY) {
  let c = clients.get(key);
  if (!c) {
    const cfg = getChainConfig(key);
    c = createPublicClient({ chain: cfg.viem, transport: publicTransport(key) });
    clients.set(key, c);
  }
  return c;
}

export function getAddChainParams(key: ChainKey = DEFAULT_CHAIN_KEY) {
  const cfg = getChainConfig(key);
  return {
    chainId: `0x${cfg.id.toString(16)}`,
    chainName: cfg.viem.name,
    rpcUrls: cfg.rpcUrls,
    blockExplorerUrls: [cfg.explorer],
    nativeCurrency: cfg.viem.nativeCurrency,
  };
}

export function getExplorerAddressUrl(address: string, key: ChainKey = DEFAULT_CHAIN_KEY): string {
  return `${getChainConfig(key).explorer}/address/${address}`;
}

export function getExplorerTxUrl(hash: string, key: ChainKey = DEFAULT_CHAIN_KEY): string {
  return `${getChainConfig(key).explorer}/tx/${hash}`;
}

// Back-compat: the app was testnet-only; these now mean "testnet".
export const BNB_TESTNET_ID = bscTestnet.id; // 97
export const RPC_URLS = CHAINS.testnet.rpcUrls;
