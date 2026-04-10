import { SurfaceGuard } from "@/components/auth/surface-guard";
import { SendingIdentitySetupWizardScreen } from "@/features/admin/sending-identities/sending-identity-setup-wizard-screen";

export default async function AdminSendingIdentitySetupWizardPage({
  params
}: {
  params: Promise<{ identityId: string }>;
}) {
  const { identityId } = await params;

  return (
    <SurfaceGuard surface="admin">
      <SendingIdentitySetupWizardScreen identityId={identityId} />
    </SurfaceGuard>
  );
}

