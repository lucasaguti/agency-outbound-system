import { SurfaceGuard } from "@/components/auth/surface-guard";
import { OfferDetailScreen } from "@/features/admin/offers/offer-detail-screen";

export default async function AdminOfferDetailPage({ params }: { params: Promise<{ offerId: string }> }) {
  const { offerId } = await params;

  return (
    <SurfaceGuard surface="admin">
      <OfferDetailScreen offerId={offerId} />
    </SurfaceGuard>
  );
}

