import { SurfaceGuard } from "@/components/auth/surface-guard";
import { IngestionRunDetailScreen } from "@/features/ingestion-runs/ingestion-run-detail-screen";

export default async function AdminAccountIngestionRunDetailPage({ params }: { params: Promise<{ runId: string }> }) {
  const { runId } = await params;
  return (
    <SurfaceGuard surface="admin">
      <IngestionRunDetailScreen runId={runId} candidateBasePath="/admin/ingestion/account-candidates" />
    </SurfaceGuard>
  );
}

