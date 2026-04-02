import { SurfaceGuard } from "@/components/auth/surface-guard";
import { ClientProfilesListScreen } from "@/features/admin/client-profiles/client-profiles-list-screen";

export default function AdminClientProfilesPage() {
  return (
    <SurfaceGuard surface="admin">
      <ClientProfilesListScreen />
    </SurfaceGuard>
  );
}

