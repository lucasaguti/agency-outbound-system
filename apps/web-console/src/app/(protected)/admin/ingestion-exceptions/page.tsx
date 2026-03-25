import { SurfaceGuard } from "@/components/auth/surface-guard";
import { LlmExceptionQueueScreen } from "@/features/ingestion-llm-assist/llm-exception-queue-screen";

export default function AdminIngestionExceptionsPage() {
  return (
    <SurfaceGuard surface="admin">
      <LlmExceptionQueueScreen basePath="/admin/ingestion-exceptions" />
    </SurfaceGuard>
  );
}

