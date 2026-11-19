import { Suspense } from "react";
import PublishedProject from "./published-project";

async function PublishedProjectContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <PublishedProject slug={slug} />;
}

export default function PublishedProjectPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-dvh items-center justify-center bg-[#09090b] text-sm text-white/55">
          Laddar projekt…
        </main>
      }
    >
      <PublishedProjectContent params={params} />
    </Suspense>
  );
}
