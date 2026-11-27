"use client";

import { TransactionStatus } from "genlayer-js/types";
import { TxLink } from "./ui";

const STEPS = [
  TransactionStatus.PENDING,
  TransactionStatus.PROPOSING,
  TransactionStatus.COMMITTING,
  TransactionStatus.ACCEPTED,
];

const FAILED = new Set([
  TransactionStatus.CANCELED,
  TransactionStatus.LEADER_TIMEOUT,
  TransactionStatus.VALIDATORS_TIMEOUT,
  TransactionStatus.UNDETERMINED,
]);

export function TxTracker({
  hash,
  status,
  error,
}: {
  hash: string | null;
  status: TransactionStatus | null;
  error: string | null;
}) {
  if (!hash && !error) return null;
  const idx = status ? STEPS.indexOf(status) : -1;
  const failed = status ? FAILED.has(status) : false;
  return (
    <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-4 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium text-zinc-900">Transaction</span>
        {hash ? <TxLink hash={hash} /> : null}
        {status ? (
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-medium ${
              failed
                ? "bg-red-100 text-red-700"
                : status === TransactionStatus.ACCEPTED || status === TransactionStatus.FINALIZED
                  ? "bg-emerald-100 text-emerald-700"
                  : "bg-amber-100 text-amber-700"
            }`}
          >
            {status}
          </span>
        ) : null}
      </div>
      {status && !failed ? (
        <ol className="mt-3 flex flex-wrap gap-2">
          {STEPS.map((s, i) => (
            <li
              key={s}
              className={`rounded-full px-2.5 py-1 text-xs ${
                i < idx || status === TransactionStatus.FINALIZED
                  ? "bg-emerald-100 text-emerald-800"
                  : i === idx
                    ? "bg-zinc-900 text-white"
                    : "bg-zinc-200 text-zinc-500"
              }`}
            >
              {s}
            </li>
          ))}
          {status === TransactionStatus.FINALIZED ? (
            <li className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs text-emerald-800">
              FINALIZED
            </li>
          ) : null}
        </ol>
      ) : null}
      <p className="mt-2 text-xs text-zinc-500">
        Consensus runs on GenLayer validators; a review round typically settles in under a minute.
        {failed ? " The round did not settle — nothing was written. You can retry." : ""}
      </p>
      {error ? <p className="mt-2 text-xs font-medium text-red-700">{error}</p> : null}
    </div>
  );
}
