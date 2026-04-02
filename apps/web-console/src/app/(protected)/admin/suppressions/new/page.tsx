import { SurfaceGuard } from "@/components/auth/surface-guard";
import { SuppressionCreateScreen } from "@/features/suppressions/suppression-create-screen";

export default async function AdminSuppressionCreatePage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  return (
    <SurfaceGuard surface="admin">
      <SuppressionCreateScreen basePath="/admin/suppressions" searchParams={params} />
    </SurfaceGuard>
  );
}

