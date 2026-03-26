import { SurfaceGuard } from "@/components/auth/surface-guard";
import { AccountCandidateDetailScreen } from "@/features/ingestion-runs/account-candidate-detail-screen";

export default async function OperatorAccountCandidateDetailPage({
  params
}: {
  params: Promise<{ candidateId: string }>;
}) {
  const { candidateId } = await params;
  return (
    <SurfaceGuard surface="operator">
      <AccountCandidateDetailScreen candidateId={candidateId} />
    </SurfaceGuard>
  );
}

