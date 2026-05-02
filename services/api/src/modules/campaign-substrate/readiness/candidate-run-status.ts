import { SourceRunStatus } from "@repo/db";

const allowedTransitions: Record<SourceRunStatus, SourceRunStatus[]> = {
  [SourceRunStatus.QUEUED]: [SourceRunStatus.RUNNING, SourceRunStatus.FAILED],
  [SourceRunStatus.RUNNING]: [SourceRunStatus.SUCCEEDED, SourceRunStatus.FAILED, SourceRunStatus.PARTIAL],
  [SourceRunStatus.SUCCEEDED]: [],
  [SourceRunStatus.FAILED]: [],
  [SourceRunStatus.PARTIAL]: []
};

export function canTransitionSourceRunStatus(from: SourceRunStatus, to: SourceRunStatus): boolean {
  return allowedTransitions[from].includes(to);
}

export function resolveSourceRunStatus(params: {
  startedAt?: Date | null;
  completedAt?: Date | null;
  failed?: boolean;
  partial?: boolean;
}): SourceRunStatus {
  if (params.failed) return SourceRunStatus.FAILED;
  if (params.partial) return SourceRunStatus.PARTIAL;
  if (params.completedAt) return SourceRunStatus.SUCCEEDED;
  if (params.startedAt) return SourceRunStatus.RUNNING;
  return SourceRunStatus.QUEUED;
}

