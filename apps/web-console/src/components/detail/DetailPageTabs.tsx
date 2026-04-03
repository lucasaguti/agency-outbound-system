"use client";

export function DetailPageTabs({
  tabs,
  active,
  onChange
}: {
  tabs: Array<{ key: string; label: string }>;
  active: string;
  onChange: (key: string) => void;
}) {
  return (
    <nav style={{ display: "flex", gap: 8, flexWrap: "wrap" }} aria-label="Detail page sections">
      {tabs.map((tab) => {
        const selected = tab.key === active;
        return (
          <button
            key={tab.key}
            type="button"
            onClick={() => onChange(tab.key)}
            style={{
              border: `1px solid ${selected ? "#3b82f6" : "#d1d5db"}`,
              background: selected ? "#eff6ff" : "#ffffff",
              color: selected ? "#1d4ed8" : "#111827",
              borderRadius: 999,
              padding: "4px 10px",
              cursor: "pointer"
            }}
          >
            {tab.label}
          </button>
        );
      })}
    </nav>
  );
}

