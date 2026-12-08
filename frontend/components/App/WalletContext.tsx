'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { WalletClient } from 'viem';
import {
  connectWallet as libConnectWallet,
  discoverWallets,
  fetchBnbBalance,
  switchToChain,
  type Wallet,
} from '@/lib/wallet';
import { getChainConfig, type ChainKey } from '@/lib/chains';
import { useNetwork } from '@/lib/network';

type WalletState = {
  wallet: Wallet | null;
  address: `0x${string}` | null;
  chainId: number | null;
  client: WalletClient | null;
  balance: string | null;
  isConnecting: boolean;
  error: string | null;
};

type WalletContextValue = WalletState & {
  isConnected: boolean;
  isCorrectChain: boolean;
  wallets: Wallet[];
  discover: () => Promise<Wallet[]>;
  connect: (wallet: Wallet) => Promise<void>;
  disconnect: () => void;
  switchNetwork: (key?: ChainKey) => Promise<void>;
};

const WalletContext = createContext<WalletContextValue | null>(null);
const LS_KEY = 'crewtopia:lastRdns';

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<WalletState>({
    wallet: null,
    address: null,
    chainId: null,
    client: null,
    balance: null,
    isConnecting: false,
    error: null,
  });
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const { chainKey } = useNetwork();
  const expectedId = getChainConfig(chainKey).id;

  const discover = useCallback(async () => {
    const found = await discoverWallets();
    setWallets(found);
    return found;
  }, []);

  const connect = useCallback(async (wallet: Wallet) => {
    setState((s) => ({ ...s, isConnecting: true, error: null }));
    try {
      const res = await libConnectWallet(wallet, chainKey);
      setState({
        wallet: res.wallet,
        address: res.address,
        chainId: res.chainId,
        client: res.client,
        balance: null,
        isConnecting: false,
        error: null,
      });
      try {
        localStorage.setItem(LS_KEY, wallet.info.rdns);
      } catch {}
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      setState((s) => ({ ...s, isConnecting: false, error: msg }));
      throw e;
    }
  }, [chainKey]);

  const disconnect = useCallback(() => {
    setState({
      wallet: null,
      address: null,
      chainId: null,
      client: null,
      balance: null,
      isConnecting: false,
      error: null,
    });
    try {
      localStorage.removeItem(LS_KEY);
    } catch {}
  }, []);

  const switchNetwork = useCallback(async (key?: Parameters<typeof switchToChain>[1]) => {
    if (!state.wallet) throw new Error('No wallet connected');
    await switchToChain(state.wallet.provider, key ?? chainKey);
    try {
      if (state.client) {
        const id = await state.client.getChainId();
        setState((s) => ({ ...s, chainId: id }));
      }
    } catch {}
  }, [state.wallet, state.client, chainKey]);

  // discover on mount
  useEffect(() => {
    discover();
  }, [discover]);

  // Gas balance for the connected wallet on the selected chain.
  useEffect(() => {
    if (!state.address || state.chainId !== expectedId) {
      setState((s) => (s.balance === null ? s : { ...s, balance: null }));
      return;
    }
    let alive = true;
    void fetchBnbBalance(state.address, chainKey).then((balance) => {
      if (alive) setState((s) => ({ ...s, balance }));
    });
    return () => {
      alive = false;
    };
  }, [state.address, state.chainId, chainKey, expectedId]);

  // auto-reconnect if last rdns exists and wallet announced
  useEffect(() => {
    if (state.wallet || state.isConnecting) return;
    if (wallets.length === 0) return;
    let rdns: string | null = null;
    try {
      rdns = localStorage.getItem(LS_KEY);
    } catch {}
    if (!rdns) return;
    const found = wallets.find((w) => w.info.rdns === rdns);
    if (found) {
      // silent reconnect — don't throw
      connect(found).catch(() => {});
    }
  }, [wallets, state.wallet, state.isConnecting, connect]);

  // listen to wallet events
  useEffect(() => {
    if (!state.wallet?.provider) return;
    const prov = state.wallet.provider;
    const handleAccountsChanged = (...args: unknown[]) => {
      const accounts = args[0] as string[] | undefined;
      if (!accounts || accounts.length === 0) {
        disconnect();
      } else {
        setState((s) => ({ ...s, address: accounts[0] as `0x${string}` }));
      }
    };
    const handleChainChanged = (...args: unknown[]) => {
      const chainHex = args[0] as string;
      const id = Number.parseInt(chainHex, 16);
      if (!Number.isNaN(id)) setState((s) => ({ ...s, chainId: id }));
    };
    const handleDisconnect = () => disconnect();

    prov.on?.('accountsChanged', handleAccountsChanged);
    prov.on?.('chainChanged', handleChainChanged);
    prov.on?.('disconnect', handleDisconnect);
    return () => {
      prov.removeListener?.('accountsChanged', handleAccountsChanged);
      prov.removeListener?.('chainChanged', handleChainChanged);
      prov.removeListener?.('disconnect', handleDisconnect);
    };
  }, [state.wallet, disconnect]);

  const value = useMemo<WalletContextValue>(
    () => ({
      ...state,
      isConnected: !!state.address,
      isCorrectChain: state.chainId === expectedId,
      wallets,
      discover,
      connect,
      disconnect,
      switchNetwork,
    }),
    [state, wallets, discover, connect, disconnect, switchNetwork],
  );

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet() {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error('useWallet must be used within WalletProvider');
  return ctx;
}
