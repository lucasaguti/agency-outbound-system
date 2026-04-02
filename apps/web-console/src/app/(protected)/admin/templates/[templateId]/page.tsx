import { SurfaceGuard } from "@/components/auth/surface-guard";
import { TemplateDetailScreen } from "@/features/admin/templates/template-detail-screen";

export default async function AdminTemplateDetailPage({
  params
}: {
  params: Promise<{ templateId: string }>;
}) {
  const { templateId } = await params;

  return (
    <SurfaceGuard surface="admin">
      <TemplateDetailScreen templateId={templateId} />
    </SurfaceGuard>
  );
}

