"use client";

import type { ReactNode } from "react";
import { explorerAddress, explorerTx, shortAddress } from "@/lib/genlayer";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-xl border border-zinc-200 bg-white shadow-sm ${className}`}>
      {children}
    </div>
  );
}

export function SectionTitle({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="mb-4">
      <h2 className="text-lg font-semibold text-zinc-900">{title}</h2>
      {sub ? <p className="mt-1 text-sm text-zinc-500">{sub}</p> : null}
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const color: Record<string, string> = {
    ACTIVE: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
    COMPLETED: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
    PAID: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
    RELEASED: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
    RESOLVED: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
    ATTESTED: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
    CURRENT: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
    PENDING: "bg-amber-50 text-amber-700 ring-amber-600/20",
    SUBMITTED: "bg-sky-50 text-sky-700 ring-sky-600/20",
    APPEALED: "bg-sky-50 text-sky-700 ring-sky-600/20",
    REQUESTED: "bg-sky-50 text-sky-700 ring-sky-600/20",
    FUNDED: "bg-sky-50 text-sky-700 ring-sky-600/20",
    DISPUTED: "bg-red-50 text-red-700 ring-red-600/20",
    REJECTED: "bg-red-50 text-red-700 ring-red-600/20",
    REJECTED_FINAL: "bg-red-50 text-red-700 ring-red-600/20",
    CANCELLED: "bg-zinc-100 text-zinc-600 ring-zinc-500/20",
    EXPIRED: "bg-zinc-100 text-zinc-600 ring-zinc-500/20",
  };
  const cls = color[status] ?? "bg-zinc-100 text-zinc-600 ring-zinc-500/20";
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${cls}`}>
      {status}
    </span>
  );
}

export function AddressLink({ address, label }: { address: string; label?: string }) {
  return (
    <a
      href={explorerAddress(address)}
      target="_blank"
      rel="noreferrer"
      className="font-mono text-xs text-sky-700 hover:underline"
    >
      {label ?? shortAddress(address)}
    </a>
  );
}

export function TxLink({ hash, label }: { hash: string; label?: string }) {
  return (
    <a
      href={explorerTx(hash)}
      target="_blank"
      rel="noreferrer"
      className="font-mono text-xs text-sky-700 hover:underline"
    >
      {label ?? shortAddress(hash)}
    </a>
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-zinc-700">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-xs text-zinc-500">{hint}</span> : null}
    </label>
  );
}

export const inputCls =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none";

export const btnPrimary =
  "inline-flex items-center justify-center rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-50";

export const btnSecondary =
  "inline-flex items-center justify-center rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50";
