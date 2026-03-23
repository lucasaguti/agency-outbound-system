import { SurfaceGuard } from "@/components/auth/surface-guard";
import { OffersListScreen } from "@/features/admin/offers/offers-list-screen";

export default function AdminOffersPage() {
  return (
    <SurfaceGuard surface="admin">
      <OffersListScreen />
    </SurfaceGuard>
  );
}

