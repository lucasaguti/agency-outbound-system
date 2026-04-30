import { SurfaceGuard } from "@/components/auth/surface-guard";
import { AccountDetailScreen } from "@/features/accounts/account-detail-screen";

export default async function AdminAccountDetailPage({ params }: { params: Promise<{ accountId: string }> }) {
  const { accountId } = await params;
  return (
    <SurfaceGuard surface="admin">
      <AccountDetailScreen accountId={accountId} contactsBasePath="/admin/contacts" />
    </SurfaceGuard>
  );
}

