import { SurfaceGuard } from "@/components/auth/surface-guard";
import { CompositionRunDetailScreen } from "@/features/composition/composition-run-detail-screen";

export default async function OperatorCompositionRunDetailPage({
  params
}: {
  params: Promise<{ runId: string }>;
}) {
  const { runId } = await params;
  return (
    <SurfaceGuard surface="operator">
      <CompositionRunDetailScreen basePath="/operator/composition" runId={runId} canWrite={false} />
    </SurfaceGuard>
  );
}

