import { SurfaceGuard } from "@/components/auth/surface-guard";
import { ContactDiscoveryRunDetailScreen } from "@/features/contact-discovery-runs/contact-discovery-run-detail-screen";

export default async function OperatorContactDiscoveryRunDetailPage({ params }: { params: Promise<{ runId: string }> }) {
  const { runId } = await params;
  return (
    <SurfaceGuard surface="operator">
      <ContactDiscoveryRunDetailScreen runId={runId} candidateBasePath="/operator/ingestion/contact-candidates" />
    </SurfaceGuard>
  );
}

