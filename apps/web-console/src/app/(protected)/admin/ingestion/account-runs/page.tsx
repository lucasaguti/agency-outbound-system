import { SurfaceGuard } from "@/components/auth/surface-guard";
import { IngestionRunsListScreen } from "@/features/ingestion-runs/ingestion-runs-list-screen";

export default function AdminAccountIngestionRunsPage() {
  return (
    <SurfaceGuard surface="admin">
      <IngestionRunsListScreen basePath="/admin/ingestion/account-runs" />
    </SurfaceGuard>
  );
}

