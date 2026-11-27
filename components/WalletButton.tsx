"use client";

import { useState } from "react";
import { useWallet } from "@/lib/wallet";
import { shortAddress } from "@/lib/genlayer";
import { btnPrimary, btnSecondary } from "./ui";

export function WalletButton() {
  const {
    address,
    mode,
    balance,
    connecting,
    error,
    hasMetaMask,
    connectMetaMask,
    connectTestWallet,
    disconnect,
  } = useWallet();
  const [open, setOpen] = useState(false);

  if (address) {
    return (
      <div className="flex items-center gap-2">
        <span className="hidden rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/20 sm:inline">
          {mode === "metamask" ? "MetaMask" : "Test wallet"} · {balance ?? "…"} GEN
        </span>
        <span className="rounded-full bg-zinc-100 px-2.5 py-1 font-mono text-xs text-zinc-700">
          {shortAddress(address)}
        </span>
        <button className={btnSecondary} onClick={disconnect}>
          Disconnect
        </button>
      </div>
    );
  }

  return (
    <div className="relative">
      <button className={btnPrimary} onClick={() => setOpen((v) => !v)} disabled={connecting}>
        {connecting ? "Connecting…" : "Connect wallet"}
      </button>
      {open ? (
        <div className="absolute right-0 z-20 mt-2 w-80 rounded-xl border border-zinc-200 bg-white p-4 shadow-lg">
          <p className="text-sm font-medium text-zinc-900">Connect to GenLayer StudioNet</p>
          <p className="mt-1 text-xs text-zinc-500">
            Chain 61999 · test GEN only. Writes ask your wallet to sign once per transaction.
          </p>
          <button
            className={`${btnPrimary} mt-3 w-full`}
            onClick={() => {
              setOpen(false);
              connectMetaMask();
            }}
            disabled={connecting || !hasMetaMask}
          >
            MetaMask
          </button>
          {!hasMetaMask ? (
            <p className="mt-2 text-xs text-amber-700">No injected wallet detected in this browser.</p>
          ) : null}
          <div className="my-3 border-t border-zinc-200" />
          <button
            className={`${btnSecondary} w-full`}
            onClick={() => {
              setOpen(false);
              connectTestWallet();
            }}
            disabled={connecting}
          >
            Use a throwaway test wallet
          </button>
          <p className="mt-2 text-xs text-zinc-500">
            Generates a throwaway key in this browser and funds it with 10 test GEN from the
            public Studio faucet. The key never leaves this browser. Use it to try the full
            flow without installing a wallet.
          </p>
          {error ? <p className="mt-2 text-xs font-medium text-red-700">{error}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
