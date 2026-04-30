import { SurfaceGuard } from "@/components/auth/surface-guard";
import { IngestionRunsListScreen } from "@/features/ingestion-runs/ingestion-runs-list-screen";

export default function OperatorAccountIngestionRunsPage() {
  return (
    <SurfaceGuard surface="operator">
      <IngestionRunsListScreen basePath="/operator/ingestion/account-runs" />
    </SurfaceGuard>
  );
}

