import { SurfaceGuard } from "@/components/auth/surface-guard";
import { ClientProfileCreateScreen } from "@/features/admin/client-profiles/client-profile-create-screen";

export default async function AdminClientProfileCreatePage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const clientId = typeof params.clientId === "string" ? params.clientId : undefined;

  return (
    <SurfaceGuard surface="admin">
      <ClientProfileCreateScreen clientId={clientId} />
    </SurfaceGuard>
  );
}

