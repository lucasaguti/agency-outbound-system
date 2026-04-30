import { SurfaceGuard } from "@/components/auth/surface-guard";
import { PlaybooksCatalogScreen } from "@/features/admin/catalog/playbooks-catalog-screen";

export default function AdminPlaybooksPage() {
  return (
    <SurfaceGuard surface="admin">
      <PlaybooksCatalogScreen />
    </SurfaceGuard>
  );
}

