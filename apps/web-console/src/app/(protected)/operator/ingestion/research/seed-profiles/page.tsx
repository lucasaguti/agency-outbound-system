import { SurfaceGuard } from "@/components/auth/surface-guard";
import { SeedProfilesListScreen } from "@/features/ingestion-research/seed-profiles-list-screen";

export default function OperatorResearchSeedProfilesPage() {
  return (
    <SurfaceGuard surface="operator">
      <SeedProfilesListScreen detailBasePath="/operator/ingestion/research/seed-profiles" />
    </SurfaceGuard>
  );
}

