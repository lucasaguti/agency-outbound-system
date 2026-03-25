import { SurfaceGuard } from "@/components/auth/surface-guard";
import { AccountDetailScreen } from "@/features/accounts/account-detail-screen";

export default async function OperatorAccountDetailPage({ params }: { params: Promise<{ accountId: string }> }) {
  const { accountId } = await params;
  return (
    <SurfaceGuard surface="operator">
      <AccountDetailScreen accountId={accountId} contactsBasePath="/operator/contacts" />
    </SurfaceGuard>
  );
}

