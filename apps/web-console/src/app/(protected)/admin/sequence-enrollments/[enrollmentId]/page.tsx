import { SurfaceGuard } from "@/components/auth/surface-guard";
import { SequenceEnrollmentDetailScreen } from "@/features/sequence-enrollments/sequence-enrollment-detail-screen";

export default async function AdminSequenceEnrollmentDetailPage({
  params
}: {
  params: Promise<{ enrollmentId: string }>;
}) {
  const { enrollmentId } = await params;
  return (
    <SurfaceGuard surface="admin">
      <SequenceEnrollmentDetailScreen enrollmentId={enrollmentId} basePath="/admin/sequence-enrollments" />
    </SurfaceGuard>
  );
}

