import { Suspense } from "react";
import GrantDetail from "@/components/GrantDetail";

// Awaiting route params blocks prerendering; this is a fully dynamic page.
export const instant = false;

export default async function GrantPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Suspense fallback={<p className="text-sm text-zinc-500">Loading grant…</p>}>
      <GrantDetail grantId={Number(id)} />
    </Suspense>
  );
}
