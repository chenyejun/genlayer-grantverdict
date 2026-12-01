# Contracts

This directory holds the complete source of the six Intelligent Contracts the
GrantVerdict frontend calls. Each subdirectory is the contract as deployed on
GenLayer StudioNet (chain 61999), copied from its original repository:

- `contracts/<name>.py` — the full contract source. Every file starts with
  the pinned `py-genlayer` dependency hash it was deployed with.
- `README.md` — what the contract does.
- `DEPLOY_NOTES.md` — deployment procedure and the step-by-step
  verification checklist (expected state after every call).
- `LICENSE` — the contract's license.

No tests are bundled here; they live in the original repositories. No
compiled or generated files are included — only human source.

## The six contracts

### 1. Grant Milestone Release — the settlement contract

- **Address (StudioNet):**
  [0xbbbc3D77Fa10c5d1D2bA8d553C77aA323eed51ff](https://explorer-studio.genlayer.com/address/0xbbbc3D77Fa10c5d1D2bA8d553C77aA323eed51ff)
- **Source:** `contracts/genlayer-grant-milestone-release/GrantMilestoneRelease.py`
  (702 lines)
- **Original repository:**
  https://github.com/chenyejun/genlayer-grant-milestone-release
- **Purpose:** the settlement logic. A funder locks GEN against criteria
  frozen at creation; validators judge the delivered evidence by consensus;
  approval pays the milestone immediately. This is the contract that moves
  money.

Method mappings — frontend call → contract method → what it does:

| Frontend (file + call) | Contract method | Role in the settlement flow |
| --- | --- | --- |
| `app/grants/new/page.tsx` — `run({ functionName: "create_grant", value: total })` | `create_grant` (payable) | Creates the grant and locks the funds. The attached GEN must equal the sum of the milestone amounts exactly, or the call reverts. Criteria, amounts, deadline and grantee are frozen here; there is no edit path. |
| `components/GrantDetail.tsx` — `act("submit_evidence", [grantId, index, url])` | `submit_evidence` | Grantee only. Records the public evidence URL for a milestone and moves it PENDING → SUBMITTED. |
| `components/GrantDetail.tsx` — `act("review_milestone", [grantId, index])` | `review_milestone` | The consensus settlement. The leader fetches the evidence URL and judges every frozen criterion; the validator re-runs the same judgement. The round finalizes only if every criterion's met/not_met matches and the two quality scores land within ±10. Approval is a deterministic function of the agreed per-criterion booleans — never of the score. On approval `_release_payment` transfers the milestone amount to the grantee at once; the verdict (per-criterion results, score, confidence, rationale) is stored on chain with the milestone. |
| `components/GrantDetail.tsx` — `act("appeal_milestone", [grantId, index, url])` | `appeal_milestone` | One appeal per milestone, with a new evidence URL; the milestone is reviewed again by consensus. A second rejection is final. |
| `components/GrantDetail.tsx` — `act("cancel_grant", [grantId])` | `cancel_grant` | After the deadline, the funder reclaims whatever was never released. Milestones already paid stay paid. |
| `app/page.tsx`, `components/GrantDetail.tsx` — reads | `list_grants`, `get_grant`, `get_grant_milestones`, `get_milestone` | Read-only views the app uses to list grants and render each milestone's state, evidence, and verdict. |

### 2. Escrow Dispute Mediation — the dispute path

- **Address (StudioNet):**
  [0xa1D3c48057785482d530184C2c8d5C84E910677f](https://explorer-studio.genlayer.com/address/0xa1D3c48057785482d530184C2c8d5C84E910677f)
- **Source:** `contracts/genlayer-escrow-dispute-mediation/EscrowDisputeMediation.py`
  (902 lines)
- **Original repository:**
  https://github.com/chenyejun/genlayer-escrow-dispute-mediation
- **Purpose:** when a delivery is contested, the payout is decided here
  instead of by either party. Funds are locked against a frozen agreement
  text; a dispute is judged by consensus against that agreement and both
  sides' evidence, and the decided split is paid out. A permanently
  failing evidence page is recorded as failed evidence for that side
  instead of blocking the round, and a dispute still unresolved 48
  hours after it opened can be settled by timeout with a full refund
  to the payer — so a dead evidence link can never keep the funds
  locked indefinitely.

Method mappings:

| Frontend (file + call) | Contract method | Role |
| --- | --- | --- |
| `app/escrow/page.tsx` — `write.run({ functionName: "create_escrow", value })` | `create_escrow` (payable) | Locks funds for a worker against a frozen agreement and deadline. |
| `app/escrow/page.tsx` — `write.run({ functionName: "release_escrow" })` | `release_escrow` | Payer releases the full amount to the worker. |
| `app/escrow/page.tsx` — `write.run({ functionName: "cancel_escrow" })` | `cancel_escrow` | Cancels the escrow and refunds the payer. |
| `app/escrow/page.tsx` — `write.run({ functionName: "open_dispute" })` | `open_dispute` | Either side opens a dispute with a statement and an evidence URL. |
| `app/escrow/page.tsx` — `write.run({ functionName: "submit_response" })` | `submit_response` | The counterparty answers with its own statement and evidence. |
| `app/escrow/page.tsx` — `write.run({ functionName: "resolve_dispute" })` | `resolve_dispute` | The consensus round. The leader reads the frozen agreement and both sides' evidence; the validator re-runs the judgement. While the counterparty is still inside its response window and has not answered, resolution reverts — one side's case alone never settles the payout. On agreement `_pay_split` transfers the decided split. A permanently failing evidence page (4xx, empty body) is recorded as failed evidence for that side instead of blocking the round; the validator must also agree on which pages failed. |
| `app/escrow/page.tsx` — not yet wired | `settle_expired_dispute` | Timeout settlement. Anyone may call it once the response deadline plus a 24-hour grace has passed and the dispute is still unresolved; the locked funds are refunded to the payer in full and the dispute closes as expired. The frontend does not call this yet — it is invoked from Studio or the CLI. |
| `app/escrow/page.tsx`, `app/page.tsx` — reads | `stats`, `list_escrows`, `get_dispute` | Read-only views of escrow and dispute state. |

### 3. Fact-Check Attestation Registry — evidence layer

- **Address (StudioNet):**
  [0xF7b0eE961786bAEE73bcCe07590A51335Aceaf90](https://explorer-studio.genlayer.com/address/0xF7b0eE961786bAEE73bcCe07590A51335Aceaf90)
- **Source:** `contracts/genlayer-fact-check-attestation/FactCheckAttestation.py`
  (744 lines)
- **Original repository:**
  https://github.com/chenyejun/genlayer-fact-check-attestation
- **Purpose:** claims checked against 2–3 public sources by validator
  consensus. Used on the Evidence page to check the facts behind a
  delivery. Attestations can be challenged with new evidence
  (`challenge_attestation`, present in the contract but not called by the
  frontend).

Method mappings:

| Frontend (file + call) | Contract method | Role |
| --- | --- | --- |
| `app/evidence/page.tsx` — `write.run({ functionName: "submit_claim" })` | `submit_claim` | Stores a claim with its sources and runs the consensus quote + verdict rounds; stores the attestation. |
| `app/evidence/page.tsx` — `write.run({ functionName: "verify_claim" })` | `verify_claim` | Re-verifies an existing claim by consensus and stores a new attestation. |
| `app/evidence/page.tsx`, `app/page.tsx` — reads | `stats`, `list_claims`, `list_attestations` | Read-only views of claims and attestations. |

### 4. Public Price Attestation Registry — evidence layer

- **Address (StudioNet):**
  [0xad7bBC857392D202a094F04AeeedE564585BFC36](https://explorer-studio.genlayer.com/address/0xad7bBC857392D202a094F04AeeedE564585BFC36)
- **Source:** `contracts/genlayer-public-price-attestation/PublicPriceAttestation.py`
  (697 lines)
- **Original repository:**
  https://github.com/chenyejun/genlayer-public-price-attestation
- **Purpose:** price attestations for a pair as the median of 2–3 public
  price sources, verified by validator consensus; an attestation is fresh
  for one hour.

Method mappings:

| Frontend (file + call) | Contract method | Role |
| --- | --- | --- |
| `app/evidence/page.tsx` — `write.run({ functionName: "request_attestation" })` | `request_attestation` | Creates a price request for a pair with its source URLs. |
| `app/evidence/page.tsx` — `write.run({ functionName: "attest_price" })` | `attest_price` | Consensus round: leader and validators fetch the sources independently; their medians must agree within the tolerance band. Stores the attestation. |
| `app/evidence/page.tsx`, `app/page.tsx` — reads | `stats`, `list_requests`, `list_attestations`, `get_latest_attestation` | Read-only views of requests, attestations, and the latest price for a pair. |

### 5. Sports Result Attestation — evidence layer

- **Address (StudioNet):**
  [0x52f4C48c372053131c84d08942ABFF01E3274168](https://explorer-studio.genlayer.com/address/0x52f4C48c372053131c84d08942ABFF01E3274168)
- **Source:** `contracts/genlayer-sports-result-attestation/SportsResultAttestation.py`
  (669 lines)
- **Original repository:**
  https://github.com/chenyejun/genlayer-sports-result-attestation
- **Purpose:** final-score attestations for a match, verified against
  public result sources by validator consensus; the winner is derived
  deterministically from the agreed score.

Method mappings:

| Frontend (file + call) | Contract method | Role |
| --- | --- | --- |
| `app/evidence/page.tsx` — `write.run({ functionName: "request_result" })` | `request_result` | Creates a result request with home team, away team, match date, and source URLs. |
| `app/evidence/page.tsx` — `write.run({ functionName: "attest_result" })` | `attest_result` | Consensus round over the public result sources; stores the final score and the derived winner. |
| `app/evidence/page.tsx`, `app/page.tsx` — reads | `stats`, `list_requests` | Read-only views of requests and attestations. |

### 6. Service Uptime Attestation — evidence layer

- **Address (StudioNet):**
  [0x31C2b3F3c5c1c75488762589b8e54Da150f1C1cc](https://explorer-studio.genlayer.com/address/0x31C2b3F3c5c1c75488762589b8e54Da150f1C1cc)
- **Source:** `contracts/genlayer-service-uptime-attestation/ServiceUptimeAttestation.py`
  (641 lines)
- **Original repository:**
  https://github.com/chenyejun/genlayer-service-uptime-attestation
- **Purpose:** availability probes for a service URL, judged against the
  live page by validator consensus; an attestation is fresh for one hour.

Method mappings:

| Frontend (file + call) | Contract method | Role |
| --- | --- | --- |
| `app/evidence/page.tsx` — `write.run({ functionName: "request_check" })` | `request_check` | Creates a probe request with service name, URL, and the marker the working page must serve. |
| `app/evidence/page.tsx` — `write.run({ functionName: "attest_uptime" })` | `attest_uptime` | Consensus round: leader and validators fetch the live page and classify it UP/DOWN against the marker. Stores the attestation. |
| `app/evidence/page.tsx`, `app/page.tsx` — reads | `stats`, `list_requests`, `service_status` | Read-only views of probes and the latest status for a service. |

## How the pieces fit

1. `create_grant` locks the money and freezes the rules.
2. `submit_evidence` + `review_milestone` settle each milestone: consensus
   on the evidence decides the payout, and the contract pays it — no human
   signs off.
3. `appeal_milestone` is the single second chance; `cancel_grant` returns
   unreleased funds after the deadline.
4. A contested delivery moves to `EscrowDisputeMediation`, where
   `resolve_dispute` splits the locked funds by consensus against the
   frozen agreement.
5. The four registries supply the verifiable facts a reviewer or a
   disputing party can point at: whether a claim is true, what a price was,
   whether a service was up, what a match result was.

All six contracts share the same consensus shape: a module-level `_judge`
worker runs identically on the leader and the validators, deterministic
failures are raised with `[EXPECTED]` / `[EXTERNAL]` / `[TRANSIENT]` /
`[LLM_ERROR]` prefixes so both sides can tell a real rejection from a
transient failure, and a round that disagrees writes nothing.
