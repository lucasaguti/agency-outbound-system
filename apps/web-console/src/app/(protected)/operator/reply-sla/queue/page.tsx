import { SurfaceGuard } from "@/components/auth/surface-guard";
import { ReplyQueueScreen } from "@/features/operator/reply-queue/reply-queue-screen";

export default function OperatorReplySlaQueuePage() {
  return (
    <SurfaceGuard surface="operator">
      <ReplyQueueScreen />
    </SurfaceGuard>
  );
}

