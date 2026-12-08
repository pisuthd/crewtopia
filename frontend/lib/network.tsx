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
  const [chainKey, setChainKeyState] = useState<ChainKey>(DEFAULT_CHAIN_KEY);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(LS_KEY) as ChainKey | null;
      if (saved === 'testnet' || saved === 'mainnet') setChainKeyState(saved);
    } catch {}
  }, []);

  const setChainKey = useCallback((key: ChainKey) => {
    setChainKeyState(key);
    try {
      localStorage.setItem(LS_KEY, key);
    } catch {}
  }, []);

  const value = useMemo(() => ({ chainKey, setChainKey }), [chainKey, setChainKey]);
  return <NetworkContext.Provider value={value}>{children}</NetworkContext.Provider>;
}

export function useNetwork(): NetworkContextValue {
  const ctx = useContext(NetworkContext);
  if (!ctx) throw new Error('useNetwork must be used within NetworkProvider');
  return ctx;
}

/** All selectable networks in order (testnet first = default). */
export function useNetworks() {
  return useMemo(() => CHAIN_ORDER.map((key) => getChainConfig(key)), []);
}
