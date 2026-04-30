import { SurfaceGuard } from "@/components/auth/surface-guard";
import { SequenceEnrollmentsListScreen } from "@/features/sequence-enrollments/sequence-enrollments-list-screen";

export default async function AdminSequenceEnrollmentsPage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  return (
    <SurfaceGuard surface="admin">
      <SequenceEnrollmentsListScreen basePath="/admin/sequence-enrollments" searchParams={params} />
    </SurfaceGuard>
  );
}

