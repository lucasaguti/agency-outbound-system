import { SurfaceGuard } from "@/components/auth/surface-guard";
import { SandboxSessionReviewScreen } from "@/features/admin/sandbox/sandbox-session-review-screen";

export default async function AdminSandboxSessionReviewPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;

  return (
    <SurfaceGuard surface="admin">
      <SandboxSessionReviewScreen sessionId={sessionId} />
    </SurfaceGuard>
  );
}

