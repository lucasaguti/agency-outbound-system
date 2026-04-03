import { SurfaceGuard } from "@/components/auth/surface-guard";
import { CompositionWorkbenchScreen } from "@/features/composition/composition-workbench-screen";

export default function OperatorCompositionRunsPage() {
  return (
    <SurfaceGuard surface="operator">
      <CompositionWorkbenchScreen basePath="/operator/composition" canWrite={false} />
    </SurfaceGuard>
  );
}

