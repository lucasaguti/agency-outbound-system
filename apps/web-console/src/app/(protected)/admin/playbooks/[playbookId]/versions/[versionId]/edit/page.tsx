import { SurfaceGuard } from "@/components/auth/surface-guard";
import { PlaybookVersionEditScreen } from "@/features/admin/catalog/playbook-version-edit-screen";

export default async function AdminPlaybookVersionEditPage({
  params
}: {
  params: Promise<{ playbookId: string; versionId: string }>;
}) {
  const { playbookId, versionId } = await params;

  return (
    <SurfaceGuard surface="admin">
      <PlaybookVersionEditScreen playbookId={playbookId} versionId={versionId} />
    </SurfaceGuard>
  );
}

