"use client";
import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import AuthShell from "@/components/AuthShell";

export default function ForgotPage() {
  const [email, setEmail] = useState(""); const [sent, setSent] = useState(false); const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    await createClient().auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/auth/callback?next=/reset` });
    setBusy(false); setSent(true); // same message whether or not the email exists
  }
  return (
    <AuthShell title="Reset password" sub="We’ll email you a link to set a new password.">
      {sent ? <p className="ok">If that email has a WILD Hub account, a reset link is on its way. Check your inbox and spam folder.</p> :
      <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <label htmlFor="email">Email</label>
        <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <button className="btn primary" disabled={busy}>{busy ? "Sending…" : "Send reset link"}</button>
      </form>}
      <div className="links"><Link href="/login">Back to sign in</Link></div>
    </AuthShell>
  );
}
