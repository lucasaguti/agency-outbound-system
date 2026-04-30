import { SurfaceGuard } from "@/components/auth/surface-guard";
import { SystemOperationsScreen } from "@/features/system-operations/system-operations-screen";

export default function OperatorSystemOperationsPage() {
  return (
    <SurfaceGuard surface="operator">
      <SystemOperationsScreen surface="operator" />
    </SurfaceGuard>
  );
}

