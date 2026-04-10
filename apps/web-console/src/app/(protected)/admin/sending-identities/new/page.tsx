import { SurfaceGuard } from "@/components/auth/surface-guard";
import { SendingIdentityCreateScreen } from "@/features/admin/sending-identities/sending-identity-create-screen";

export default function AdminSendingIdentityCreatePage() {
  return (
    <SurfaceGuard surface="admin">
      <SendingIdentityCreateScreen />
    </SurfaceGuard>
  );
}

