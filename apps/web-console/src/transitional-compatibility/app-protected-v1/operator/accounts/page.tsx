import { SurfaceGuard } from "@/components/auth/surface-guard";
import { AccountsListScreen } from "@/features/accounts/accounts-list-screen";

export default function OperatorAccountsPage() {
  return (
    <SurfaceGuard surface="operator">
      <AccountsListScreen basePath="/operator/accounts" />
    </SurfaceGuard>
  );
}

