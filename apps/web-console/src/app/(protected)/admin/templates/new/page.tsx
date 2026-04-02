import { SurfaceGuard } from "@/components/auth/surface-guard";
import { TemplateCreateScreen } from "@/features/admin/templates/template-create-screen";

export default function AdminTemplateCreatePage() {
  return (
    <SurfaceGuard surface="admin">
      <TemplateCreateScreen />
    </SurfaceGuard>
  );
}

