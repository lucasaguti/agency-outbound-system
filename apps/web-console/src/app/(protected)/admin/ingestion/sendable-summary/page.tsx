import { SurfaceGuard } from "@/components/auth/surface-guard";
import { SendableSummaryScreen } from "@/features/ingestion-sendable-summary/sendable-summary-screen";

export default function AdminIngestionSendableSummaryPage() {
  return (
    <SurfaceGuard surface="admin">
      <SendableSummaryScreen />
    </SurfaceGuard>
  );
}

