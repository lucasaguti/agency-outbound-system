import { SurfaceGuard } from "@/components/auth/surface-guard";
import { ClientDetailScreen } from "@/features/admin/clients/client-detail-screen";

export default async function AdminClientDetailPage({ params }: { params: Promise<{ clientId: string }> }) {
  const { clientId } = await params;

  return (
    <SurfaceGuard surface="admin">
      <ClientDetailScreen clientId={clientId} />
    </SurfaceGuard>
  );
}

