import { SurfaceGuard } from "@/components/auth/surface-guard";
import { ResearchRunDetailScreen } from "@/features/ingestion-research/research-run-detail-screen";

export default async function AdminResearchRunDetailPage({ params }: { params: Promise<{ runId: string }> }) {
  const { runId } = await params;
  return (
    <SurfaceGuard surface="admin">
      <ResearchRunDetailScreen runId={runId} />
    </SurfaceGuard>
  );
}

