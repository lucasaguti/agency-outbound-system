import { SurfaceGuard } from "@/components/auth/surface-guard";
import { SendingIdentityEditScreen } from "@/features/admin/sending-identities/sending-identity-edit-screen";

export default async function AdminSendingIdentityEditPage({ params }: { params: Promise<{ identityId: string }> }) {
  const { identityId } = await params;

  return (
    <SurfaceGuard surface="admin">
      <SendingIdentityEditScreen identityId={identityId} />
    </SurfaceGuard>
  );
}

