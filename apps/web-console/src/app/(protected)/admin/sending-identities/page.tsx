import { SurfaceGuard } from "@/components/auth/surface-guard";
import { SendingIdentitiesScreen } from "@/features/admin/sending-identities/sending-identities-screen";

export default function AdminSendingIdentitiesPage() {
  return (
    <SurfaceGuard surface="admin">
      <SendingIdentitiesScreen />
    </SurfaceGuard>
  );
}

