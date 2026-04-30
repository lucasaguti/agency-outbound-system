import { SurfaceGuard } from "@/components/auth/surface-guard";
import { QualificationQueueScreen } from "@/features/qualification/qualification-queue-screen";

export default function OperatorQualificationPage() {
  return (
    <SurfaceGuard surface="operator">
      <QualificationQueueScreen basePath="/operator/qualification" />
    </SurfaceGuard>
  );
}

