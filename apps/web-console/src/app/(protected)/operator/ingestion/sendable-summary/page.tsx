import { SurfaceGuard } from "@/components/auth/surface-guard";
import { SendableSummaryScreen } from "@/features/ingestion-sendable-summary/sendable-summary-screen";

export default function OperatorIngestionSendableSummaryPage() {
  return (
    <SurfaceGuard surface="operator">
      <SendableSummaryScreen />
    </SurfaceGuard>
  );
}

