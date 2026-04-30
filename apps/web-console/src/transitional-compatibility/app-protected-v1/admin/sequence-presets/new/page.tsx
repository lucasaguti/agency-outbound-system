import { SurfaceGuard } from "@/components/auth/surface-guard";
import { SequencePresetCreateScreen } from "@/features/admin/sequence-presets/sequence-preset-create-screen";

export default function AdminSequencePresetCreatePage() {
  return (
    <SurfaceGuard surface="admin">
      <SequencePresetCreateScreen />
    </SurfaceGuard>
  );
}

