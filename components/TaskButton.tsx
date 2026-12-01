"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function TaskButton({ id, status }: { id: string; status: string }) {
  const router = useRouter(); const [busy, setBusy] = useState(false);
  if (status === "Done") return null;
  const next = status === "Doing" ? "Done" : "Doing";
  return <button className="btn sm" disabled={busy} onClick={async () => { setBusy(true); const { error } = await createClient().rpc("set_my_task_status", { task_id: id, new_status: next }); setBusy(false); if (error) alert("Couldn’t update: " + error.message); router.refresh(); }}>{next === "Done" ? "Done" : "Start"}</button>;
}
