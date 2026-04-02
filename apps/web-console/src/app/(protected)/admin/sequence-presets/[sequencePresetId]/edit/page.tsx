import { SurfaceGuard } from "@/components/auth/surface-guard";
import { SequencePresetEditScreen } from "@/features/admin/sequence-presets/sequence-preset-edit-screen";

export default async function AdminSequencePresetEditPage({
  params
}: {
  params: Promise<{ sequencePresetId: string }>;
}) {
  const { sequencePresetId } = await params;

  return (
    <SurfaceGuard surface="admin">
      <SequencePresetEditScreen sequencePresetId={sequencePresetId} />
    </SurfaceGuard>
  );
}

