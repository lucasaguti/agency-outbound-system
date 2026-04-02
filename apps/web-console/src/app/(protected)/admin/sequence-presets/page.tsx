import { SurfaceGuard } from "@/components/auth/surface-guard";
import { SequencePresetsListScreen } from "@/features/admin/sequence-presets/sequence-presets-list-screen";

export default function AdminSequencePresetsPage() {
  return (
    <SurfaceGuard surface="admin">
      <SequencePresetsListScreen />
    </SurfaceGuard>
  );
}

