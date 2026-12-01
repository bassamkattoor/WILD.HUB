"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import AuthShell from "@/components/AuthShell";

export default function ResetPage() {
  const router = useRouter();
  const [p1, setP1] = useState(""); const [p2, setP2] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    if (p1.length < 8) return setErr("Use at least 8 characters.");
    if (p1 !== p2) return setErr("The two passwords don’t match.");
    setBusy(true);
    const { error } = await createClient().auth.updateUser({ password: p1 });
    setBusy(false);
    if (error) return setErr(error.message.includes("session") ? "This link has expired. Ask for a new one." : error.message);
    router.replace("/"); router.refresh();
  }
  return (
    <AuthShell title="Set your password" sub="Choose a password with at least 8 characters.">
      <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <label htmlFor="p1">New password</label>
        <input id="p1" type="password" autoComplete="new-password" value={p1} onChange={(e) => setP1(e.target.value)} />
        <label htmlFor="p2">Type it again</label>
        <input id="p2" type="password" autoComplete="new-password" value={p2} onChange={(e) => setP2(e.target.value)} />
        <button className="btn primary" disabled={busy}>{busy ? "Saving…" : "Save and open Hub"}</button>
        <div className="err" role="alert">{err}</div>
      </form>
    </AuthShell>
  );
}
