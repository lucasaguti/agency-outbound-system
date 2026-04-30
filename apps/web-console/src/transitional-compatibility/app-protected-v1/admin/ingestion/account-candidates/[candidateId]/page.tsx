import { SurfaceGuard } from "@/components/auth/surface-guard";
import { AccountCandidateDetailScreen } from "@/features/ingestion-runs/account-candidate-detail-screen";

export default async function AdminAccountCandidateDetailPage({
  params
}: {
  params: Promise<{ candidateId: string }>;
}) {
  const { candidateId } = await params;
  return (
    <SurfaceGuard surface="admin">
      <AccountCandidateDetailScreen candidateId={candidateId} />
    </SurfaceGuard>
  );
}

