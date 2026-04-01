import { SurfaceGuard } from "@/components/auth/surface-guard";
import { ClientCreateScreen } from "@/features/admin/clients/client-create-screen";

export default function AdminClientCreatePage() {
  return (
    <SurfaceGuard surface="admin">
      <ClientCreateScreen />
    </SurfaceGuard>
  );
}

