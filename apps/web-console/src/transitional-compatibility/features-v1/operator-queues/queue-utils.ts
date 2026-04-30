export function formatRemaining(ms: number): string {
  const absMins = Math.floor(Math.abs(ms) / 60_000);
  const hours = Math.floor(absMins / 60);
  const mins = absMins % 60;
  const label = `${hours}h ${mins}m`;
  return ms <= 0 ? `OVERDUE ${label}` : label;
}

