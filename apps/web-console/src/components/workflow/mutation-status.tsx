"use client";

export function MutationStatus({
  error,
  notice,
  onRetry
}: {
  error: string | null;
  notice: string | null;
  onRetry?: () => void;
}) {
  return (
    <>
      {error ? (
        <div style={{ border: "1px solid #fecaca", borderRadius: 8, background: "#fef2f2", padding: 10 }}>
          <p style={{ marginTop: 0 }}>Error: {error}</p>
          {onRetry ? (
            <button type="button" onClick={onRetry}>
              Retry
            </button>
          ) : null}
        </div>
      ) : null}
      {notice ? (
        <div style={{ border: "1px solid #86efac", borderRadius: 8, background: "#f0fdf4", padding: 10 }}>{notice}</div>
      ) : null}
    </>
  );
}

