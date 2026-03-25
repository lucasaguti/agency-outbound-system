import { SurfaceGuard } from "@/components/auth/surface-guard";
import { LlmExceptionQueueScreen } from "@/features/ingestion-llm-assist/llm-exception-queue-screen";

export default function OperatorIngestionExceptionsPage() {
  return (
    <SurfaceGuard surface="operator">
      <LlmExceptionQueueScreen basePath="/operator/ingestion-exceptions" />
    </SurfaceGuard>
  );
}

