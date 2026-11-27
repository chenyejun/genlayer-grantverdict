"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createAccount, generatePrivateKey } from "genlayer-js";
import {
  STUDIONET,
  localKeyClient,
  walletClient,
  type GenLayerClient,
} from "./genlayer";

declare global {
  interface Window {
    ethereum?: {
      request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
      on?: (event: string, cb: (...args: unknown[]) => void) => void;
      removeListener?: (event: string, cb: (...args: unknown[]) => void) => void;
      isMetaMask?: boolean;
    };
  }
}

export type WalletMode = "metamask" | "testwallet";

interface WalletState {
  address: string | null;
  mode: WalletMode | null;
  balance: string | null;
  connecting: boolean;
  error: string | null;
  /** Write-capable client for the connected account, or null. */
  client: GenLayerClient | null;
  hasMetaMask: boolean;
  connectMetaMask: () => Promise<void>;
  connectTestWallet: () => Promise<void>;
  disconnect: () => void;
  refreshBalance: () => Promise<void>;
}

const WalletContext = createContext<WalletState | null>(null);

const TEST_KEY = "grantverdict-testwallet-key";

/** Fund a fresh StudioNet address from the public Studio faucet.
 *  The Studio RPC exposes sim_fundAccount; 10 GEN covers many writes. */
async function fundFromFaucet(address: string): Promise<boolean> {
  try {
    const res = await fetch(STUDIONET.rpcUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "sim_fundAccount",
        params: [address, "10000000000000000000"],
      }),
    });
    const json = (await res.json()) as { result?: string; error?: unknown };
    return Boolean(json.result && !json.error);
  } catch {
    return false;
  }
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const [address, setAddress] = useState<string | null>(null);
  const [mode, setMode] = useState<WalletMode | null>(null);
  const [balance, setBalance] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [testKey, setTestKey] = useState<string | null>(null);
  const clientRef = useRef<GenLayerClient | null>(null);

  const hasMetaMask =
    typeof window !== "undefined" && Boolean(window.ethereum);

  const refreshBalance = useCallback(async () => {
    if (!address) return;
    try {
      const res = await fetch(STUDIONET.rpcUrl, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "eth_getBalance",
          params: [address, "latest"],
        }),
      });
      const json = (await res.json()) as { result?: string };
      if (!json.result) return;
      const v = BigInt(json.result);
      const whole = v / 10n ** 18n;
      const frac = (v % 10n ** 18n).toString().padStart(18, "0").slice(0, 2);
      setBalance(`${whole}.${frac}`);
    } catch {
      setBalance(null);
    }
  }, [address]);

  useEffect(() => {
    refreshBalance();
  }, [refreshBalance]);

  const connectMetaMask = useCallback(async () => {
    setError(null);
    const eth = window.ethereum;
    if (!eth) {
      setError("No injected wallet found. Install MetaMask, or use the throwaway test wallet below.");
      return;
    }
    setConnecting(true);
    try {
      const accounts = (await eth.request({
        method: "eth_requestAccounts",
      })) as string[];
      const account = accounts[0];
      if (!account) throw new Error("Wallet returned no accounts.");
      const chainId = (await eth.request({ method: "eth_chainId" })) as string;
      if (chainId.toLowerCase() !== STUDIONET.chainIdHex.toLowerCase()) {
        try {
          await eth.request({
            method: "wallet_switchEthereumChain",
            params: [{ chainId: STUDIONET.chainIdHex }],
          });
        } catch (switchErr) {
          const e = switchErr as { code?: number };
          if (e.code === 4902) {
            await eth.request({
              method: "wallet_addEthereumChain",
              params: [
                {
                  chainId: STUDIONET.chainIdHex,
                  chainName: STUDIONET.name,
                  nativeCurrency: { name: "GEN", symbol: STUDIONET.symbol, decimals: 18 },
                  rpcUrls: [STUDIONET.rpcUrl],
                  blockExplorerUrls: [STUDIONET.explorer],
                },
              ],
            });
          } else {
            throw switchErr;
          }
        }
      }
      clientRef.current = walletClient(account as `0x${string}`, eth);
      setAddress(account);
      setMode("metamask");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Wallet connection failed.");
    } finally {
      setConnecting(false);
    }
  }, []);

  const connectTestWallet = useCallback(async () => {
    setError(null);
    setConnecting(true);
    try {
      let key = sessionStorage.getItem(TEST_KEY);
      if (!key) {
        // Generate a fresh throwaway key. It is only ever stored in this
        // browser's session storage, never sent anywhere.
        key = generatePrivateKey();
        sessionStorage.setItem(TEST_KEY, key);
      }
      const account = createAccount(key as `0x${string}`);
      const funded = await fundFromFaucet(account.address);
      if (!funded) {
        throw new Error("Studio faucet did not fund the test wallet. Try again in a moment.");
      }
      clientRef.current = localKeyClient(account);
      setTestKey(key);
      setAddress(account.address);
      setMode("testwallet");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Test wallet setup failed.");
    } finally {
      setConnecting(false);
    }
  }, []);

  const disconnect = useCallback(() => {
    clientRef.current = null;
    setAddress(null);
    setMode(null);
    setBalance(null);
    setTestKey(null);
    setError(null);
  }, []);

  const value = useMemo<WalletState>(
    () => ({
      address,
      mode,
      balance,
      connecting,
      error,
      client: clientRef.current,
      hasMetaMask,
      connectMetaMask,
      connectTestWallet,
      disconnect,
      refreshBalance,
    }),
    [address, mode, balance, connecting, error, hasMetaMask, connectMetaMask, connectTestWallet, disconnect, refreshBalance],
  );

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet(): WalletState {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error("useWallet must be used inside WalletProvider");
  return ctx;
}
