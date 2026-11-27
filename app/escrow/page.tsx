"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CONTRACTS,
  formatDateInput,
  formatGen,
  formatTime,
  genToAtto,
  read,
  readClient,
  toNumber,
} from "@/lib/genlayer";
import { useWallet } from "@/lib/wallet";
import { useWrite } from "@/lib/useWrite";
import { TxTracker } from "@/components/TxTracker";
import { AddressLink, btnPrimary, btnSecondary, Card, Field, inputCls, SectionTitle, StatusBadge } from "@/components/ui";

interface EscrowRow {
  escrow_id: number;
  payer: string;
  worker: string;
  agreement: string;
  amount: string;
  deadline: number;
  status: string;
  created_at: number;
}

interface DisputeRow {
  opener: string;
  payer_statement: string;
  payer_evidence: string;
  worker_statement: string;
  worker_evidence: string;
  awaiting: string;
  response_deadline: number;
  resolved_at: number;
  delivered: boolean | null;
  met_agreement: boolean | null;
  worker_share: number | null;
  rationale: string;
  resolved: boolean;
}

export default function EscrowPage() {
  const { address } = useWallet();
  const write = useWrite();
  const [escrows, setEscrows] = useState<EscrowRow[] | null>(null);
  const [disputes, setDisputes] = useState<Record<number, DisputeRow>>({});
  const [stats, setStats] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const [worker, setWorker] = useState("");
  const [agreement, setAgreement] = useState("");
  const [amount, setAmount] = useState("1");
  const [deadline, setDeadline] = useState("");
  useEffect(() => {
    setDeadline(formatDateInput(Math.floor(Date.now() / 1000) + 7 * 24 * 3600));
  }, []);
  const [formError, setFormError] = useState<string | null>(null);
  const [disputeForm, setDisputeForm] = useState<Record<number, { statement: string; evidence: string }>>({});
  const [responseForm, setResponseForm] = useState<Record<number, { statement: string; evidence: string }>>({});

  const load = useCallback(async () => {
    try {
      const client = readClient();
      const s = (await read(client, CONTRACTS.escrow.address, "stats")) as Record<string, unknown>;
      const list = (await read(client, CONTRACTS.escrow.address, "list_escrows")) as {
        escrows: Record<string, unknown>[];
      };
      const rows: EscrowRow[] = (list.escrows ?? []).map((e) => ({
        escrow_id: toNumber(e.escrow_id),
        payer: String(e.payer ?? ""),
        worker: String(e.worker ?? ""),
        agreement: String(e.agreement ?? ""),
        amount: String(e.amount ?? "0"),
        deadline: toNumber(e.deadline),
        status: String(e.status ?? ""),
        created_at: toNumber(e.created_at),
      }));
      const d: Record<number, DisputeRow> = {};
      for (const r of rows) {
        if (r.status === "DISPUTED" || r.status === "RESOLVED") {
          try {
            const disp = (await read(client, CONTRACTS.escrow.address, "get_dispute", [r.escrow_id])) as Record<string, unknown>;
            d[r.escrow_id] = {
              opener: String(disp.opener ?? ""),
              payer_statement: String(disp.payer_statement ?? ""),
              payer_evidence: String(disp.payer_evidence ?? ""),
              worker_statement: String(disp.worker_statement ?? ""),
              worker_evidence: String(disp.worker_evidence ?? ""),
              awaiting: String(disp.awaiting ?? ""),
              response_deadline: toNumber(disp.response_deadline),
              resolved_at: toNumber(disp.resolved_at),
              delivered: typeof disp.delivered === "boolean" ? (disp.delivered as boolean) : null,
              met_agreement: typeof disp.met_agreement === "boolean" ? (disp.met_agreement as boolean) : null,
              worker_share: disp.worker_share === null || disp.worker_share === undefined ? null : toNumber(disp.worker_share),
              rationale: String(disp.rationale ?? ""),
              resolved: Boolean(disp.resolved),
            };
          } catch {
            // No dispute record readable; show the escrow without it.
          }
        }
      }
      setStats(s);
      setEscrows([...rows].reverse());
      setDisputes(d);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to read escrows.");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  useEffect(() => {
    if (write.phase === "done") setRefreshKey((k) => k + 1);
  }, [write.phase]);

  const busy = write.phase === "estimating" || write.phase === "waiting-signature" || write.phase === "sent";

  async function createEscrow() {
    setFormError(null);
    if (!/^0x[0-9a-fA-F]{40}$/.test(worker.trim())) {
      setFormError("Worker must be a valid 0x address.");
      return;
    }
    if (!agreement.trim()) {
      setFormError("Agreement text is required — it is frozen at creation and judged in any dispute.");
      return;
    }
    const deadlineUnix = Math.floor(new Date(deadline).getTime() / 1000);
    if (!deadlineUnix || deadlineUnix <= Math.floor(Date.now() / 1000)) {
      setFormError("Deadline must be in the future.");
      return;
    }
    let value: bigint;
    try {
      value = genToAtto(amount);
    } catch {
      setFormError("Amount must be a number (GEN).");
      return;
    }
    if (value <= 0n) {
      setFormError("Amount must be greater than zero.");
      return;
    }
    await write.run({
      contract: CONTRACTS.escrow.address,
      functionName: "create_escrow",
      args: [worker.trim(), agreement.trim(), deadlineUnix],
      value,
    });
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Escrow &amp; dispute mediation</h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-zinc-600">
          When a delivery is contested, the money does not sit with either side — it sits in
          escrow. The payer or the worker opens a dispute against the frozen agreement, both
          sides put their case and evidence on record, and GenLayer validators judge the same
          two facts: was the work delivered, and did it meet the agreement? The verdict
          splits the escrow accordingly and the record stays auditable.
          {stats ? (
            <span className="mt-1 block text-zinc-500">
              {toNumber(stats.escrows)} escrows · {toNumber(stats.open_escrows)} open ·{" "}
              {toNumber(stats.resolved_disputes)} disputes resolved.
            </span>
          ) : null}
        </p>
      </div>

      <TxTracker hash={write.hash} status={write.status} error={write.error} />
      {error ? <Card className="p-4 text-sm text-red-700">{error}</Card> : null}

      <section>
        <SectionTitle title="Create an escrow" sub="You are the payer. The attached GEN is the full amount at stake." />
        <Card className="space-y-4 p-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Worker address">
              <input className={inputCls} value={worker} onChange={(e) => setWorker(e.target.value)} placeholder="0x…" />
            </Field>
            <Field label="Amount (GEN)">
              <input className={inputCls} value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" />
            </Field>
            <Field label="Deadline">
              <input type="datetime-local" className={inputCls} value={deadline} onChange={(e) => setDeadline(e.target.value)} />
            </Field>
          </div>
          <Field label="Agreement" hint="Frozen at creation. A dispute is judged against this exact text, so write it like a contract, not a chat message.">
            <textarea
              className={inputCls}
              rows={2}
              value={agreement}
              onChange={(e) => setAgreement(e.target.value)}
              placeholder="Build a one-page landing page with a signup form and email confirmation."
            />
          </Field>
          {formError ? <p className="text-sm font-medium text-red-700">{formError}</p> : null}
          <button className={btnPrimary} onClick={createEscrow} disabled={!address || busy}>
            Create escrow and lock {amount || "0"} GEN
          </button>
          {!address ? <p className="text-xs text-zinc-500">Connect a wallet to create an escrow.</p> : null}
        </Card>
      </section>

      <section>
        <SectionTitle title="Escrows" sub="Every escrow on the Escrow Dispute Mediation contract." />
        {escrows === null ? (
          <Card className="p-4 text-sm text-zinc-500">Reading escrows…</Card>
        ) : escrows.length === 0 ? (
          <Card className="p-4 text-sm text-zinc-500">No escrows yet.</Card>
        ) : (
          <div className="space-y-4">
            {escrows.map((e) => {
              const isPayer = address?.toLowerCase() === e.payer.toLowerCase();
              const isWorker = address?.toLowerCase() === e.worker.toLowerCase();
              const d = disputes[e.escrow_id];
              const df = disputeForm[e.escrow_id] ?? { statement: "", evidence: "" };
              const rf = responseForm[e.escrow_id] ?? { statement: "", evidence: "" };
              const deadlinePassed = Date.now() / 1000 > e.deadline;
              return (
                <Card key={e.escrow_id} className="p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold">Escrow #{e.escrow_id}</h3>
                    <StatusBadge status={e.status} />
                    <span className="ml-auto text-sm font-medium">{formatGen(e.amount)}</span>
                  </div>
                  <p className="mt-2 text-sm text-zinc-700">{e.agreement}</p>
                  <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-xs text-zinc-500">
                    <span>
                      Payer <AddressLink address={e.payer} /> · Worker <AddressLink address={e.worker} />
                    </span>
                    <span>Deadline {formatTime(e.deadline)}{deadlinePassed ? " (passed)" : ""}</span>
                    <span>Created {formatTime(e.created_at)}</span>
                  </div>

                  {d ? (
                    <div className="mt-4 rounded-lg bg-zinc-50 p-4 text-sm">
                      <p className="font-medium">
                        Dispute {d.resolved ? "resolved" : "open"}
                        {d.resolved && d.worker_share !== null ? ` · worker share ${d.worker_share}%` : ""}
                        {d.resolved_at ? ` · ${formatTime(d.resolved_at)}` : ""}
                      </p>
                      {d.payer_statement ? <p className="mt-2"><strong>Payer:</strong> {d.payer_statement} {d.payer_evidence ? <a href={d.payer_evidence} target="_blank" rel="noreferrer" className="break-all text-sky-700 hover:underline">{d.payer_evidence}</a> : null}</p> : null}
                      {d.worker_statement ? <p className="mt-2"><strong>Worker:</strong> {d.worker_statement} {d.worker_evidence ? <a href={d.worker_evidence} target="_blank" rel="noreferrer" className="break-all text-sky-700 hover:underline">{d.worker_evidence}</a> : null}</p> : null}
                      {!d.resolved && d.awaiting ? (
                        <p className="mt-2 text-xs text-zinc-500">
                          Awaiting response from {d.awaiting.slice(0, 6)}…{d.awaiting.slice(-4)} until {formatTime(d.response_deadline)}.
                        </p>
                      ) : null}
                      {d.rationale ? (
                        <p className="mt-2">
                          <strong>Verdict:</strong> delivered {d.delivered === null ? "—" : d.delivered ? "yes" : "no"} · met agreement{" "}
                          {d.met_agreement === null ? "—" : d.met_agreement ? "yes" : "no"} — {d.rationale}
                        </p>
                      ) : null}
                    </div>
                  ) : null}

                  <div className="mt-4 flex flex-wrap gap-2">
                    {e.status === "FUNDED" && isPayer ? (
                      <button
                        className={btnPrimary}
                        disabled={busy}
                        onClick={() => write.run({ contract: CONTRACTS.escrow.address, functionName: "release_escrow", args: [e.escrow_id] })}
                      >
                        Release to worker
                      </button>
                    ) : null}
                    {e.status === "FUNDED" && isPayer && deadlinePassed ? (
                      <button
                        className={btnSecondary}
                        disabled={busy}
                        onClick={() => write.run({ contract: CONTRACTS.escrow.address, functionName: "cancel_escrow", args: [e.escrow_id] })}
                      >
                        Cancel and refund
                      </button>
                    ) : null}
                    {e.status === "DISPUTED" ? (
                      <button
                        className={btnPrimary}
                        disabled={busy}
                        onClick={() => write.run({ contract: CONTRACTS.escrow.address, functionName: "resolve_dispute", args: [e.escrow_id] })}
                      >
                        Resolve dispute (consensus)
                      </button>
                    ) : null}
                  </div>
                  {e.status === "DISPUTED" && d && !d.resolved && address?.toLowerCase() === d.awaiting.toLowerCase() ? (
                    <div className="mt-3 space-y-2">
                      <p className="text-sm font-medium">Your response is awaited.</p>
                      <input
                        className={inputCls}
                        placeholder="Your statement"
                        value={rf.statement}
                        onChange={(ev) => setResponseForm((s) => ({ ...s, [e.escrow_id]: { ...rf, statement: ev.target.value } }))}
                      />
                      <input
                        className={inputCls}
                        placeholder="https://… your evidence URL"
                        value={rf.evidence}
                        onChange={(ev) => setResponseForm((s) => ({ ...s, [e.escrow_id]: { ...rf, evidence: ev.target.value } }))}
                      />
                      <button
                        className={btnPrimary}
                        disabled={busy || !rf.statement.trim() || !rf.evidence.trim()}
                        onClick={() => write.run({ contract: CONTRACTS.escrow.address, functionName: "submit_response", args: [e.escrow_id, rf.statement.trim(), rf.evidence.trim()] })}
                      >
                        Submit response
                      </button>
                    </div>
                  ) : null}
                  {e.status === "FUNDED" && (isPayer || isWorker) ? (
                    <div className="mt-3 space-y-2">
                      <p className="text-sm font-medium">Open a dispute</p>
                      <input
                        className={inputCls}
                        placeholder="Your statement"
                        value={df.statement}
                        onChange={(ev) => setDisputeForm((s) => ({ ...s, [e.escrow_id]: { ...df, statement: ev.target.value } }))}
                      />
                      <input
                        className={inputCls}
                        placeholder="https://… your evidence URL"
                        value={df.evidence}
                        onChange={(ev) => setDisputeForm((s) => ({ ...s, [e.escrow_id]: { ...df, evidence: ev.target.value } }))}
                      />
                      <button
                        className={btnPrimary}
                        disabled={busy || !df.statement.trim() || !df.evidence.trim()}
                        onClick={() => write.run({ contract: CONTRACTS.escrow.address, functionName: "open_dispute", args: [e.escrow_id, df.statement.trim(), df.evidence.trim()] })}
                      >
                        Open dispute
                      </button>
                      <p className="text-xs text-zinc-500">
                        The counterparty then has 24 hours to respond. Resolution stays gated until the response arrives or the window passes.
                      </p>
                    </div>
                  ) : null}
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
