"use client";

import { useCallback, useState } from "react";
import { TransactionStatus } from "genlayer-js/types";
import { executeWrite, type Address } from "./genlayer";
import { useWallet } from "./wallet";

export type WritePhase =
  | "idle"
  | "estimating"
  | "waiting-signature"
  | "sent"
  | "done"
  | "error";

export interface WriteState {
  phase: WritePhase;
  hash: string | null;
  status: TransactionStatus | null;
  error: string | null;
}

/** Runs a contract write through the connected wallet and tracks consensus. */
export function useWrite() {
  const { client, address, refreshBalance } = useWallet();
  const [state, setState] = useState<WriteState>({
    phase: "idle",
    hash: null,
    status: null,
    error: null,
  });

  const run = useCallback(
    async (opts: {
      contract: Address;
      functionName: string;
      args: unknown[];
      value?: bigint;
    }): Promise<string | null> => {
      if (!client || !address) {
        setState({ phase: "error", hash: null, status: null, error: "Connect a wallet first." });
        return null;
      }
      setState({ phase: "estimating", hash: null, status: null, error: null });
      try {
        // Fee estimation happens inside executeWrite; the wallet prompt
        // appears when the transaction is sent to the provider.
        setState((s) => ({ ...s, phase: "waiting-signature" }));
        const { hash } = await executeWrite(client, {
          address: opts.contract,
          functionName: opts.functionName,
          args: opts.args,
          value: opts.value ?? 0n,
          onStatus: (status, h) =>
            setState((s) => ({
              ...s,
              phase: status === TransactionStatus.ACCEPTED || status === TransactionStatus.FINALIZED ? "done" : "sent",
              hash: h ?? s.hash,
              status,
            })),
        });
        await refreshBalance();
        setState((s) => ({ ...s, phase: "done", hash }));
        return hash;
      } catch (e) {
        const msg = e instanceof Error ? e.message : "Transaction failed.";
        setState((s) => ({ ...s, phase: "error", error: msg }));
        return null;
      }
    },
    [client, address, refreshBalance],
  );

  const reset = useCallback(
    () => setState({ phase: "idle", hash: null, status: null, error: null }),
    [],
  );

  return { ...state, run, reset };
}
