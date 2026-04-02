import { SurfaceGuard } from "@/components/auth/surface-guard";
import { CampaignEconomicsScreen } from "@/features/campaign-economics/campaign-economics-screen";

export default async function AdminCampaignEconomicsPage({
  params
}: {
  params: Promise<{ campaignId: string }>;
}) {
  const { campaignId } = await params;
  return (
    <SurfaceGuard surface="admin">
      <CampaignEconomicsScreen campaignId={campaignId} basePath={`/admin/campaigns/${encodeURIComponent(campaignId)}/economics`} />
    </SurfaceGuard>
  );
}

