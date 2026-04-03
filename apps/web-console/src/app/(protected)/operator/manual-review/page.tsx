import { SurfaceGuard } from "@/components/auth/surface-guard";
import { ManualReviewQueueScreen } from "@/features/operator/manual-review/manual-review-queue-screen";

export default function OperatorManualReviewPage() {
  return (
    <SurfaceGuard surface="operator">
      <ManualReviewQueueScreen />
    </SurfaceGuard>
  );
}

