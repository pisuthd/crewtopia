'use client';

import { createWalletClient, custom, formatEther, type WalletClient } from 'viem';
import { getAddChainParams, getChainConfig, getPublicClient, type ChainKey } from './chains';

export type EIP1193Provider = {
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
  on?: (event: string, handler: (...args: unknown[]) => void) => void;
  removeListener?: (event: string, handler: (...args: unknown[]) => void) => void;
};

export type WalletInfo = {
  uuid: string;
  name: string;
  icon: string;
  rdns: string;
};

export type Wallet = {
  info: WalletInfo;
  provider: EIP1193Provider;
};

type AnnounceDetail = {
  info: WalletInfo;
  provider: EIP1193Provider;
};

/**
 * Discover all EIP-6963 wallets.
 * Wallet-agnostic: treats every announcement identically, deduped by uuid.
 */
export function discoverWallets(timeoutMs = 400): Promise<Wallet[]> {
  if (typeof window === 'undefined') return Promise.resolve([]);
  return new Promise((resolve) => {
    const wallets = new Map<string, Wallet>();

    function handleProvider(event: Event) {
      const { info, provider } = (event as CustomEvent<AnnounceDetail>).detail;
      wallets.set(info.uuid, { info, provider });
    }

    window.addEventListener('eip6963:announceProvider', handleProvider as EventListener);
    window.dispatchEvent(new Event('eip6963:requestProvider'));

    setTimeout(() => {
      window.removeEventListener('eip6963:announceProvider', handleProvider as EventListener);
      resolve(Array.from(wallets.values()));
    }, timeoutMs);
  });
}

/** Switch (adding the chain first if the wallet doesn't know it, code 4902). */
export async function switchToChain(provider: EIP1193Provider, key: ChainKey): Promise<void> {
  const cfg = getChainConfig(key);
  const hex = `0x${cfg.id.toString(16)}`;
  try {
    await provider.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: hex }],
    });
  } catch (err: unknown) {
    const e = err as { code?: number };
    if (e?.code === 4902) {
      await provider.request({
        method: 'wallet_addEthereumChain',
        params: [getAddChainParams(key)],
      });
    } else {
      throw err;
    }
  }
}

/** Back-compat: pin to BNB Testnet. */
export async function switchToBnbTestnet(provider: EIP1193Provider): Promise<void> {
  return switchToChain(provider, 'testnet');
}

/**
 * Connect to the selected wallet and pin it to the selected chain
 * (testnet by default until the mainnet launch review).
 * Returns a viem WalletClient — same primitives the SDK/backend verify with.
 */
export async function connectWallet(wallet: Wallet, chainKey: ChainKey = 'testnet'): Promise<{
  wallet: Wallet;
  client: WalletClient;
  address: `0x${string}`;
  chainId: number;
}> {
  const cfg = getChainConfig(chainKey);
  const client = createWalletClient({
    chain: cfg.viem,
    transport: custom(wallet.provider as unknown as Parameters<typeof custom>[0]),
  });
  await client.requestAddresses();
  const [address] = await client.getAddresses();
  if (!address) throw new Error('Wallet returned no accounts');
  let chainId = await client.getChainId();
  if (chainId !== cfg.id) {
    await switchToChain(wallet.provider, chainKey);
    chainId = await client.getChainId();
  }
  return { wallet, client, address, chainId };
}

export function truncateAddress(addr: string): string {
  if (!addr) return '';
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

/** Native gas balance, trimmed to 4 decimals for display. Null on failure. */
export async function fetchBnbBalance(address: `0x${string}`, chainKey: ChainKey = 'testnet'): Promise<string | null> {
  try {
    const wei = await getPublicClient(chainKey).getBalance({ address });
    const full = formatEther(wei);
    const [whole, frac = ''] = full.split('.');
    return frac ? `${whole}.${frac.slice(0, 4).replace(/0+$/, '') || '0'}` : whole;
  } catch {
    return null;
  }
}
