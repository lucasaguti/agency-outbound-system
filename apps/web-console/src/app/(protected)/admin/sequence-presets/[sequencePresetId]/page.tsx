import { SurfaceGuard } from "@/components/auth/surface-guard";
import { SequencePresetDetailScreen } from "@/features/admin/sequence-presets/sequence-preset-detail-screen";

export default async function AdminSequencePresetDetailPage({
  params
}: {
  params: Promise<{ sequencePresetId: string }>;
}) {
  const { sequencePresetId } = await params;

  return (
    <SurfaceGuard surface="admin">
      <SequencePresetDetailScreen sequencePresetId={sequencePresetId} />
    </SurfaceGuard>
  );
}

