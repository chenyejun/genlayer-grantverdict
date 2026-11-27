"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CONTRACTS,
  formatGen,
  formatTime,
  read,
  readClient,
  toNumber,
} from "@/lib/genlayer";
import { useWallet } from "@/lib/wallet";
import { useWrite } from "@/lib/useWrite";
import { TxTracker } from "@/components/TxTracker";
import { AddressLink, btnPrimary, btnSecondary, Card, Field, inputCls, SectionTitle, StatusBadge } from "@/components/ui";

interface GrantData {
  title: string;
  description: string;
  funder: string;
  grantee: string;
  total_locked: string;
  released: string;
  deadline: number;
  status: string;
  milestone_ids: number[];
}

interface MilestoneData {
  index: number;
  title: string;
  amount: string;
  criteria: string[];
  status: string;
  evidence_url: string;
  evidence_submitted_at: number;
  appeal_count: number;
  appeal_evidence_url: string;
  reviewed_at: number;
  verdict_approved: boolean | null;
  verdict_score: number | null;
  verdict_confidence: string;
  verdict_rationale: string;
  verdict_results: { criterion_index: number; met: boolean; note: string }[];
}

export default function GrantDetail({ grantId }: { grantId: number }) {
  const { address } = useWallet();
  const write = useWrite();
  const [grant, setGrant] = useState<GrantData | null>(null);
  const [milestones, setMilestones] = useState<MilestoneData[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [evidence, setEvidence] = useState<Record<number, string>>({});
  const [appealEvidence, setAppealEvidence] = useState<Record<number, string>>({});

  const load = useCallback(async () => {
    if (!grantId) return;
    try {
      const client = readClient();
      const g = (await read(client, CONTRACTS.grant.address, "get_grant", [grantId])) as Record<string, unknown>;
      const ids = (await read(client, CONTRACTS.grant.address, "get_grant_milestones", [grantId])) as number[];
      const ms: MilestoneData[] = [];
      for (let i = 0; i < ids.length; i++) {
        const m = (await read(client, CONTRACTS.grant.address, "get_milestone", [grantId, i])) as Record<string, unknown>;
        ms.push({
          index: i,
          title: String(m.title ?? ""),
          amount: String(m.amount ?? "0"),
          criteria: (m.criteria as string[]) ?? [],
          status: String(m.status ?? ""),
          evidence_url: String(m.evidence_url ?? ""),
          evidence_submitted_at: toNumber(m.evidence_submitted_at),
          appeal_count: toNumber(m.appeal_count),
          appeal_evidence_url: String(m.appeal_evidence_url ?? ""),
          reviewed_at: toNumber(m.reviewed_at),
          verdict_approved: typeof m.verdict_approved === "boolean" ? (m.verdict_approved as boolean) : null,
          verdict_score: m.verdict_score === null || m.verdict_score === undefined ? null : toNumber(m.verdict_score),
          verdict_confidence: String(m.verdict_confidence ?? ""),
          verdict_rationale: String(m.verdict_rationale ?? ""),
          verdict_results: (m.verdict_results as MilestoneData["verdict_results"]) ?? [],
        });
      }
      setGrant({
        title: String(g.title ?? ""),
        description: String(g.description ?? ""),
        funder: String(g.funder ?? ""),
        grantee: String(g.grantee ?? ""),
        total_locked: String(g.total_locked ?? "0"),
        released: String(g.released ?? "0"),
        deadline: toNumber(g.deadline),
        status: String(g.status ?? ""),
        milestone_ids: ids,
      });
      setMilestones(ms);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to read this grant.");
    }
  }, [grantId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (write.phase === "done") load();
  }, [write.phase, load]);

  if (!grantId) return <p className="text-sm text-zinc-500">Invalid grant id.</p>;
  if (error) return <Card className="p-4 text-sm text-red-700">{error}</Card>;
  if (!grant || !milestones) return <Card className="p-4 text-sm text-zinc-500">Reading grant #{grantId} from the contract…</Card>;

  const isFunder = address?.toLowerCase() === grant.funder.toLowerCase();
  const isGrantee = address?.toLowerCase() === grant.grantee.toLowerCase();
  const deadlinePassed = Date.now() / 1000 > grant.deadline;

  async function act(fn: string, args: unknown[], value = 0n) {
    await write.run({ contract: CONTRACTS.grant.address, functionName: fn, args, value });
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link href="/" className="text-sm text-sky-700 hover:underline">
          ← All grants
        </Link>
        <h1 className="mt-2 text-2xl font-bold tracking-tight">
          #{grantId} · {grant.title}
        </h1>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <StatusBadge status={grant.status} />
          {isFunder ? <span className="rounded-full bg-zinc-900 px-2 py-0.5 text-xs font-medium text-white">You are the funder</span> : null}
          {isGrantee ? <span className="rounded-full bg-zinc-900 px-2 py-0.5 text-xs font-medium text-white">You are the grantee</span> : null}
        </div>
        <p className="mt-3 text-sm leading-relaxed text-zinc-600">{grant.description}</p>
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-xs text-zinc-500">
          <span>Locked {formatGen(grant.total_locked)} · released {formatGen(grant.released)}</span>
          <span>Deadline {formatTime(grant.deadline)}{deadlinePassed ? " (passed)" : ""}</span>
          <span>
            Funder <AddressLink address={grant.funder} /> · Grantee <AddressLink address={grant.grantee} />
          </span>
        </div>
      </div>

      <TxTracker hash={write.hash} status={write.status} error={write.error} />

      {isFunder && grant.status === "ACTIVE" && deadlinePassed ? (
        <Card className="p-4">
          <p className="text-sm">
            The deadline has passed. You can cancel the grant and reclaim the unreleased{" "}
            {formatGen(BigInt(grant.total_locked) - BigInt(grant.released))}.
          </p>
          <button className={`${btnSecondary} mt-3`} onClick={() => act("cancel_grant", [grantId])} disabled={write.phase === "sent"}>
            Cancel grant and reclaim funds
          </button>
        </Card>
      ) : null}

      <section>
        <SectionTitle title="Milestones" sub="Each milestone is judged against the criteria frozen at creation." />
        <div className="space-y-4">
          {milestones.map((m) => (
            <Card key={m.index} className="p-5">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-semibold">
                  {m.index + 1}. {m.title}
                </h3>
                <StatusBadge status={m.status} />
                <span className="ml-auto text-sm font-medium">{formatGen(m.amount)}</span>
              </div>
              <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-zinc-700">
                {m.criteria.map((c, i) => (
                  <li key={i}>
                    {c}
                    {m.verdict_results[i] !== undefined ? (
                      <span className={m.verdict_results[i].met ? "ml-2 font-medium text-emerald-700" : "ml-2 font-medium text-red-700"}>
                        {m.verdict_results[i].met ? "✓ met" : "✗ not met"}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ol>

              {m.evidence_url ? (
                <p className="mt-3 text-sm">
                  Evidence:{" "}
                  <a href={m.evidence_url} target="_blank" rel="noreferrer" className="break-all text-sky-700 hover:underline">
                    {m.evidence_url}
                  </a>{" "}
                  <span className="text-xs text-zinc-500">
                    (submitted {formatTime(m.evidence_submitted_at)}
                    {m.appeal_count > 0 ? ` · appeal #${m.appeal_count}` : ""})
                  </span>
                </p>
              ) : null}

              {m.verdict_rationale ? (
                <div className="mt-3 rounded-lg bg-zinc-50 p-3 text-sm">
                  <p>
                    <strong>Verdict:</strong> {m.verdict_approved ? "approved" : "rejected"}
                    {m.verdict_score !== null ? ` · score ${m.verdict_score}` : ""}
                    {m.verdict_confidence ? ` · confidence ${m.verdict_confidence}` : ""}
                    {m.reviewed_at ? ` · ${formatTime(m.reviewed_at)}` : ""}
                  </p>
                  <p className="mt-1 text-zinc-600">{m.verdict_rationale}</p>
                  {m.verdict_results.map((r) => (
                    <p key={r.criterion_index} className="mt-1 text-xs text-zinc-500">
                      Criterion {r.criterion_index + 1}: {r.note}
                    </p>
                  ))}
                </div>
              ) : null}

              <div className="mt-4 space-y-3">
                {m.status === "PENDING" && isGrantee ? (
                  <div className="flex flex-wrap gap-2">
                    <input
                      className={`${inputCls} min-w-0 flex-1`}
                      placeholder="https://… public evidence URL"
                      value={evidence[m.index] ?? ""}
                      onChange={(e) => setEvidence((s) => ({ ...s, [m.index]: e.target.value }))}
                    />
                    <button
                      className={btnPrimary}
                      disabled={!evidence[m.index]?.trim() || write.phase === "sent"}
                      onClick={() => act("submit_evidence", [grantId, m.index, evidence[m.index].trim()])}
                    >
                      Submit evidence
                    </button>
                  </div>
                ) : null}
                {(m.status === "SUBMITTED" || m.status === "APPEALED") && address ? (
                  <div>
                    <button className={btnPrimary} onClick={() => act("review_milestone", [grantId, m.index])} disabled={write.phase === "sent"}>
                      Request consensus review
                    </button>
                    <p className="mt-1 text-xs text-zinc-500">
                      Anyone can trigger this. Validators fetch the evidence and judge every
                      criterion; the round only finalizes when leader and validator agree.
                    </p>
                  </div>
                ) : null}
                {m.status === "REJECTED" && isGrantee ? (
                  <div className="flex flex-wrap gap-2">
                    <input
                      className={`${inputCls} min-w-0 flex-1`}
                      placeholder="https://… new evidence URL for the appeal"
                      value={appealEvidence[m.index] ?? ""}
                      onChange={(e) => setAppealEvidence((s) => ({ ...s, [m.index]: e.target.value }))}
                    />
                    <button
                      className={btnPrimary}
                      disabled={!appealEvidence[m.index]?.trim() || write.phase === "sent"}
                      onClick={() => act("appeal_milestone", [grantId, m.index, appealEvidence[m.index].trim()])}
                    >
                      Appeal once with new evidence
                    </button>
                  </div>
                ) : null}
                {m.status === "PENDING" && !isGrantee && address ? (
                  <p className="text-xs text-zinc-500">Waiting for the grantee to submit evidence for this milestone.</p>
                ) : null}
                {!address ? (
                  <p className="text-xs text-zinc-500">Connect a wallet to act on this milestone.</p>
                ) : null}
              </div>
            </Card>
          ))}
        </div>
      </section>

      <Card className="p-4 text-xs leading-relaxed text-zinc-500">
        <p>
          How the verdict works: the leader fetches the evidence URL and judges each frozen
          criterion; the validator re-runs the same judgement. The round finalizes only if
          every criterion&apos;s met/not_met matches and the two quality scores land within
          ±10. On agreement, the contract computes approval from the per-criterion booleans
          and, if approved, pays the milestone amount to the grantee immediately. A rejected
          milestone can be appealed once; a second rejection is final.
        </p>
      </Card>
    </div>
  );
}
