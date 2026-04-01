import { SurfaceGuard } from "@/components/auth/surface-guard";
import { ClientOnboardingScreen } from "@/features/admin/clients/client-onboarding-screen";

export default async function AdminClientOnboardingPage({ params }: { params: Promise<{ clientId: string }> }) {
  const { clientId } = await params;

  return (
    <SurfaceGuard surface="admin">
      <ClientOnboardingScreen clientId={clientId} />
    </SurfaceGuard>
  );
}

