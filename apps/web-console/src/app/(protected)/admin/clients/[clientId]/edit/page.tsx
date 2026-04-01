import { SurfaceGuard } from "@/components/auth/surface-guard";
import { ClientEditScreen } from "@/features/admin/clients/client-edit-screen";

export default async function AdminClientEditPage({ params }: { params: Promise<{ clientId: string }> }) {
  const { clientId } = await params;

  return (
    <SurfaceGuard surface="admin">
      <ClientEditScreen clientId={clientId} />
    </SurfaceGuard>
  );
}

