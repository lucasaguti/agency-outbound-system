import { SurfaceGuard } from "@/components/auth/surface-guard";
import { OfferCreateScreen } from "@/features/admin/offers/offer-create-screen";

export default function AdminOfferCreatePage() {
  return (
    <SurfaceGuard surface="admin">
      <OfferCreateScreen />
    </SurfaceGuard>
  );
}

