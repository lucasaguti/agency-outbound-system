"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { phase2Request, type UiState } from "../../_lib/phase2-api";

export default function NewCampaignPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [laneMode, setLaneMode] = useState("DUAL");
  const [state, setState] = useState<UiState>("READY");

  return (
    <section style={{ display: "grid", gap: 12, maxWidth: 720 }}>
      <h1 style={{ margin: 0 }}>Create Campaign Draft</h1>
      <label>
        Campaign name
        <input value={name} onChange={(event) => setName(event.target.value)} style={{ width: "100%" }} />
      </label>
      <label>
        Lane mode
        <select value={laneMode} onChange={(event) => setLaneMode(event.target.value)}>
          <option value="A">A</option>
          <option value="B">B</option>
          <option value="DUAL">DUAL</option>
        </select>
      </label>
      <button
        onClick={async () => {
          setState("SAVING");
          try {
            const created = await phase2Request<{ id: string }>("/campaigns", {
              method: "POST",
              body: JSON.stringify({ name, laneMode })
            });
            setState("SAVED");
            router.push(`/app/campaigns/${created.id}`);
          } catch {
            setState("VALIDATION_ERROR");
          }
        }}
        disabled={!name.trim() || state === "SAVING"}
      >
        Save draft
      </button>
      {state === "SAVING" && <p>Saving…</p>}
      {state === "VALIDATION_ERROR" && <p>Validation error. Please fix highlighted fields.</p>}
    </section>
  );
}

