import { SurfaceGuard } from "@/components/auth/surface-guard";
import { HandoffLogScreen } from "@/features/client/handoffs/handoff-log-screen";

export default function ClientHandoffsPage() {
  return (
    <SurfaceGuard surface="client">
      <HandoffLogScreen />
    </SurfaceGuard>
  );
}

