import { SurfaceGuard } from "@/components/auth/surface-guard";
import { ContactDiscoveryRunDetailScreen } from "@/features/contact-discovery-runs/contact-discovery-run-detail-screen";

export default async function AdminContactDiscoveryRunDetailPage({ params }: { params: Promise<{ runId: string }> }) {
  const { runId } = await params;
  return (
    <SurfaceGuard surface="admin">
      <ContactDiscoveryRunDetailScreen runId={runId} candidateBasePath="/admin/ingestion/contact-candidates" />
    </SurfaceGuard>
  );
}

