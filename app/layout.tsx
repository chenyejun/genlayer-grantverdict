import type { Metadata } from "next";
import Link from "next/link";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { WalletProvider } from "@/lib/wallet";
import { WalletButton } from "@/components/WalletButton";
import { CONTRACTS, STUDIONET, explorerAddress } from "@/lib/genlayer";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "GrantVerdict — Milestone grants settled by consensus",
  description:
    "Funders lock GEN against frozen acceptance criteria. Deliverers submit evidence. GenLayer validators reach consensus and payment releases automatically — no single decider, no trust required.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-zinc-50 text-zinc-900">
        <WalletProvider>
          <header className="border-b border-zinc-200 bg-white">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3">
              <Link href="/" className="flex items-baseline gap-2">
                <span className="text-lg font-bold tracking-tight">GrantVerdict</span>
                <span className="hidden text-xs text-zinc-500 sm:inline">
                  milestone grants, settled by consensus
                </span>
              </Link>
              <nav className="ml-auto flex items-center gap-1 text-sm">
                <Link href="/" className="rounded-lg px-3 py-1.5 hover:bg-zinc-100">
                  Grants
                </Link>
                <Link href="/evidence" className="rounded-lg px-3 py-1.5 hover:bg-zinc-100">
                  Evidence
                </Link>
                <Link href="/escrow" className="rounded-lg px-3 py-1.5 hover:bg-zinc-100">
                  Escrow
                </Link>
                <Link
                  href="/grants/new"
                  className="ml-1 rounded-lg bg-zinc-900 px-3 py-1.5 font-medium text-white hover:bg-zinc-700"
                >
                  New grant
                </Link>
              </nav>
              <WalletButton />
            </div>
          </header>
          <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
          <footer className="border-t border-zinc-200 bg-white">
            <div className="mx-auto max-w-6xl px-4 py-6 text-xs leading-relaxed text-zinc-500">
              <p>
                Running on GenLayer StudioNet (chain {STUDIONET.chainId}) · test GEN only ·
                RPC {STUDIONET.rpcUrl}
              </p>
              <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                {Object.entries(CONTRACTS).map(([key, c]) => (
                  <a
                    key={key}
                    href={explorerAddress(c.address)}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-zinc-900 hover:underline"
                  >
                    {c.name}
                  </a>
                ))}
              </p>
              <p className="mt-2">
                Source:{" "}
                <a
                  href="https://github.com/chenyejun/genlayer-grantverdict"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-zinc-900 hover:underline"
                >
                  github.com/chenyejun/genlayer-grantverdict
                </a>
              </p>
            </div>
          </footer>
        </WalletProvider>
      </body>
    </html>
  );
}
