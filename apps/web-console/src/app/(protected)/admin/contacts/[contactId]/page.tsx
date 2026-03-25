import { SurfaceGuard } from "@/components/auth/surface-guard";
import { ContactDetailScreen } from "@/features/contacts/contact-detail-screen";

export default async function AdminContactDetailPage({ params }: { params: Promise<{ contactId: string }> }) {
  const { contactId } = await params;
  return (
    <SurfaceGuard surface="admin">
      <ContactDetailScreen contactId={contactId} accountBasePath="/admin/accounts" />
    </SurfaceGuard>
  );
}

