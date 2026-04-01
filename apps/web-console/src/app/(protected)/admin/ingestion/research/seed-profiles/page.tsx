import { SurfaceGuard } from "@/components/auth/surface-guard";
import { SeedProfilesListScreen } from "@/features/ingestion-research/seed-profiles-list-screen";

export default function AdminResearchSeedProfilesPage() {
  return (
    <SurfaceGuard surface="admin">
      <SeedProfilesListScreen detailBasePath="/admin/ingestion/research/seed-profiles" />
    </SurfaceGuard>
  );
}

