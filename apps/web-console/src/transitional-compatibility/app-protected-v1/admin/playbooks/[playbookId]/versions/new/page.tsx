import { SurfaceGuard } from "@/components/auth/surface-guard";
import { PlaybookVersionCreateScreen } from "@/features/admin/catalog/playbook-version-create-screen";

export default async function AdminPlaybookVersionCreatePage({
  params
}: {
  params: Promise<{ playbookId: string }>;
}) {
  const { playbookId } = await params;

  return (
    <SurfaceGuard surface="admin">
      <PlaybookVersionCreateScreen playbookId={playbookId} />
    </SurfaceGuard>
  );
}

