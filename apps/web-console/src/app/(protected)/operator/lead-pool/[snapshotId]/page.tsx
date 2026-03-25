import { SurfaceGuard } from "@/components/auth/surface-guard";
import { LeadPoolDetailScreen } from "@/features/lead-pool/lead-pool-detail-screen";

export default async function OperatorLeadPoolDetailPage({ params }: { params: Promise<{ snapshotId: string }> }) {
  const { snapshotId } = await params;
  return (
    <SurfaceGuard surface="operator">
      <LeadPoolDetailScreen snapshotId={snapshotId} />
    </SurfaceGuard>
  );
}

