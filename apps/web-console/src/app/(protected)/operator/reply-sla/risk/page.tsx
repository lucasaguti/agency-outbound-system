import { SurfaceGuard } from "@/components/auth/surface-guard";
import { SlaAtRiskQueueScreen } from "@/features/operator/sla-at-risk/sla-at-risk-queue-screen";

export default function OperatorReplySlaRiskPage() {
  return (
    <SurfaceGuard surface="operator">
      <SlaAtRiskQueueScreen />
    </SurfaceGuard>
  );
}

