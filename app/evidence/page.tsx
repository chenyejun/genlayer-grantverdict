"use client";

import { useEffect, useState } from "react";
import {
  CONTRACTS,
  explorerAddress,
  formatTime,
  read,
  readClient,
  toNumber,
  type ContractKey,
} from "@/lib/genlayer";
import { useWrite } from "@/lib/useWrite";
import { TxTracker } from "@/components/TxTracker";
import { btnPrimary, btnSecondary, Card, Field, inputCls, SectionTitle, StatusBadge } from "@/components/ui";

function asList(v: unknown, key: string): Record<string, unknown>[] {
  if (Array.isArray(v)) return v as Record<string, unknown>[];
  if (v && typeof v === "object" && Array.isArray((v as Record<string, unknown>)[key])) {
    return (v as Record<string, unknown>)[key] as Record<string, unknown>[];
  }
  return [];
}

export default function EvidencePage() {
  const write = useWrite();
  const [stats, setStats] = useState<Record<string, Record<string, unknown>>>({});
  const [claims, setClaims] = useState<Record<string, unknown>[]>([]);
  const [priceReqs, setPriceReqs] = useState<Record<string, unknown>[]>([]);
  const [priceAtts, setPriceAtts] = useState<Record<string, unknown>[]>([]);
  const [uptimeReqs, setUptimeReqs] = useState<Record<string, unknown>[]>([]);
  const [sportsReqs, setSportsReqs] = useState<Record<string, unknown>[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  // Forms
  const [claimText, setClaimText] = useState("");
  const [claimSources, setClaimSources] = useState("");
  const [claimId, setClaimId] = useState("");
  const [pair, setPair] = useState("BTC/USD");
  const [priceSources, setPriceSources] = useState(
    "https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd,https://api.binance.com/api/v3/ticker/price?symbol=BTCUSDT,https://api.kraken.com/0/public/Ticker?pair=XBTUSD",
  );
  const [priceReqId, setPriceReqId] = useState("");
  const [latestPair, setLatestPair] = useState("BTC/USD");
  const [latestPrice, setLatestPrice] = useState<Record<string, unknown> | null>(null);
  const [serviceName, setServiceName] = useState("");
  const [serviceUrl, setServiceUrl] = useState("");
  const [serviceMarker, setServiceMarker] = useState("");
  const [uptimeReqId, setUptimeReqId] = useState("");
  const [statusService, setStatusService] = useState("");
  const [serviceStatus, setServiceStatus] = useState<Record<string, unknown> | null>(null);
  const [homeTeam, setHomeTeam] = useState("");
  const [awayTeam, setAwayTeam] = useState("");
  const [matchDate, setMatchDate] = useState("");
  const [sportsSources, setSportsSources] = useState("");
  const [sportsReqId, setSportsReqId] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const client = readClient();
        const keys: ContractKey[] = ["factcheck", "price", "uptime", "sports"];
        const next: Record<string, Record<string, unknown>> = {};
        for (const k of keys) {
          next[k] = (await read(client, CONTRACTS[k].address, "stats")) as Record<string, unknown>;
        }
        const cl = await read(client, CONTRACTS.factcheck.address, "list_claims");
        const pr = await read(client, CONTRACTS.price.address, "list_requests");
        const pa = await read(client, CONTRACTS.price.address, "list_attestations");
        const ur = await read(client, CONTRACTS.uptime.address, "list_requests");
        const sr = await read(client, CONTRACTS.sports.address, "list_requests");
        if (cancelled) return;
        setStats(next);
        setClaims(asList(cl, "claims").slice(-5).reverse());
        setPriceReqs(asList(pr, "requests").slice(-5).reverse());
        setPriceAtts(asList(pa, "attestations").slice(-5).reverse());
        setUptimeReqs(asList(ur, "requests").slice(-5).reverse());
        setSportsReqs(asList(sr, "requests").slice(-5).reverse());
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to read registries.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  useEffect(() => {
    if (write.phase === "done") setRefreshKey((k) => k + 1);
  }, [write.phase]);

  const busy = write.phase === "estimating" || write.phase === "waiting-signature" || write.phase === "sent";

  async function lookupLatestPrice() {
    try {
      const r = (await read(readClient(), CONTRACTS.price.address, "get_latest_attestation", [latestPair])) as Record<string, unknown>;
      setLatestPrice(r);
    } catch (e) {
      setLatestPrice({ error: e instanceof Error ? e.message : "Lookup failed." });
    }
  }

  async function lookupServiceStatus() {
    try {
      const r = (await read(readClient(), CONTRACTS.uptime.address, "service_status", [statusService])) as Record<string, unknown>;
      setServiceStatus(r);
    } catch (e) {
      setServiceStatus({ error: e instanceof Error ? e.message : "Lookup failed." });
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Evidence layer</h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-zinc-600">
          Four attestation registries back every grant with verifiable facts. A claim, a price,
          a service&apos;s availability, or a match result is only trusted once GenLayer
          validators reach consensus on public sources — and every attestation stays readable
          on chain. Use these registries to check the evidence a grantee submits, or to
          challenge it.
        </p>
      </div>

      <TxTracker hash={write.hash} status={write.status} error={write.error} />
      {error ? <Card className="p-4 text-sm text-red-700">{error}</Card> : null}

      {/* Fact-check */}
      <section>
        <SectionTitle
          title="Fact-Check Attestation Registry"
          sub={`${toNumber(stats.factcheck?.claims)} claims · ${toNumber(stats.factcheck?.attestations)} attestations · contract ${CONTRACTS.factcheck.address.slice(0, 10)}…`}
        />
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="space-y-4 p-5">
            <Field label="Claim" hint="A checkable statement, e.g. “The Eiffel Tower is in Paris.”">
              <input className={inputCls} value={claimText} onChange={(e) => setClaimText(e.target.value)} />
            </Field>
            <Field label="Sources (2–3 public URLs, comma-separated)">
              <input className={inputCls} value={claimSources} onChange={(e) => setClaimSources(e.target.value)} placeholder="https://en.wikipedia.org/…, https://www.britannica.com/…" />
            </Field>
            <button
              className={btnPrimary}
              disabled={busy || !claimText.trim() || !claimSources.trim()}
              onClick={() => write.run({ contract: CONTRACTS.factcheck.address, functionName: "submit_claim", args: [claimText.trim(), claimSources.trim(), ""] })}
            >
              Submit claim
            </button>
            <div className="flex gap-2">
              <input className={`${inputCls} w-32`} value={claimId} onChange={(e) => setClaimId(e.target.value)} placeholder="claim id" inputMode="numeric" />
              <button
                className={btnSecondary}
                disabled={busy || !claimId.trim()}
                onClick={() => write.run({ contract: CONTRACTS.factcheck.address, functionName: "verify_claim", args: [Number(claimId)] })}
              >
                Verify claim (consensus)
              </button>
            </div>
          </Card>
          <Card className="p-5">
            <h3 className="mb-3 text-sm font-medium">Recent claims</h3>
            {claims.length === 0 ? <p className="text-sm text-zinc-500">No claims yet.</p> : null}
            <ul className="space-y-3">
              {claims.map((c) => (
                <li key={String(c.claim_id)} className="border-b border-zinc-100 pb-3 text-sm last:border-0">
                  <p className="font-medium">#{String(c.claim_id)} · {String(c.claim_text ?? "")}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                    <StatusBadge status={String(c.status ?? "")} />
                    <span>{String(c.submitted_at ?? "")}</span>
                  </p>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </section>

      {/* Price */}
      <section>
        <SectionTitle
          title="Public Price Attestation Registry"
          sub={`${toNumber(stats.price?.requests)} requests · ${toNumber(stats.price?.attestations)} attestations · median of 2–3 public sources`}
        />
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="space-y-4 p-5">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Pair">
                <input className={inputCls} value={pair} onChange={(e) => setPair(e.target.value)} placeholder="BTC/USD" />
              </Field>
              <Field label="Attest request id">
                <input className={inputCls} value={priceReqId} onChange={(e) => setPriceReqId(e.target.value)} placeholder="request id" inputMode="numeric" />
              </Field>
            </div>
            <Field label="Sources (2–3 public price endpoints, comma-separated)">
              <textarea className={inputCls} rows={2} value={priceSources} onChange={(e) => setPriceSources(e.target.value)} />
            </Field>
            <div className="flex flex-wrap gap-2">
              <button
                className={btnPrimary}
                disabled={busy || !pair.trim() || !priceSources.trim()}
                onClick={() => write.run({ contract: CONTRACTS.price.address, functionName: "request_attestation", args: [pair.trim(), priceSources.trim()] })}
              >
                Request attestation
              </button>
              <button
                className={btnSecondary}
                disabled={busy || !priceReqId.trim()}
                onClick={() => write.run({ contract: CONTRACTS.price.address, functionName: "attest_price", args: [Number(priceReqId)] })}
              >
                Attest price (consensus)
              </button>
            </div>
            <div className="flex gap-2">
              <input className={`${inputCls} w-40`} value={latestPair} onChange={(e) => setLatestPair(e.target.value)} />
              <button className={btnSecondary} onClick={lookupLatestPrice}>Latest attestation</button>
            </div>
            {latestPrice ? (
              <pre className="overflow-auto rounded-lg bg-zinc-50 p-3 text-xs">{JSON.stringify(latestPrice, null, 2)}</pre>
            ) : null}
          </Card>
          <Card className="p-5">
            <h3 className="mb-3 text-sm font-medium">Recent attestations</h3>
            {priceAtts.length === 0 ? <p className="text-sm text-zinc-500">No attestations yet.</p> : null}
            <ul className="space-y-3">
              {priceAtts.map((a) => (
                <li key={String(a.attestation_id)} className="border-b border-zinc-100 pb-3 text-sm last:border-0">
                  <p className="font-medium">
                    #{String(a.attestation_id)} · {String(a.pair ?? "")} —{" "}
                    {a.price !== undefined ? `$${(Number(a.price) / 1e6).toLocaleString()}` : "—"}
                  </p>
                  <p className="mt-1 text-xs text-zinc-500">
                    {toNumber(a.sources_loaded)} of {toNumber(a.sources_loaded) + toNumber(a.sources_failed)} sources loaded · verified{" "}
                    {formatTime(a.verified_at)} · valid until {formatTime(a.valid_until)}
                  </p>
                </li>
              ))}
            </ul>
            <h3 className="mb-3 mt-5 text-sm font-medium">Recent requests</h3>
            <ul className="space-y-2">
              {priceReqs.map((r) => (
                <li key={String(r.request_id)} className="flex items-center gap-2 text-sm">
                  <span>#{String(r.request_id)} · {String(r.pair ?? "")}</span>
                  <StatusBadge status={String(r.status ?? "")} />
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </section>

      {/* Uptime */}
      <section>
        <SectionTitle
          title="Service Uptime Attestation"
          sub={`${toNumber(stats.uptime?.requests)} requests · ${toNumber(stats.uptime?.attestations)} attestations · judged against the live page`}
        />
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="space-y-4 p-5">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Service name">
                <input className={inputCls} value={serviceName} onChange={(e) => setServiceName(e.target.value)} placeholder="GrantVerdict" />
              </Field>
              <Field label="Expected marker (optional)">
                <input className={inputCls} value={serviceMarker} onChange={(e) => setServiceMarker(e.target.value)} placeholder="e.g. GrantVerdict" />
              </Field>
            </div>
            <Field label="Service URL">
              <input className={inputCls} value={serviceUrl} onChange={(e) => setServiceUrl(e.target.value)} placeholder="https://…" />
            </Field>
            <div className="flex flex-wrap gap-2">
              <button
                className={btnPrimary}
                disabled={busy || !serviceName.trim() || !serviceUrl.trim()}
                onClick={() => write.run({ contract: CONTRACTS.uptime.address, functionName: "request_check", args: [serviceName.trim(), serviceUrl.trim(), serviceMarker.trim()] })}
              >
                Request check
              </button>
              <input className={`${inputCls} w-32`} value={uptimeReqId} onChange={(e) => setUptimeReqId(e.target.value)} placeholder="request id" inputMode="numeric" />
              <button
                className={btnSecondary}
                disabled={busy || !uptimeReqId.trim()}
                onClick={() => write.run({ contract: CONTRACTS.uptime.address, functionName: "attest_uptime", args: [Number(uptimeReqId)] })}
              >
                Attest uptime (consensus)
              </button>
            </div>
            <div className="flex gap-2">
              <input className={`${inputCls} w-40`} value={statusService} onChange={(e) => setStatusService(e.target.value)} placeholder="service name" />
              <button className={btnSecondary} onClick={lookupServiceStatus}>Service status</button>
            </div>
            {serviceStatus ? (
              <pre className="overflow-auto rounded-lg bg-zinc-50 p-3 text-xs">{JSON.stringify(serviceStatus, null, 2)}</pre>
            ) : null}
          </Card>
          <Card className="p-5">
            <h3 className="mb-3 text-sm font-medium">Recent checks</h3>
            {uptimeReqs.length === 0 ? <p className="text-sm text-zinc-500">No checks yet.</p> : null}
            <ul className="space-y-2">
              {uptimeReqs.map((r) => (
                <li key={String(r.request_id)} className="flex flex-wrap items-center gap-2 text-sm">
                  <span>#{String(r.request_id)} · {String(r.service_name ?? "")}</span>
                  <StatusBadge status={String(r.status ?? "")} />
                  <a href={String(r.url ?? "#")} target="_blank" rel="noreferrer" className="max-w-56 truncate text-xs text-sky-700 hover:underline">
                    {String(r.url ?? "")}
                  </a>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </section>

      {/* Sports */}
      <section>
        <SectionTitle
          title="Sports Result Attestation"
          sub={`${toNumber(stats.sports?.requests)} requests · ${toNumber(stats.sports?.attestations)} attestations · final scores from public result sources`}
        />
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="space-y-4 p-5">
            <div className="grid grid-cols-3 gap-3">
              <Field label="Home team">
                <input className={inputCls} value={homeTeam} onChange={(e) => setHomeTeam(e.target.value)} />
              </Field>
              <Field label="Away team">
                <input className={inputCls} value={awayTeam} onChange={(e) => setAwayTeam(e.target.value)} />
              </Field>
              <Field label="Match date">
                <input className={inputCls} value={matchDate} onChange={(e) => setMatchDate(e.target.value)} placeholder="2026-11-27" />
              </Field>
            </div>
            <Field label="Sources (2–3 public result pages, comma-separated)">
              <input className={inputCls} value={sportsSources} onChange={(e) => setSportsSources(e.target.value)} placeholder="https://…" />
            </Field>
            <div className="flex flex-wrap gap-2">
              <button
                className={btnPrimary}
                disabled={busy || !homeTeam.trim() || !awayTeam.trim() || !matchDate.trim() || !sportsSources.trim()}
                onClick={() => write.run({ contract: CONTRACTS.sports.address, functionName: "request_result", args: [homeTeam.trim(), awayTeam.trim(), matchDate.trim(), sportsSources.trim()] })}
              >
                Request result
              </button>
              <input className={`${inputCls} w-32`} value={sportsReqId} onChange={(e) => setSportsReqId(e.target.value)} placeholder="request id" inputMode="numeric" />
              <button
                className={btnSecondary}
                disabled={busy || !sportsReqId.trim()}
                onClick={() => write.run({ contract: CONTRACTS.sports.address, functionName: "attest_result", args: [Number(sportsReqId)] })}
              >
                Attest result (consensus)
              </button>
            </div>
          </Card>
          <Card className="p-5">
            <h3 className="mb-3 text-sm font-medium">Recent requests</h3>
            {sportsReqs.length === 0 ? <p className="text-sm text-zinc-500">No requests yet.</p> : null}
            <ul className="space-y-2">
              {sportsReqs.map((r) => (
                <li key={String(r.request_id)} className="flex flex-wrap items-center gap-2 text-sm">
                  <span>
                    #{String(r.request_id)} · {String(r.home_team ?? "")} vs {String(r.away_team ?? "")} · {String(r.match_date ?? "")}
                  </span>
                  <StatusBadge status={String(r.status ?? "")} />
                </li>
              ))}
            </ul>
            <p className="mt-4 text-xs text-zinc-500">
              Contract:{" "}
              <a href={explorerAddress(CONTRACTS.sports.address)} target="_blank" rel="noreferrer" className="font-mono text-sky-700 hover:underline">
                {CONTRACTS.sports.address}
              </a>
            </p>
          </Card>
        </div>
      </section>
    </div>
  );
}
