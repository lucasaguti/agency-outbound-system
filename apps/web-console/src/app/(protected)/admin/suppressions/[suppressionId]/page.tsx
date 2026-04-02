import { SurfaceGuard } from "@/components/auth/surface-guard";
import { SuppressionDetailScreen } from "@/features/suppressions/suppression-detail-screen";

export default async function AdminSuppressionDetailPage({
  params
}: {
  params: Promise<{ suppressionId: string }>;
}) {
  const { suppressionId } = await params;
  return (
    <SurfaceGuard surface="admin">
      <SuppressionDetailScreen suppressionId={suppressionId} basePath="/admin/suppressions" />
    </SurfaceGuard>
  );
}

