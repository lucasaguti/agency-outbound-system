import { SurfaceGuard } from "@/components/auth/surface-guard";
import { PlaybookEditScreen } from "@/features/admin/catalog/playbook-edit-screen";

export default async function AdminPlaybookEditPage({
  params
}: {
  params: Promise<{ playbookId: string }>;
}) {
  const { playbookId } = await params;

  return (
    <SurfaceGuard surface="admin">
      <PlaybookEditScreen playbookId={playbookId} />
    </SurfaceGuard>
  );
}

