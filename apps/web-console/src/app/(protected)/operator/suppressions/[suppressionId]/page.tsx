import { SurfaceGuard } from "@/components/auth/surface-guard";
import { SuppressionDetailScreen } from "@/features/suppressions/suppression-detail-screen";

export default async function OperatorSuppressionDetailPage({
  params
}: {
  params: Promise<{ suppressionId: string }>;
}) {
  const { suppressionId } = await params;
  return (
    <SurfaceGuard surface="operator">
      <SuppressionDetailScreen suppressionId={suppressionId} basePath="/operator/suppressions" readOnly />
    </SurfaceGuard>
  );
}

