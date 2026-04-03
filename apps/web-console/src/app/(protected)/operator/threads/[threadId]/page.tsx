import { SurfaceGuard } from "@/components/auth/surface-guard";
import { ThreadDetailScreen } from "@/features/operator/thread-detail/thread-detail-screen";

export default async function OperatorThreadDetailPage({
  params,
  searchParams
}: {
  params: Promise<{ threadId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { threadId } = await params;
  const query = await searchParams;
  const queue = typeof query.queue === "string" ? query.queue : undefined;
  const view = typeof query.view === "string" ? query.view : undefined;
  const indexRaw = typeof query.index === "string" ? Number.parseInt(query.index, 10) : Number.NaN;
  const index = Number.isFinite(indexRaw) ? indexRaw : undefined;

  return (
    <SurfaceGuard surface="operator">
      <ThreadDetailScreen threadId={threadId} queueContext={{ queue, view, index }} />
    </SurfaceGuard>
  );
}

