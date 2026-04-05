"use client";

import { useEffect, useMemo, useState } from "react";
import { HealthStatusBadge } from "@/components/observability/health-status-badge";
import { createObservabilityApi, type HealthRecord } from "@/features/observability/api/observability-api";
import { useApi } from "@/providers/api-provider";

export function SurfaceHealthBanner({ compact = false }: { compact?: boolean }) {
  const api = useApi();
  const observabilityApi = useMemo(() => createObservabilityApi(api), [api]);
  const [health, setHealth] = useState<HealthRecord | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const data = await observabilityApi.health();
        if (!cancelled) {
          setHealth(data);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Health endpoint unavailable");
        }
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [observabilityApi]);

  if (error) {
    return (
      <div style={{ border: "1px solid #f59e0b", background: "#fffbeb", color: "#92400e", borderRadius: 10, padding: 10 }}>
        Dependency health unavailable: {error}
      </div>
    );
  }

  return (
    <HealthStatusBadge
      status={health?.status}
      summary={health?.summary}
      checks={health?.checks}
      reasonCodes={health?.reasonCodes}
      reasons={health?.reasons}
      compact={compact}
    />
  );
}

