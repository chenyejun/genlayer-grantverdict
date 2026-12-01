import { createClient } from "genlayer-js";
import { studionet } from "genlayer-js/chains";
import { TransactionStatus } from "genlayer-js/types";

export type Address = `0x${string}`;

/** GenLayer StudioNet: the hosted test network. Chain ID 61999 confirmed
 *  against docs.genlayer.com and the SDK's built-in studionet chain. */
export const STUDIONET = {
  chainId: 61999,
  chainIdHex: "0xF22F",
  name: "GenLayer Studio",
  rpcUrl: "https://studio.genlayer.com/api",
  explorer: "https://explorer-studio.genlayer.com",
  symbol: "GEN",
  decimals: 18,
} as const;

export const CONTRACTS = {
  grant: {
    address: "0xbbbc3D77Fa10c5d1D2bA8d553C77aA323eed51ff" as Address,
    name: "Grant Milestone Release",
    repo: "https://github.com/chenyejun/genlayer-grant-milestone-release",
    role: "Milestone grants: funder locks GEN against frozen criteria, validators reach consensus on the evidence, payment releases on approval.",
  },
  factcheck: {
    address: "0xF7b0eE961786bAEE73bcCe07590A51335Aceaf90" as Address,
    name: "Fact-Check Attestation Registry",
    repo: "https://github.com/chenyejun/genlayer-fact-check-attestation",
    role: "Claims checked against public sources by validator consensus; attestations can be challenged with new evidence.",
  },
  escrow: {
    address: "0xa1D3c48057785482d530184C2c8d5C84E910677f" as Address,
    name: "Escrow Dispute Mediation",
    repo: "https://github.com/chenyejun/genlayer-escrow-dispute-mediation",
    role: "Work escrow with a consensus mediation path: a dispute is judged against the frozen agreement and both sides' evidence.",
  },
  price: {
    address: "0xad7bBC857392D202a094F04AeeedE564585BFC36" as Address,
    name: "Public Price Attestation Registry",
    repo: "https://github.com/chenyejun/genlayer-public-price-attestation",
    role: "Price attestations for a pair, median of 2-3 public sources, verified by validator consensus.",
  },
  sports: {
    address: "0x52f4C48c372053131c84d08942ABFF01E3274168" as Address,
    name: "Sports Result Attestation",
    repo: "https://github.com/chenyejun/genlayer-sports-result-attestation",
    role: "Final-score attestations for a match, verified against public result sources by validator consensus.",
  },
  uptime: {
    address: "0x31C2b3F3c5c1c75488762589b8e54Da150f1C1cc" as Address,
    name: "Service Uptime Attestation",
    repo: "https://github.com/chenyejun/genlayer-service-uptime-attestation",
    role: "Availability probes for a service URL, judged against the live page by validator consensus.",
  },
} as const;

export type ContractKey = keyof typeof CONTRACTS;

export const explorerAddress = (address: string) =>
  `${STUDIONET.explorer}/address/${address}`;
export const explorerTx = (hash: string) =>
  `${STUDIONET.explorer}/tx/${hash}`;

/** Read-only client: no account, no signature. Reads are free. */
export function readClient() {
  return createClient({ chain: studionet, endpoint: STUDIONET.rpcUrl });
}

/** Wallet client: account is a plain address string and provider is the
 *  injected EIP-1193 wallet. genlayer-js signs by sending a legacy EVM
 *  transaction to the consensus contract through the provider. */
export function walletClient(address: Address, provider: unknown) {
  return createClient({
    chain: studionet,
    endpoint: STUDIONET.rpcUrl,
    account: address,
    provider: provider as never,
  });
}

/** Local-key client: used by the built-in throwaway test wallet. */
export function localKeyClient(account: ReturnType<typeof import("genlayer-js").createAccount>) {
  return createClient({ chain: studionet, endpoint: STUDIONET.rpcUrl, account });
}

export type GenLayerClient = ReturnType<typeof readClient>;

export async function read(
  client: GenLayerClient,
  address: Address,
  functionName: string,
  args: unknown[] = [],
): Promise<unknown> {
  return client.readContract({
    address,
    functionName,
    args: args as never,
  });
}

export interface WriteResult {
  hash: string;
}

/** Estimate Studio fees, send the write, and wait until consensus decides.
 *  Throws with the revert reason when the contract rejects the call. */
export async function executeWrite(
  client: GenLayerClient,
  opts: {
    address: Address;
    functionName: string;
    args: unknown[];
    value?: bigint;
    onStatus?: (status: TransactionStatus, hash?: string) => void;
  },
): Promise<WriteResult> {
  const { address, functionName, args, value = 0n, onStatus } = opts;
  const fees = await client.estimateTransactionFeesForWrite({
    address,
    functionName,
    args: args as never,
    value,
  });
  const hash = (await client.writeContract({
    address,
    functionName,
    args: args as never,
    value,
    fees: { distribution: fees.distribution, feeValue: fees.feeValue },
  })) as string;
  onStatus?.(TransactionStatus.PENDING, hash);
  // Poll the lifecycle so the UI can show PROPOSING -> COMMITTING -> ACCEPTED.
  const poll = (async () => {
    for (;;) {
      try {
        const tx = await client.getTransaction({ hash: hash as never });
        const status = (tx as { status?: TransactionStatus }).status;
        if (status) onStatus?.(status, hash);
        if (
          status === TransactionStatus.ACCEPTED ||
          status === TransactionStatus.FINALIZED ||
          status === TransactionStatus.CANCELED ||
          status === TransactionStatus.LEADER_TIMEOUT ||
          status === TransactionStatus.VALIDATORS_TIMEOUT
        ) {
          return;
        }
      } catch {
        // Explorer/RPC hiccups are transient; the receipt wait below is authoritative.
      }
      await new Promise((r) => setTimeout(r, 3000));
    }
  })();
  try {
    await client.waitForTransactionReceipt({
      hash: hash as never,
      waitUntil: "decided",
      interval: 3000,
      retries: 240,
    });
  } finally {
    await poll.catch(() => undefined);
  }
  return { hash };
}

/** u256 values arrive as strings from GenVM; small ints arrive as numbers. */
export function toBigInt(v: unknown): bigint {
  if (typeof v === "bigint") return v;
  if (typeof v === "number") return BigInt(v);
  if (typeof v === "string") return BigInt(v);
  return 0n;
}

export function toNumber(v: unknown): number {
  if (typeof v === "number") return v;
  if (typeof v === "bigint") return Number(v);
  if (typeof v === "string") return Number(v);
  return 0;
}

export function formatGen(atto: unknown): string {
  const v = toBigInt(atto);
  const whole = v / 10n ** 18n;
  const frac = v % 10n ** 18n;
  if (frac === 0n) return `${whole} GEN`;
  const fracStr = frac.toString().padStart(18, "0").replace(/0+$/, "").slice(0, 4);
  return `${whole}.${fracStr} GEN`;
}

export function genToAtto(gen: string): bigint {
  const [w, f = ""] = gen.trim().split(".");
  const frac = (f + "000000000000000000").slice(0, 18);
  return BigInt(w || "0") * 10n ** 18n + BigInt(frac || "0");
}

export function shortAddress(a: string): string {
  return `${a.slice(0, 6)}…${a.slice(-4)}`;
}

export function formatTime(ts: unknown): string {
  const n = toNumber(ts);
  if (!n) return "—";
  return new Date(n * 1000).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDateInput(ts: number): string {
  const d = new Date(ts * 1000);
  const pad = (x: number) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
