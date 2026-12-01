"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

const MSG: Record<string, string> = { job_closed: "That job is no longer open.", already_applied: "You’ve already applied for this job.", "not allowed": "You can’t change that." };
export function ApplyButton({ id }: { id: string }) {
  const router = useRouter(); const [busy, setBusy] = useState(false); const [note, setNote] = useState(""); const [open, setOpen] = useState(false);
  if (!open) return <button className="btn sm primary" onClick={() => setOpen(true)}>Apply</button>;
  return (
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", width: "100%" }}>
      <input aria-label="Note for admin" placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} style={{ flex: 1, minWidth: 0, padding: "7px 9px", border: "1px solid var(--line)", borderRadius: 6, background: "var(--bg)" }} />
      <button className="btn sm primary" disabled={busy} onClick={async () => { setBusy(true); const { error } = await createClient().rpc("apply_for_job", { job_id: id, apply_note: note }); setBusy(false);
        if (error) alert(MSG[error.message] || "Couldn’t apply: " + error.message); router.refresh(); }}>{busy ? "Sending…" : "Send"}</button>
    </div>);
}
export function WithdrawButton({ id }: { id: string }) {
  const router = useRouter(); const [busy, setBusy] = useState(false);
  return <button className="btn sm" disabled={busy} onClick={async () => { setBusy(true); const { error } = await createClient().rpc("withdraw_application", { job_id: id }); setBusy(false); if (error) alert(MSG[error.message] || error.message); router.refresh(); }}>Withdraw</button>;
}
