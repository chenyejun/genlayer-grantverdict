# GrantVerdict

Milestone grants settled by validator consensus, not by trust.

A funder publishes a grant with frozen acceptance criteria and locks the full amount
in GEN. The deliverer submits a public evidence URL for each milestone. GenLayer
validators fetch the evidence and judge every criterion; the round finalizes only
when leader and validator agree, and the contract pays the milestone immediately.
A rejected milestone can be appealed once with new evidence. Unpaid funds return
to the funder after the deadline. A contested delivery goes to escrow mediation,
where the same consensus judges the frozen agreement and both sides' evidence.

## The problem

Grants are usually enforced by trust: the funder decides whether the work is done,
or a single reviewer does. Both fail in the obvious ways. A funder can stall
payment for finished work; a grantee can claim payment for unfinished work; a
single reviewer can be wrong, slow, or captured. Disputes end up in chat threads,
not in verifiable records.

GrantVerdict replaces the single decider with a rule both sides agree to up front:
the criteria are frozen when the money is locked, the evidence is fetched on chain
by both sides of a consensus round, and the payout is a deterministic state
transition derived from the agreed verdict. Neither party can move funds by
asserting something.

## How it works

1. **Lock.** The funder calls `create_grant` with the grantee's address, a deadline,
   and one entry per milestone: a title, a payout amount, and a checklist of
   acceptance criteria. The call is payable and the attached GEN must equal the sum
   of the milestone amounts exactly. Criteria are frozen at this point.
2. **Deliver.** The grantee calls `submit_evidence` with a URL pointing at the
   delivery (a report, a repository, a demo page). Only the grantee can submit, and
   only while the milestone is pending.
3. **Review.** Anyone calls `review_milestone`. The leader fetches the evidence URL
   and judges each frozen criterion; the validator re-runs the same judgement. The
   round finalizes only if every criterion's met/not_met matches and the two quality
   scores land within ±10. On agreement, the contract computes approval from the
   per-criterion booleans and, if approved, pays the milestone amount immediately.
   The full verdict — per-criterion results, score, confidence, rationale — is
   stored on chain with the milestone.
4. **Appeal.** A rejected milestone can be appealed once, with a new evidence URL,
   and is reviewed again. A second rejection is final.
5. **Cancel.** After the deadline, the funder can cancel the grant and reclaim
   whatever was never released. Milestones already paid stay paid.
6. **Dispute.** A contested delivery is handled by the escrow contract: the payer
   or the worker opens a dispute against the frozen agreement, both sides put
   statements and evidence on record, and consensus decides the split.

## Evidence layer

Four attestation registries back every grant with verifiable facts, all verified
by validator consensus over public sources:

- **Fact-Check Attestation Registry** — claims checked against 2–3 public sources;
  attestations can be challenged with new evidence.
- **Public Price Attestation Registry** — price attestations as the median of 2–3
  public price endpoints, fresh for one hour.
- **Service Uptime Attestation** — availability probes judged against the live page.
- **Sports Result Attestation** — final-score attestations from public result sources.

## Contracts (GenLayer StudioNet, chain 61999)

| Contract | Address |
| --- | --- |
| Grant Milestone Release | [0xbbbc3D77Fa10c5d1D2bA8d553C77aA323eed51ff](https://explorer-studio.genlayer.com/address/0xbbbc3D77Fa10c5d1D2bA8d553C77aA323eed51ff) |
| Fact-Check Attestation Registry | [0xF7b0eE961786bAEE73bcCe07590A51335Aceaf90](https://explorer-studio.genlayer.com/address/0xF7b0eE961786bAEE73bcCe07590A51335Aceaf90) |
| Escrow Dispute Mediation | [0x855b4C3fD7A7Af27Ee0E0b9b6e057f3D6377e289](https://explorer-studio.genlayer.com/address/0x855b4C3fD7A7Af27Ee0E0b9b6e057f3D6377e289) |
| Public Price Attestation Registry | [0xad7bBC857392D202a094F04AeeedE564585BFC36](https://explorer-studio.genlayer.com/address/0xad7bBC857392D202a094F04AeeedE564585BFC36) |
| Sports Result Attestation | [0x52f4C48c372053131c84d08942ABFF01E3274168](https://explorer-studio.genlayer.com/address/0x52f4C48c372053131c84d08942ABFF01E3274168) |
| Service Uptime Attestation | [0x31C2b3F3c5c1c75488762589b8e54Da150f1C1cc](https://explorer-studio.genlayer.com/address/0x31C2b3F3c5c1c75488762589b8e54Da150f1C1cc) |

Contract sources — the complete source of all six contracts is in this
repository under [`contracts/`](contracts/README.md), with the method
mappings from the frontend to each contract method. The original
repositories are:

- https://github.com/chenyejun/genlayer-grant-milestone-release
- https://github.com/chenyejun/genlayer-fact-check-attestation
- https://github.com/chenyejun/genlayer-escrow-dispute-mediation
- https://github.com/chenyejun/genlayer-public-price-attestation
- https://github.com/chenyejun/genlayer-sports-result-attestation
- https://github.com/chenyejun/genlayer-service-uptime-attestation

Network: GenLayer StudioNet — chain ID 61999, RPC
`https://studio.genlayer.com/api`, explorer
`https://explorer-studio.genlayer.com`. Test GEN only.

## Running it

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Using it

1. **Connect a wallet.** MetaMask on StudioNet (chain 61999) — the app offers to add
   and switch to the network. Or use the throwaway test wallet: it generates a key
   in your browser, funds it with 10 test GEN from the public Studio faucet
   (`sim_fundAccount`), and signs locally. The key never leaves your browser.
2. **Create a grant** with milestones, criteria, and a deadline. The total is locked
   in the contract at creation.
3. **As grantee, submit evidence** for a milestone, then **request consensus review**.
   Watch the transaction move PENDING → PROPOSING → COMMITTING → ACCEPTED.
4. **Appeal** a rejection once, or **cancel** after the deadline to reclaim
   unreleased funds.
5. **Evidence page**: submit and verify claims, request and attest prices, probe
   service uptime, attest match results.
6. **Escrow page**: create a funded escrow, release it, open a dispute, answer as
   counterparty, and resolve it by consensus.

Every read hits the contracts directly — there is no database and no cached copy
of chain state. Every write is a real StudioNet transaction: the app estimates
Studio fees, your wallet signs once, and the UI tracks the transaction through
consensus to ACCEPTED, with a link to the Studio explorer.

## Adversarial design

- Criteria and agreements are frozen at creation; there is no edit path.
- A review finalizes only on full agreement between leader and validator, with a
  ±10 score tolerance; disagreement means no settlement.
- Evidence URLs must be public pages fetchable by a plain GET; a URL that does not
  return HTTP 200 fails the round without writing state.
- A rejected milestone cannot be resubmitted through `submit_evidence`; the only
  way back is the single appeal, which keeps the full history readable on chain.
- Dispute resolution is gated: while the counterparty is still awaited inside its
  24-hour response window, resolution reverts.
- Amounts are atto GEN and the contract holds exactly `total_locked - released`
  per active grant, so funds cannot be created or lost by a call.

## Stack

Next.js (App Router) + React + TypeScript + Tailwind CSS, `genlayer-js` 2.2.0
against the StudioNet RPC. No backend, no database, no paid services.

## Deploy

```bash
vercel --prod
```

Free Hobby tier; the app is fully static plus client-side chain calls.
