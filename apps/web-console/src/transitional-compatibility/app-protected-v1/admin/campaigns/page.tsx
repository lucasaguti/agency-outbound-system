import { SurfaceGuard } from "@/components/auth/surface-guard";
import { CampaignsListScreen } from "@/features/admin/campaigns/campaigns-list-screen";

export default function AdminCampaignsPage() {
  return (
    <SurfaceGuard surface="admin">
      <CampaignsListScreen />
    </SurfaceGuard>
  );
}

