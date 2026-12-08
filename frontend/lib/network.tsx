'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { CHAIN_ORDER, DEFAULT_CHAIN_KEY, getChainConfig, type ChainKey } from './chains';

const LS_KEY = 'crewtopia:chain';

type NetworkContextValue = {
  chainKey: ChainKey;
  setChainKey: (key: ChainKey) => void;
};

const NetworkContext = createContext<NetworkContextValue | null>(null);

export function NetworkProvider({ children }: { children: React.ReactNode }) {
  // Single-network app: mainnet only. Persisted choice from the old
  // testnet-era switcher is ignored on purpose.
  const [chainKey] = useState<ChainKey>(DEFAULT_CHAIN_KEY);

  useEffect(() => {
    try {
      localStorage.setItem(LS_KEY, DEFAULT_CHAIN_KEY);
    } catch {}
  }, []);

  const setChainKey = useCallback((_key: ChainKey) => {
    // Single-network app: switcher removed, mainnet only. No-op by design.
  }, []);

  const value = useMemo(() => ({ chainKey, setChainKey }), [chainKey, setChainKey]);
  return <NetworkContext.Provider value={value}>{children}</NetworkContext.Provider>;
}

export function useNetwork(): NetworkContextValue {
  const ctx = useContext(NetworkContext);
  if (!ctx) throw new Error('useNetwork must be used within NetworkProvider');
  return ctx;
}

/** All networks (single entry while the app is mainnet-only). */
export function useNetworks() {
  return useMemo(() => CHAIN_ORDER.map((key) => getChainConfig(key)), []);
}
