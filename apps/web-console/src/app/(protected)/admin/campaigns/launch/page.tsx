import { SurfaceGuard } from "@/components/auth/surface-guard";
import { CampaignLaunchWorkspaceHomeScreen } from "@/features/admin/campaign-launch/campaign-launch-workspace-home-screen";

export default function AdminCampaignLaunchWorkspaceHomePage() {
  return (
    <SurfaceGuard surface="admin">
      <CampaignLaunchWorkspaceHomeScreen />
    </SurfaceGuard>
  );
}

