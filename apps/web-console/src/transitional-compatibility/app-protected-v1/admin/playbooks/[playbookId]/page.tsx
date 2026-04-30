import { SurfaceGuard } from "@/components/auth/surface-guard";
import { PlaybookDetailScreen } from "@/features/admin/catalog/playbook-detail-screen";

export default async function AdminPlaybookDetailPage({ params }: { params: Promise<{ playbookId: string }> }) {
  const { playbookId } = await params;

  return (
    <SurfaceGuard surface="admin">
      <PlaybookDetailScreen playbookId={playbookId} />
    </SurfaceGuard>
  );
}

