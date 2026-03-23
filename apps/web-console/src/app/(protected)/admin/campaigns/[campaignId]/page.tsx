import { SurfaceGuard } from "@/components/auth/surface-guard";
import { CampaignDetailScreen } from "@/features/admin/campaigns/campaign-detail-screen";

export default async function AdminCampaignDetailPage({ params }: { params: Promise<{ campaignId: string }> }) {
  const { campaignId } = await params;

  return (
    <SurfaceGuard surface="admin">
      <CampaignDetailScreen campaignId={campaignId} />
    </SurfaceGuard>
  );
}

