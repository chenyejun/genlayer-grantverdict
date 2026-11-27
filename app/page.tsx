"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  CONTRACTS,
  explorerAddress,
  formatGen,
  formatTime,
  read,
  readClient,
  toNumber,
  type ContractKey,
} from "@/lib/genlayer";
import { AddressLink, Card, SectionTitle, StatusBadge } from "@/components/ui";

interface GrantRow {
  id: number;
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

interface StatRow {
  key: ContractKey;
  label: string;
  value: string;
  href: string;
}

const HOW_IT_WORKS = [
  {
    n: "1",
    title: "Lock",
    body: "The funder publishes a grant with frozen acceptance criteria and locks the full GEN amount in the contract. Criteria can never be edited afterwards.",
  },
  {
    n: "2",
    title: "Deliver",
    body: "The grantee submits a public evidence URL for each milestone — a report, a repository, a demo page.",
  },
  {
    n: "3",
    title: "Review",
    body: "Anyone triggers a review. GenLayer validators fetch the evidence and judge every criterion; the round finalizes only when leader and validator agree.",
  },
  {
    n: "4",
    title: "Settle",
    body: "Approval pays the milestone immediately. Rejection can be appealed once with new evidence. Unpaid funds return to the funder after the deadline — and a disputed delivery goes to escrow mediation.",
  },
];

export default function Home() {
  const [grants, setGrants] = useState<GrantRow[] | null>(null);
  const [stats, setStats] = useState<StatRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const client = readClient();
        const ids = (await read(client, CONTRACTS.grant.address, "list_grants")) as number[];
        const rows: GrantRow[] = [];
        for (const id of [...ids].reverse()) {
          const g = (await read(client, CONTRACTS.grant.address, "get_grant", [id])) as Record<string, unknown>;
          rows.push({
            id,
            title: String(g.title ?? ""),
            description: String(g.description ?? ""),
            funder: String(g.funder ?? ""),
            grantee: String(g.grantee ?? ""),
            total_locked: String(g.total_locked ?? "0"),
            released: String(g.released ?? "0"),
            deadline: toNumber(g.deadline),
            status: String(g.status ?? ""),
            milestone_ids: (g.milestone_ids as number[]) ?? [],
          });
        }
        const s = async (key: ContractKey, fn: string) => {
          const r = (await read(client, CONTRACTS[key].address, fn)) as Record<string, unknown>;
          return r;
        };
        const fc = await s("factcheck", "stats");
        const es = await s("escrow", "stats");
        const pr = await s("price", "stats");
        const sp = await s("sports", "stats");
        const up = await s("uptime", "stats");
        if (cancelled) return;
        setGrants(rows);
        setStats([
          { key: "grant", label: "Grants on chain", value: String(rows.length), href: "/" },
          { key: "factcheck", label: "Fact-check attestations", value: `${toNumber(fc.attestations)} attestations · ${toNumber(fc.claims)} claims`, href: "/evidence" },
          { key: "escrow", label: "Escrows mediated", value: `${toNumber(es.escrows)} escrows · ${toNumber(es.resolved_disputes)} disputes resolved`, href: "/escrow" },
          { key: "price", label: "Price attestations", value: `${toNumber(pr.attestations)} attestations · ${toNumber(pr.requests)} requests`, href: "/evidence" },
          { key: "sports", label: "Sports attestations", value: `${toNumber(sp.attestations)} attestations · ${toNumber(sp.requests)} requests`, href: "/evidence" },
          { key: "uptime", label: "Uptime attestations", value: `${toNumber(up.attestations)} attestations · ${toNumber(up.requests)} requests`, href: "/evidence" },
        ]);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to read on-chain state.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="space-y-10">
      <section>
        <h1 className="max-w-3xl text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
          Milestone grants that pay themselves — when the work is actually done.
        </h1>
        <p className="mt-3 max-w-3xl text-base leading-relaxed text-zinc-600">
          GrantVerdict replaces the single decider with a rule both sides agree to up front.
          The funder locks funds against frozen acceptance criteria; the deliverer submits
          public evidence; GenLayer validators reach consensus on whether the criteria are
          met, and the contract pays out. No funder can stall a finished delivery, no
          deliverer can claim payment for unfinished work, and a disputed delivery is judged
          against the frozen agreement — not in a chat thread.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link
            href="/grants/new"
            className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700"
          >
            Create a grant
          </Link>
          <Link
            href="/evidence"
            className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium hover:bg-zinc-50"
          >
            Explore the evidence layer
          </Link>
        </div>
      </section>

      <section>
        <SectionTitle title="How it works" sub="Four steps, all enforced on chain." />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {HOW_IT_WORKS.map((s) => (
            <Card key={s.n} className="p-4">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-zinc-900 text-sm font-semibold text-white">
                {s.n}
              </span>
              <h3 className="mt-3 font-semibold">{s.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-zinc-600">{s.body}</p>
            </Card>
          ))}
        </div>
      </section>

      <section>
        <SectionTitle title="Live on chain" sub="Read directly from the six deployed contracts on StudioNet — no database, no cache." />
        {error ? (
          <Card className="p-4 text-sm text-red-700">
            Could not read on-chain state: {error} (The Studio RPC occasionally returns an
            error page; reloading usually fixes it.)
          </Card>
        ) : stats === null ? (
          <Card className="p-4 text-sm text-zinc-500">Reading contracts…</Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {stats.map((s) => (
              <Link key={s.key} href={s.href}>
                <Card className="p-4 transition hover:border-zinc-400">
                  <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
                    {CONTRACTS[s.key].name}
                  </p>
                  <p className="mt-2 text-lg font-semibold">{s.value}</p>
                  <p className="mt-1 text-xs text-zinc-500">{s.label}</p>
                  <p className="mt-2 font-mono text-xs text-sky-700 hover:underline">
                    {CONTRACTS[s.key].address.slice(0, 10)}… →
                  </p>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section>
        <SectionTitle title="Grants" sub="Every grant ever created on the Grant Milestone Release contract." />
        {grants === null ? (
          <Card className="p-4 text-sm text-zinc-500">Reading grants…</Card>
        ) : grants.length === 0 ? (
          <Card className="p-4 text-sm text-zinc-500">
            No grants yet. Be the first to{" "}
            <Link href="/grants/new" className="text-sky-700 hover:underline">
              create one
            </Link>
            .
          </Card>
        ) : (
          <div className="space-y-4">
            {grants.map((g) => (
              <Link key={g.id} href={`/grants/${g.id}`}>
                <Card className="p-5 transition hover:border-zinc-400">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold">#{g.id} · {g.title}</h3>
                    <StatusBadge status={g.status} />
                  </div>
                  <p className="mt-1 text-sm text-zinc-600">{g.description}</p>
                  <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-xs text-zinc-500">
                    <span>
                      Locked {formatGen(g.total_locked)} · released {formatGen(g.released)}
                    </span>
                    <span>{g.milestone_ids.length} milestone{g.milestone_ids.length === 1 ? "" : "s"}</span>
                    <span>Deadline {formatTime(g.deadline)}</span>
                    <span>
                      Funder <AddressLink address={g.funder} /> · Grantee{" "}
                      <AddressLink address={g.grantee} />
                    </span>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section>
        <SectionTitle title="Contracts" />
        <div className="space-y-2 text-sm">
          {Object.entries(CONTRACTS).map(([key, c]) => (
            <Card key={key} className="flex flex-wrap items-center gap-2 px-4 py-3">
              <span className="font-medium">{c.name}</span>
              <a
                href={explorerAddress(c.address)}
                target="_blank"
                rel="noreferrer"
                className="font-mono text-xs text-sky-700 hover:underline"
              >
                {c.address}
              </a>
              <a
                href={c.repo}
                target="_blank"
                rel="noreferrer"
                className="ml-auto text-xs text-zinc-500 hover:text-zinc-900 hover:underline"
              >
                source →
              </a>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
