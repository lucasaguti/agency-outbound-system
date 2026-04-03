import { SurfaceGuard } from "@/components/auth/surface-guard";
import { HandoffQueueScreen } from "@/features/operator/handoffs/handoff-queue-screen";

export default function OperatorHandoffsPage() {
  return (
    <SurfaceGuard surface="operator">
      <HandoffQueueScreen />
    </SurfaceGuard>
  );
}

