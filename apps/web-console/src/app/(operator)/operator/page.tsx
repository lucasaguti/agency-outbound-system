import { SurfaceGuard } from "@/components/auth/surface-guard";
import { SurfaceHome } from "@/components/surfaces/surface-home";

export default function OperatorSurfacePage() {
  return (
    <SurfaceGuard surface="operator">
      <SurfaceHome
        title="Operator Surface"
        description="Operator tokens can run queue, takeover, and handoff workflows in one consolidated app."
        route="/operator"
        examples={[
          "Reply queue and manual response actions",
          "Thread takeover and lifecycle tracking",
          "Handoff logging and operator evidence workflows"
        ]}
      />
    </SurfaceGuard>
  );
}
