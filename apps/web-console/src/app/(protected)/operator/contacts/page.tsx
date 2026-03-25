import { SurfaceGuard } from "@/components/auth/surface-guard";
import { ContactsListScreen } from "@/features/contacts/contacts-list-screen";

export default function OperatorContactsPage() {
  return (
    <SurfaceGuard surface="operator">
      <ContactsListScreen basePath="/operator/contacts" />
    </SurfaceGuard>
  );
}

