import { SurfaceGuard } from "@/components/auth/surface-guard";
import { QualificationDetailScreen } from "@/features/qualification/qualification-detail-screen";

export default async function OperatorQualificationDetailPage({ params }: { params: Promise<{ recordId: string }> }) {
  const { recordId } = await params;
  return (
    <SurfaceGuard surface="operator">
      <QualificationDetailScreen recordId={recordId} />
    </SurfaceGuard>
  );
}

