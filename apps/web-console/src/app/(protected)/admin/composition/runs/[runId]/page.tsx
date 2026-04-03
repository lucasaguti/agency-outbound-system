import { SurfaceGuard } from "@/components/auth/surface-guard";
import { CompositionRunDetailScreen } from "@/features/composition/composition-run-detail-screen";

export default async function AdminCompositionRunDetailPage({
  params
}: {
  params: Promise<{ runId: string }>;
}) {
  const { runId } = await params;
  return (
    <SurfaceGuard surface="admin">
      <CompositionRunDetailScreen basePath="/admin/composition" runId={runId} canWrite />
    </SurfaceGuard>
  );
}

