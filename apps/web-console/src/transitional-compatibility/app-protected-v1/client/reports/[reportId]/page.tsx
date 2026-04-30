import { SurfaceGuard } from "@/components/auth/surface-guard";
import { ClientReportDetailScreen } from "@/features/client/reports/report-detail-screen";

export default async function ClientReportDetailPage({ params }: { params: Promise<{ reportId: string }> }) {
  const { reportId } = await params;

  return (
    <SurfaceGuard surface="client">
      <ClientReportDetailScreen reportId={reportId} />
    </SurfaceGuard>
  );
}

