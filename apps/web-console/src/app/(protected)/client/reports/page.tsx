import { SurfaceGuard } from "@/components/auth/surface-guard";
import { ClientReportsListScreen } from "@/features/client/reports/reports-list-screen";

export default function ClientReportsPage() {
  return (
    <SurfaceGuard surface="client">
      <ClientReportsListScreen />
    </SurfaceGuard>
  );
}

