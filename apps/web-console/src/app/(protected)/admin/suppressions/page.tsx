import { SurfaceGuard } from "@/components/auth/surface-guard";
import { SuppressionsListScreen } from "@/features/suppressions/suppressions-list-screen";

export default function AdminSuppressionsPage() {
  return (
    <SurfaceGuard surface="admin">
      <SuppressionsListScreen basePath="/admin/suppressions" createHref="/admin/suppressions/new" />
    </SurfaceGuard>
  );
}

