import { SurfaceGuard } from "@/components/auth/surface-guard";
import { ContactDiscoveryRunsListScreen } from "@/features/contact-discovery-runs/contact-discovery-runs-list-screen";

export default function AdminContactDiscoveryRunsPage() {
  return (
    <SurfaceGuard surface="admin">
      <ContactDiscoveryRunsListScreen basePath="/admin/ingestion/contact-runs" />
    </SurfaceGuard>
  );
}

