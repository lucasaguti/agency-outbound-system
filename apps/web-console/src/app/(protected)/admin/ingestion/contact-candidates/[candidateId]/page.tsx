import { SurfaceGuard } from "@/components/auth/surface-guard";
import { ContactCandidateDetailScreen } from "@/features/contact-discovery-runs/contact-candidate-detail-screen";

export default async function AdminContactCandidateDetailPage({
  params
}: {
  params: Promise<{ candidateId: string }>;
}) {
  const { candidateId } = await params;
  return (
    <SurfaceGuard surface="admin">
      <ContactCandidateDetailScreen candidateId={candidateId} />
    </SurfaceGuard>
  );
}

