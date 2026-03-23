import { SurfaceGuard } from "@/components/auth/surface-guard";
import { CampaignCreateScreen } from "@/features/admin/campaigns/campaign-create-screen";

export default function AdminCampaignCreatePage() {
  return (
    <SurfaceGuard surface="admin">
      <CampaignCreateScreen />
    </SurfaceGuard>
  );
}

