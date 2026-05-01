"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { phase2Request, type UiState } from "../../_lib/phase2-api";

export default function NewCampaignPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [laneMode, setLaneMode] = useState<"A" | "B" | "DUAL">("DUAL");
  const [timezone, setTimezone] = useState("America/New_York");
  const [dispatchDays, setDispatchDays] = useState<string[]>(["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"]);
  const [dailyDispatchTarget, setDailyDispatchTarget] = useState(25);
  const [state, setState] = useState<UiState>("READY");

  function toggleDay(day: string) {
    setDispatchDays((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]));
  }

  return (
    <section style={{ display: "grid", gap: 12, maxWidth: 720 }}>
      <h1 style={{ margin: 0 }}>Create Campaign Workspace Draft</h1>
      <label>
        Campaign name
        <input value={name} onChange={(event) => setName(event.target.value)} style={{ width: "100%" }} />
      </label>
      <label>
        Lane mode
        <select value={laneMode} onChange={(event) => setLaneMode(event.target.value as "A" | "B" | "DUAL")}>
          <option value="A">A</option>
          <option value="B">B</option>
          <option value="DUAL">DUAL</option>
        </select>
      </label>
      <label>
        Timezone
        <input value={timezone} onChange={(event) => setTimezone(event.target.value)} style={{ width: "100%" }} />
      </label>
      <fieldset style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 10 }}>
        <legend>Dispatch days</legend>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          {["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"].map((day) => (
            <label key={day} style={{ display: "flex", gap: 4, alignItems: "center" }}>
              <input type="checkbox" checked={dispatchDays.includes(day)} onChange={() => toggleDay(day)} />
              {day}
            </label>
          ))}
        </div>
      </fieldset>
      <label>
        Daily dispatch target
        <input
          type="number"
          min={1}
          value={dailyDispatchTarget}
          onChange={(event) => setDailyDispatchTarget(Number(event.target.value || 0))}
        />
      </label>
      <button
        onClick={async () => {
          setState("SAVING");
          try {
            const created = await phase2Request<{ id: string }>("/campaigns", {
              method: "POST",
              body: JSON.stringify({
                name,
                laneMode,
                dispatchSchedule: {
                  timezone,
                  dispatchDays,
                  dailyDispatchTarget
                }
              })
            });
            setState("SAVED");
            router.push(`/app/campaigns/${created.id}`);
          } catch {
            setState("VALIDATION_ERROR");
          }
        }}
        disabled={!name.trim() || !timezone.trim() || dispatchDays.length === 0 || dailyDispatchTarget <= 0 || state === "SAVING"}
      >
        Save draft
      </button>
      {state === "SAVING" && <p>Saving…</p>}
      {state === "VALIDATION_ERROR" && <p>Validation error. Please fix highlighted fields.</p>}
    </section>
  );
}

