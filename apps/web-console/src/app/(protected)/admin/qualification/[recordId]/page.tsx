import { SurfaceGuard } from "@/components/auth/surface-guard";
import { QualificationDetailScreen } from "@/features/qualification/qualification-detail-screen";

export default async function AdminQualificationDetailPage({ params }: { params: Promise<{ recordId: string }> }) {
  const { recordId } = await params;
  return (
    <SurfaceGuard surface="admin">
      <QualificationDetailScreen recordId={recordId} />
    </SurfaceGuard>
  );
}

