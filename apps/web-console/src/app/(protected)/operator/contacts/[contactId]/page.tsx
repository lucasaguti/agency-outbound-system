import { SurfaceGuard } from "@/components/auth/surface-guard";
import { ContactDetailScreen } from "@/features/contacts/contact-detail-screen";

export default async function OperatorContactDetailPage({ params }: { params: Promise<{ contactId: string }> }) {
  const { contactId } = await params;
  return (
    <SurfaceGuard surface="operator">
      <ContactDetailScreen contactId={contactId} accountBasePath="/operator/accounts" />
    </SurfaceGuard>
  );
}

