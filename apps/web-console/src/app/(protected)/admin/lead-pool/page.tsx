import { SurfaceGuard } from "@/components/auth/surface-guard";
import { LeadPoolListScreen } from "@/features/lead-pool/lead-pool-list-screen";

export default function AdminLeadPoolPage() {
  return (
    <SurfaceGuard surface="admin">
      <LeadPoolListScreen basePath="/admin/lead-pool" />
    </SurfaceGuard>
  );
}

