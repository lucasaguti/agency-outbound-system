import { SurfaceGuard } from "@/components/auth/surface-guard";
import { CampaignOverviewScreen } from "@/features/client/campaign-overview/campaign-overview-screen";

export default function ClientCampaignsPage() {
  return (
    <SurfaceGuard surface="client">
      <CampaignOverviewScreen />
    </SurfaceGuard>
  );
}

