import { SurfaceGuard } from "@/components/auth/surface-guard";
import { ClientProfileEditScreen } from "@/features/admin/client-profiles/client-profile-edit-screen";

export default async function AdminClientProfileEditPage({
  params
}: {
  params: Promise<{ profileId: string }>;
}) {
  const { profileId } = await params;

  return (
    <SurfaceGuard surface="admin">
      <ClientProfileEditScreen profileId={profileId} />
    </SurfaceGuard>
  );
}

