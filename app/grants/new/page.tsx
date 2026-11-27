"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CONTRACTS, formatDateInput, genToAtto, read, readClient } from "@/lib/genlayer";
import { useWallet } from "@/lib/wallet";
import { useWrite } from "@/lib/useWrite";
import { TxTracker } from "@/components/TxTracker";
import { btnPrimary, btnSecondary, Card, Field, inputCls } from "@/components/ui";

interface MilestoneDraft {
  title: string;
  amount: string;
  criteria: string;
}

const EMPTY_MILESTONE: MilestoneDraft = { title: "", amount: "", criteria: "" };

export default function NewGrantPage() {
  const { address } = useWallet();
  const { phase, hash, status, error, run, reset } = useWrite();
  const [grantee, setGrantee] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [deadline, setDeadline] = useState("");
  useEffect(() => {
    setDeadline(formatDateInput(Math.floor(Date.now() / 1000) + 7 * 24 * 3600));
  }, []);
  const [milestones, setMilestones] = useState<MilestoneDraft[]>([
    { ...EMPTY_MILESTONE, title: "Outline", amount: "2", criteria: "Outline is public" },
    { ...EMPTY_MILESTONE, title: "Full guide", amount: "3", criteria: "Guide is public\nGuide covers install and usage" },
  ]);
  const [formError, setFormError] = useState<string | null>(null);
  const [newGrantId, setNewGrantId] = useState<number | null>(null);

  const total = useMemo(() => {
    try {
      return milestones.reduce((acc, m) => acc + genToAtto(m.amount || "0"), 0n);
    } catch {
      return 0n;
    }
  }, [milestones]);

  const setMilestone = (i: number, patch: Partial<MilestoneDraft>) =>
    setMilestones((ms) => ms.map((m, j) => (j === i ? { ...m, ...patch } : m)));

  async function submit() {
    setFormError(null);
    setNewGrantId(null);
    reset();
    if (!/^0x[0-9a-fA-F]{40}$/.test(grantee.trim())) {
      setFormError("Grantee must be a valid 0x address.");
      return;
    }
    if (!title.trim()) {
      setFormError("Title is required.");
      return;
    }
    const deadlineUnix = Math.floor(new Date(deadline).getTime() / 1000);
    if (!deadlineUnix || deadlineUnix <= Math.floor(Date.now() / 1000)) {
      setFormError("Deadline must be in the future.");
      return;
    }
    const titles: string[] = [];
    const amounts: bigint[] = [];
    const counts: number[] = [];
    const criteriaFlat: string[] = [];
    for (const m of milestones) {
      const criteria = m.criteria.split("\n").map((c) => c.trim()).filter(Boolean);
      if (!m.title.trim() || criteria.length === 0) {
        setFormError("Every milestone needs a title and at least one criterion.");
        return;
      }
      let amt: bigint;
      try {
        amt = genToAtto(m.amount);
      } catch {
        setFormError("Milestone amounts must be numbers (GEN).");
        return;
      }
      if (amt <= 0n) {
        setFormError("Milestone amounts must be greater than zero.");
        return;
      }
      titles.push(m.title.trim());
      amounts.push(amt);
      counts.push(criteria.length);
      criteriaFlat.push(...criteria);
    }
    const txHash = await run({
      contract: CONTRACTS.grant.address,
      functionName: "create_grant",
      args: [grantee.trim(), title.trim(), description.trim(), deadlineUnix, titles, amounts, counts, criteriaFlat],
      value: total,
    });
    if (txHash) {
      // The new grant id is the highest id on chain.
      try {
        const ids = (await read(readClient(), CONTRACTS.grant.address, "list_grants")) as number[];
        if (ids.length) setNewGrantId(Math.max(...ids));
      } catch {
        // Link can be found from the grants list instead.
      }
    }
  }

  const busy = phase === "estimating" || phase === "waiting-signature" || phase === "sent";

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Create a grant</h1>
        <p className="mt-2 text-sm leading-relaxed text-zinc-600">
          You are the funder. The GEN you lock is held by the contract and can only leave
          through a consensus-approved milestone, an appeal, or a refund after the deadline.
          Criteria are frozen at creation — nothing can edit them afterwards.
        </p>
      </div>

      {!address ? (
        <Card className="p-4 text-sm text-zinc-600">
          Connect a wallet (MetaMask on StudioNet, or the throwaway test wallet) to create a
          grant. Your test GEN balance is shown in the header once connected.
        </Card>
      ) : null}

      <Card className="space-y-5 p-5">
        <Field label="Grantee address" hint="The wallet that will deliver the work and receive milestone payouts.">
          <input className={inputCls} value={grantee} onChange={(e) => setGrantee(e.target.value)} placeholder="0x…" />
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Title">
            <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Docs grant" />
          </Field>
          <Field label="Deadline" hint="After this time you can cancel the grant and reclaim unreleased funds.">
            <input type="datetime-local" className={inputCls} value={deadline} onChange={(e) => setDeadline(e.target.value)} />
          </Field>
        </div>
        <Field label="Description">
          <textarea className={inputCls} rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What is this grant for?" />
        </Field>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm font-medium text-zinc-700">Milestones</span>
            <button
              className={btnSecondary}
              onClick={() => setMilestones((ms) => [...ms, { ...EMPTY_MILESTONE }])}
            >
              Add milestone
            </button>
          </div>
          <div className="space-y-4">
            {milestones.map((m, i) => (
              <div key={i} className="rounded-lg border border-zinc-200 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Milestone {i + 1}</span>
                  {milestones.length > 1 ? (
                    <button
                      className="text-xs text-red-700 hover:underline"
                      onClick={() => setMilestones((ms) => ms.filter((_, j) => j !== i))}
                    >
                      Remove
                    </button>
                  ) : null}
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <Field label="Title">
                    <input className={inputCls} value={m.title} onChange={(e) => setMilestone(i, { title: e.target.value })} />
                  </Field>
                  <Field label="Payout (GEN)">
                    <input className={inputCls} value={m.amount} onChange={(e) => setMilestone(i, { amount: e.target.value })} inputMode="decimal" placeholder="2" />
                  </Field>
                </div>
                <div className="mt-3">
                  <Field label="Acceptance criteria" hint="One criterion per line. Frozen at creation; validators judge each one.">
                    <textarea className={inputCls} rows={3} value={m.criteria} onChange={(e) => setMilestone(i, { criteria: e.target.value })} />
                  </Field>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-lg bg-zinc-50 p-4 text-sm">
          <p>
            Total locked:{" "}
            <strong>
              {total === 0n ? "0" : `${Number(total) / 1e18}`} GEN
            </strong>{" "}
            — this exact amount is attached to the create transaction.
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Funder: {address ? `${address.slice(0, 6)}…${address.slice(-4)}` : "not connected"}
          </p>
        </div>

        {formError ? <p className="text-sm font-medium text-red-700">{formError}</p> : null}
        <TxTracker hash={hash} status={status} error={error} />
        {newGrantId !== null ? (
          <p className="text-sm">
            Grant created.{" "}
            <Link href={`/grants/${newGrantId}`} className="font-medium text-sky-700 hover:underline">
              Open grant #{newGrantId} →
            </Link>
          </p>
        ) : null}

        <button className={btnPrimary} onClick={submit} disabled={!address || busy}>
          {busy ? "Submitting — confirm in your wallet, then wait for consensus…" : `Create grant and lock ${total === 0n ? "0" : `${Number(total) / 1e18}`} GEN`}
        </button>
      </Card>
    </div>
  );
}
