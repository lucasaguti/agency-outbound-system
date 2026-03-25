import { SurfaceGuard } from "@/components/auth/surface-guard";
import { ContactsListScreen } from "@/features/contacts/contacts-list-screen";

export default function AdminContactsPage() {
  return (
    <SurfaceGuard surface="admin">
      <ContactsListScreen basePath="/admin/contacts" />
    </SurfaceGuard>
  );
}

