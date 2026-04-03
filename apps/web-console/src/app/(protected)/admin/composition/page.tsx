import { SurfaceGuard } from "@/components/auth/surface-guard";
import { CompositionWorkbenchScreen } from "@/features/composition/composition-workbench-screen";

export default function AdminCompositionWorkbenchPage() {
  return (
    <SurfaceGuard surface="admin">
      <CompositionWorkbenchScreen basePath="/admin/composition" canWrite />
    </SurfaceGuard>
  );
}

