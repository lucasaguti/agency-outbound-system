import { SurfaceGuard } from "@/components/auth/surface-guard";
import { SurfaceHome } from "@/components/surfaces/surface-home";

export default function AdminSurfacePage() {
  return (
    <SurfaceGuard surface="admin">
      <SurfaceHome
        title="Admin Surface"
        description="Admin and operator tokens are authorized here under practical ops access."
        route="/admin"
        examples={[
          "Campaign governance and launch controls",
          "Identity readiness and policy views",
          "Cross-client administrative operations"
        ]}
      />
    </SurfaceGuard>
  );
}
