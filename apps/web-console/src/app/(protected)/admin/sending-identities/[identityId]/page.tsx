import { SurfaceGuard } from "@/components/auth/surface-guard";

export default async function AdminSendingIdentityDetailEntrypointPage({
  params
}: {
  params: Promise<{ identityId: string }>;
}) {
  const { identityId } = await params;

  return (
    <SurfaceGuard surface="admin">
      <section style={{ display: "grid", gap: 10 }}>
        <h1 style={{ margin: 0 }}>Sending identity detail entrypoint</h1>
        <p style={{ margin: 0 }}>
          Detail-page content is intentionally deferred in this step. Use edit and list workflows for first-class CRUD operations.
        </p>
        <p style={{ margin: 0 }}>
          identityId: <code>{identityId}</code>
        </p>
      </section>
    </SurfaceGuard>
  );
}

