import { SurfaceGuard } from "@/components/auth/surface-guard";
import { CampaignEconomicsSnapshotDetailScreen } from "@/features/campaign-economics/campaign-economics-snapshot-detail-screen";

export default async function AdminCampaignEconomicsSnapshotDetailPage({
  params
}: {
  params: Promise<{ campaignId: string; snapshotId: string }>;
}) {
  const { campaignId, snapshotId } = await params;
  return (
    <SurfaceGuard surface="admin">
      <CampaignEconomicsSnapshotDetailScreen
        campaignId={campaignId}
        snapshotId={snapshotId}
        basePath={`/admin/campaigns/${encodeURIComponent(campaignId)}/economics`}
      />
    </SurfaceGuard>
  );
}

