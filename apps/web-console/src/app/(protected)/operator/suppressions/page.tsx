import { SurfaceGuard } from "@/components/auth/surface-guard";
import { SuppressionsListScreen } from "@/features/suppressions/suppressions-list-screen";

export default function OperatorSuppressionsPage() {
  return (
    <SurfaceGuard surface="operator">
      <SuppressionsListScreen basePath="/operator/suppressions" readOnly />
    </SurfaceGuard>
  );
}

