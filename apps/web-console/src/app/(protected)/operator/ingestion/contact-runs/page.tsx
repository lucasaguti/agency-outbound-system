import { SurfaceGuard } from "@/components/auth/surface-guard";
import { ContactDiscoveryRunsListScreen } from "@/features/contact-discovery-runs/contact-discovery-runs-list-screen";

export default function OperatorContactDiscoveryRunsPage() {
  return (
    <SurfaceGuard surface="operator">
      <ContactDiscoveryRunsListScreen basePath="/operator/ingestion/contact-runs" />
    </SurfaceGuard>
  );
}

