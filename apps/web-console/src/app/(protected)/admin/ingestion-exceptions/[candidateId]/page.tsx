import { SurfaceGuard } from "@/components/auth/surface-guard";
import { LlmExceptionDetailScreen } from "@/features/ingestion-llm-assist/llm-exception-detail-screen";

export default async function AdminIngestionExceptionDetailPage({
  params
}: {
  params: Promise<{ candidateId: string }>;
}) {
  const { candidateId } = await params;
  return (
    <SurfaceGuard surface="admin">
      <LlmExceptionDetailScreen candidateId={candidateId} />
    </SurfaceGuard>
  );
}

