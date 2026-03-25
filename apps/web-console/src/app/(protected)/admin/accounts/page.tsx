import { SurfaceGuard } from "@/components/auth/surface-guard";
import { AccountsListScreen } from "@/features/accounts/accounts-list-screen";

export default function AdminAccountsPage() {
  return (
    <SurfaceGuard surface="admin">
      <AccountsListScreen basePath="/admin/accounts" />
    </SurfaceGuard>
  );
}

