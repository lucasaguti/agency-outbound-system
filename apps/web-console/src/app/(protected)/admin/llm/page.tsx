import { SurfaceGuard } from "@/components/auth/surface-guard";
import { LlmControlPlaneScreen } from "@/features/llm-control-plane/llm-control-plane-screen";

export default function AdminLlmControlPlanePage() {
  return (
    <SurfaceGuard surface="admin">
      <LlmControlPlaneScreen />
    </SurfaceGuard>
  );
}

