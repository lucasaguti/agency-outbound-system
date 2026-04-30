import { SurfaceGuard } from "@/components/auth/surface-guard";
import { TemplatesListScreen } from "@/features/admin/templates/templates-list-screen";

export default function AdminTemplatesPage() {
  return (
    <SurfaceGuard surface="admin">
      <TemplatesListScreen />
    </SurfaceGuard>
  );
}

