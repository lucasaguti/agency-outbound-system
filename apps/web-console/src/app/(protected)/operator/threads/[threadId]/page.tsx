import { SurfaceGuard } from "@/components/auth/surface-guard";
import { ThreadDetailScreen } from "@/features/operator/thread-detail/thread-detail-screen";

export default async function OperatorThreadDetailPage({ params }: { params: Promise<{ threadId: string }> }) {
  const { threadId } = await params;

  return (
    <SurfaceGuard surface="operator">
      <ThreadDetailScreen threadId={threadId} />
    </SurfaceGuard>
  );
}

