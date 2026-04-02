import { SurfaceGuard } from "@/components/auth/surface-guard";
import { TemplateEditScreen } from "@/features/admin/templates/template-edit-screen";

export default async function AdminTemplateEditPage({
  params
}: {
  params: Promise<{ templateId: string }>;
}) {
  const { templateId } = await params;

  return (
    <SurfaceGuard surface="admin">
      <TemplateEditScreen templateId={templateId} />
    </SurfaceGuard>
  );
}

