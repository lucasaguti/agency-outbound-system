import { SurfaceGuard } from "@/components/auth/surface-guard";
import { SurfaceHome } from "@/components/surfaces/surface-home";

export default function ClientSurfacePage() {
  return (
    <SurfaceGuard surface="client">
      <SurfaceHome
        title="Client Surface"
        description="Client tokens are isolated to client portal workflows."
        route="/client"
        examples={[
          "Weekly reporting and evidence review",
          "Client-visibility handoff timeline",
          "Pilot closeout and next-cycle approvals"
        ]}
      />
    </SurfaceGuard>
  );
}
