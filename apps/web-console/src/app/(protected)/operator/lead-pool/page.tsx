import { SurfaceGuard } from "@/components/auth/surface-guard";
import { LeadPoolListScreen } from "@/features/lead-pool/lead-pool-list-screen";

export default function OperatorLeadPoolPage() {
  return (
    <SurfaceGuard surface="operator">
      <LeadPoolListScreen basePath="/operator/lead-pool" />
    </SurfaceGuard>
  );
}

