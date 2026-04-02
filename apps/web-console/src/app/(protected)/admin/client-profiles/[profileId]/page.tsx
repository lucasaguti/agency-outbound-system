import { SurfaceGuard } from "@/components/auth/surface-guard";
import { ClientProfileDetailScreen } from "@/features/admin/client-profiles/client-profile-detail-screen";

export default async function AdminClientProfileDetailPage({
  params
}: {
  params: Promise<{ profileId: string }>;
}) {
  const { profileId } = await params;

  return (
    <SurfaceGuard surface="admin">
      <ClientProfileDetailScreen profileId={profileId} />
    </SurfaceGuard>
  );
}

