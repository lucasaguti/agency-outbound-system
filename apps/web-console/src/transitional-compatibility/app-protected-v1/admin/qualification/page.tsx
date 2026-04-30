import { SurfaceGuard } from "@/components/auth/surface-guard";
import { QualificationQueueScreen } from "@/features/qualification/qualification-queue-screen";

export default function AdminQualificationPage() {
  return (
    <SurfaceGuard surface="admin">
      <QualificationQueueScreen basePath="/admin/qualification" />
    </SurfaceGuard>
  );
}

