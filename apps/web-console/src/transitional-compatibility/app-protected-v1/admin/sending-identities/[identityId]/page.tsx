import { SurfaceGuard } from "@/components/auth/surface-guard";
import { SendingIdentityDetailScreen } from "@/features/admin/sending-identities/sending-identity-detail-screen";

export default async function AdminSendingIdentityDetailEntrypointPage({
  params
}: {
  params: Promise<{ identityId: string }>;
}) {
  const { identityId } = await params;

  return (
    <SurfaceGuard surface="admin">
      <SendingIdentityDetailScreen identityId={identityId} />
    </SurfaceGuard>
  );
}

