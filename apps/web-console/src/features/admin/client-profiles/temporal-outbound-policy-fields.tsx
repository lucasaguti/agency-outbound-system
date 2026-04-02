"use client";

const SEND_DAYS = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"] as const;

export type TemporalOutboundPolicyValues = {
  allowedSendDays: string[];
  allowedSendWindowStartLocal: string;
  allowedSendWindowEndLocal: string;
};

export function TemporalOutboundPolicyFields({
  value,
  onChange,
  disabled,
  error
}: {
  value: TemporalOutboundPolicyValues;
  onChange: (next: TemporalOutboundPolicyValues) => void;
  disabled?: boolean;
  error?: string | null;
}) {
  function toggleDay(day: string) {
    const exists = value.allowedSendDays.includes(day);
    const allowedSendDays = exists ? value.allowedSendDays.filter((item) => item !== day) : [...value.allowedSendDays, day];
    onChange({ ...value, allowedSendDays });
  }

  return (
    <fieldset style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 10, display: "grid", gap: 8 }}>
      <legend>Temporal outbound policy</legend>
      <small>Scheduling uses local-window semantics at runtime. Use HH:mm 24-hour values for window bounds.</small>

      <div style={{ display: "grid", gap: 6 }}>
        <strong>Allowed send days</strong>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {SEND_DAYS.map((day) => (
            <label key={day} style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
              <input
                type="checkbox"
                checked={value.allowedSendDays.includes(day)}
                onChange={() => toggleDay(day)}
                disabled={disabled}
              />
              {day}
            </label>
          ))}
        </div>
      </div>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <label>
          Local window start
          <br />
          <input
            type="time"
            value={value.allowedSendWindowStartLocal}
            onChange={(e) => onChange({ ...value, allowedSendWindowStartLocal: e.target.value })}
            disabled={disabled}
          />
        </label>
        <label>
          Local window end
          <br />
          <input
            type="time"
            value={value.allowedSendWindowEndLocal}
            onChange={(e) => onChange({ ...value, allowedSendWindowEndLocal: e.target.value })}
            disabled={disabled}
          />
        </label>
      </div>

      {error ? <small style={{ color: "#991b1b" }}>{error}</small> : null}
    </fieldset>
  );
}

