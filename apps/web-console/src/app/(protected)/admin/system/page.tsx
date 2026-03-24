import { SurfaceGuard } from "@/components/auth/surface-guard";
import { SystemOperationsScreen } from "@/features/system-operations/system-operations-screen";

export default function AdminSystemOperationsPage() {
  return (
    <SurfaceGuard surface="admin">
      <SystemOperationsScreen surface="admin" />
    </SurfaceGuard>
  );
}

