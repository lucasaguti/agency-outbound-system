import { SurfaceGuard } from "@/components/auth/surface-guard";
import { ReplyQueueScreen } from "@/features/operator/reply-queue/reply-queue-screen";
import type { OperatorQueueSavedView } from "@/features/operator-queues/queue-view-model";

const SAVED_VIEWS: OperatorQueueSavedView[] = ["MINE", "UNASSIGNED", "OVERDUE", "TODAY", "HIGH_PRIORITY"];

export default async function OperatorReplySlaQueuePage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const requestedView = typeof params.view === "string" ? params.view : undefined;
  const initialSavedView = SAVED_VIEWS.includes(requestedView as OperatorQueueSavedView)
    ? (requestedView as OperatorQueueSavedView)
    : undefined;

  return (
    <SurfaceGuard surface="operator">
      <ReplyQueueScreen initialSavedView={initialSavedView} />
    </SurfaceGuard>
  );
}

