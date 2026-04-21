import { SurfaceGuard } from "@/components/auth/surface-guard";
import { CampaignLaunchWorkspaceScreen } from "@/features/admin/campaign-launch/campaign-launch-workspace-screen";

export default async function AdminCampaignLaunchWorkspacePage({ params }: { params: Promise<{ campaignId: string }> }) {
  const { campaignId } = await params;

  return (
    <SurfaceGuard surface="admin">
      <CampaignLaunchWorkspaceScreen campaignId={campaignId} />
    </SurfaceGuard>
  );
}

