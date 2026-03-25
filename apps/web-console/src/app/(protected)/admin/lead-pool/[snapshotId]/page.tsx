import { SurfaceGuard } from "@/components/auth/surface-guard";
import { LeadPoolDetailScreen } from "@/features/lead-pool/lead-pool-detail-screen";

export default async function AdminLeadPoolDetailPage({ params }: { params: Promise<{ snapshotId: string }> }) {
  const { snapshotId } = await params;
  return (
    <SurfaceGuard surface="admin">
      <LeadPoolDetailScreen snapshotId={snapshotId} />
    </SurfaceGuard>
  );
}

