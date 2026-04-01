import { SurfaceGuard } from "@/components/auth/surface-guard";
import { SeedProfileDetailScreen } from "@/features/ingestion-research/seed-profile-detail-screen";

export default async function OperatorSeedProfileDetailPage({ params }: { params: Promise<{ profileId: string }> }) {
  const { profileId } = await params;
  return (
    <SurfaceGuard surface="operator">
      <SeedProfileDetailScreen profileId={profileId} runBasePath="/operator/ingestion/research/runs" />
    </SurfaceGuard>
  );
}

