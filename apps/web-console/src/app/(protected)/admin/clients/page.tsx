import { SurfaceGuard } from "@/components/auth/surface-guard";
import { ClientsListScreen } from "@/features/admin/clients/clients-list-screen";

export default function AdminClientsPage() {
  return (
    <SurfaceGuard surface="admin">
      <ClientsListScreen />
    </SurfaceGuard>
  );
}

