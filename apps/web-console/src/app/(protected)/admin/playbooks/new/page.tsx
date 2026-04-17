import { SurfaceGuard } from "@/components/auth/surface-guard";
import { PlaybookCreateScreen } from "@/features/admin/catalog/playbook-create-screen";

export default function AdminPlaybookCreatePage() {
  return (
    <SurfaceGuard surface="admin">
      <PlaybookCreateScreen />
    </SurfaceGuard>
  );
}

