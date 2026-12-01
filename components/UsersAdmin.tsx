"use client";
import { useFormState, useFormStatus } from "react-dom";
import { useState, useTransition } from "react";
import { inviteUser, resendReset, updateUser, type ActionResult } from "@/app/(hub)/users/actions";
import type { Profile } from "@/lib/types";
import { Head, Modal } from "./ui";

function Submit() { const { pending } = useFormStatus(); return <button className="btn primary" disabled={pending}>{pending ? "Sending…" : "Send invite"}</button>; }

export default function UsersAdmin({ users, meId }: { users: Profile[]; meId: string }) {
  const [open, setOpen] = useState(false);
  const [state, action] = useFormState<ActionResult | null, FormData>(inviteUser, null);
  const [msg, setMsg] = useState(""); const [pending, start] = useTransition();
  const run = (p: Promise<ActionResult>) => start(async () => { const r = await p; setMsg(r.message); });
  return (
    <>
      <Head title="Users" sub="Everyone who can sign in. Crew see only their own work, jobs and pay. Admins see everything.">
        <button className="btn primary" onClick={() => setOpen(true)}>Invite someone</button>
      </Head>
      {msg && <div className="banner" role="status">{msg}</div>}
      <div className="tablewrap"><table><thead><tr><th>Name</th><th>Email</th><th>Access</th><th>Status</th><th /></tr></thead><tbody>
        {users.map((u) => (
          <tr key={u.id} style={{ cursor: "default" }}>
            <td><b>{u.full_name}</b>{u.phone && <div className="m">{u.phone}</div>}</td>
            <td>{u.email}</td>
            <td><select aria-label="Access" value={u.role} disabled={pending || u.id === meId} onChange={(e) => run(updateUser(u.id, { role: e.target.value as "admin" | "crew" }))}><option value="crew">Crew</option><option value="admin">Admin</option></select></td>
            <td>{u.active ? <span className="pill ok">Active</span> : <span className="pill short">Blocked</span>}</td>
            <td><div className="rowbtns">
              {u.id !== meId && <button className="btn sm" disabled={pending} onClick={() => run(updateUser(u.id, { active: !u.active }))}>{u.active ? "Block" : "Unblock"}</button>}
              {u.email && <button className="btn sm ghost" disabled={pending} onClick={() => run(resendReset(u.email!))}>Send reset link</button>}
            </div></td>
          </tr>))}
      </tbody></table></div>
      {open && (
        <Modal small onClose={() => setOpen(false)}>
          <form className="form" action={action}>
            <h2>Invite someone<span className="dot">.</span></h2>
            <p className="sub" style={{ marginTop: -6 }}>They get an email with a link to set their own password. You never see or handle it.</p>
            <div className="field"><label htmlFor="i_name">Name</label><input id="i_name" name="full_name" required placeholder="e.g. Ridhun" /></div>
            <div className="field"><label htmlFor="i_email">Email</label><input id="i_email" name="email" type="email" required /></div>
            <div className="pair"><div className="field"><label htmlFor="i_phone">Phone</label><input id="i_phone" name="phone" type="tel" /></div>
              <div className="field"><label htmlFor="i_role">Access</label><select id="i_role" name="role" defaultValue="crew"><option value="crew">Crew: own work, jobs, pay</option><option value="admin">Admin: everything</option></select></div></div>
            <small className="hint">If they already have crew jobs or tasks under the same name, those are linked to their account automatically.</small>
            {state && <div className={"banner"} role="status">{state.message}</div>}
            <div className="actions"><span className="sp" /><button type="button" className="btn ghost" onClick={() => setOpen(false)}>Close</button><Submit /></div>
          </form>
        </Modal>)}
    </>
  );
}
