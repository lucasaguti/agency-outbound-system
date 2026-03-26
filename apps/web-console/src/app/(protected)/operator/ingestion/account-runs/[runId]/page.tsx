import { SurfaceGuard } from "@/components/auth/surface-guard";
import { IngestionRunDetailScreen } from "@/features/ingestion-runs/ingestion-run-detail-screen";

export default async function OperatorAccountIngestionRunDetailPage({ params }: { params: Promise<{ runId: string }> }) {
  const { runId } = await params;
  return (
    <SurfaceGuard surface="operator">
      <IngestionRunDetailScreen runId={runId} candidateBasePath="/operator/ingestion/account-candidates" />
    </SurfaceGuard>
  );
}

