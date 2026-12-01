"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { fmtDate, inr, num, today } from "@/lib/format";
import type { CrewJob } from "@/lib/types";
import { DateBox, Head, Modal } from "./ui";

type Ev = { id: string; name: string; event_date: string | null; status: string };
type Person = { id: string; full_name: string };

export default function CrewAdmin({ jobs, events, people }: { jobs: CrewJob[]; events: Ev[]; people: Person[] }) {
  const router = useRouter(); const sb = createClient();
  const [form, setForm] = useState<null | "job" | "assign">(null); const [err, setErr] = useState("");
  const ev = (id: string) => events.find((e) => e.id === id);
  const apps = jobs.filter((j) => j.status === "Applied");
  const open = jobs.filter((j) => j.kind === "opening" && j.status === "Open");
  const filled = (o: CrewJob) => jobs.filter((j) => j.opening_id === o.id && (j.status === "Assigned" || j.status === "Done")).length;
  const work = jobs.filter((j) => j.kind === "assignment" && (j.status === "Assigned" || j.status === "Done")).sort((a, b) => (ev(b.event_id)?.event_date || "").localeCompare(ev(a.event_id)?.event_date || ""));
  const names = [...new Set(jobs.filter((j) => j.kind === "assignment" && j.person).map((j) => j.person!))].sort();
  const payOf = (n: string) => { let earned = 0, paid = 0, upcoming = 0; jobs.filter((j) => j.kind === "assignment" && j.person === n).forEach((r) => { if (r.status === "Done") earned += num(r.pay); if (r.status === "Assigned") upcoming += num(r.pay); paid += num(r.paid); }); return { earned, paid, pending: earned - paid, upcoming }; };
  const act = async (p: PromiseLike<{ error: { message: string } | null }>) => { const { error } = await p; if (error) setErr(error.message); router.refresh(); };
  async function markPaid(r: CrewJob) {
    const owe = num(r.pay) - num(r.paid); if (owe <= 0) return;
    await act(sb.from("crew_jobs").update({ status: "Done", paid: num(r.pay), paid_on: today() }).eq("id", r.id));
    await act(sb.from("money").insert({ type: "Expense", entry_date: today(), amount: owe, category: "Crew payment", party: r.person, event_id: r.event_id, note: r.duty || "" }));
  }
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); const fd = new FormData(e.currentTarget); const g = (k: string) => String(fd.get(k) || "").trim();
    if (!g("event_id")) return setErr("Choose an event.");
    if (form === "job") await act(sb.from("crew_jobs").insert({ kind: "opening", event_id: g("event_id"), duty: g("duty"), pay: num(g("pay")), slots: Math.max(1, num(g("slots")) || 1), status: "Open", note: g("note") }));
    else { const p = people.find((x) => x.id === g("profile_id")); if (!p) return setErr("Choose a person.");
      await act(sb.from("crew_jobs").insert({ kind: "assignment", event_id: g("event_id"), duty: g("duty"), pay: num(g("pay")), profile_id: p.id, person: p.full_name, status: "Assigned", note: g("note") })); }
    setForm(null);
  }
  const upcomingEvents = events.filter((e) => e.status !== "Cancelled").sort((a, b) => (a.event_date || "").localeCompare(b.event_date || ""));
  return (
    <>
      <Head title="Crew" sub="Post jobs, approve who applies, and track what each person has earned and been paid.">
        <button className="btn" onClick={() => setForm("assign")}>Assign directly</button><button className="btn primary" onClick={() => setForm("job")}>Post a job</button>
      </Head>
      {err && <div className="banner" role="alert">{err}</div>}
      <section className="panel"><h2>Applications waiting</h2>{apps.length ? <ul className="list">{apps.map((a) => <li key={a.id}><DateBox d={ev(a.event_id)?.event_date} /><div className="grow"><div className="t">{a.person} → {a.duty}</div><div className="m">{ev(a.event_id)?.name} · {inr(a.pay)}{a.note ? ` · “${a.note}”` : ""}</div></div>
        <div className="rowbtns"><button className="btn sm primary" onClick={() => act(sb.from("crew_jobs").update({ status: "Assigned" }).eq("id", a.id))}>Approve</button><button className="btn sm" onClick={() => act(sb.from("crew_jobs").update({ status: "Declined" }).eq("id", a.id))}>Decline</button></div></li>)}</ul> : <p className="empty">No one is waiting for approval.</p>}</section>
      <section className="panel"><h2>Open jobs</h2>{open.length ? <ul className="list">{open.map((o) => <li key={o.id}><DateBox d={ev(o.event_id)?.event_date} /><div className="grow"><div className="t">{o.duty}</div><div className="m">{ev(o.event_id)?.name} · {inr(o.pay)} each{o.note ? " · " + o.note : ""}</div></div>
        <span className={"pill " + (filled(o) >= o.slots ? "ok" : "low")}>{filled(o)}/{o.slots} filled</span><button className="btn sm" onClick={() => act(sb.from("crew_jobs").update({ status: "Closed" }).eq("id", o.id))}>Close</button></li>)}</ul> : <p className="empty">No open jobs. Post one and your crew can apply from their login.</p>}</section>
      <h2 style={{ marginTop: 26 }}>Pay by person</h2>
      {names.length ? <div className="tablewrap" style={{ marginBottom: 26 }}><table><thead><tr><th>Person</th><th className="n">Upcoming</th><th className="n">Earned</th><th className="n">Paid</th><th className="n">Pending</th></tr></thead><tbody>
        {names.map((n) => { const p = payOf(n); return <tr key={n} style={{ cursor: "default" }}><td><b>{n}</b></td><td className="n">{inr(p.upcoming)}</td><td className="n">{inr(p.earned)}</td><td className="n pos">{inr(p.paid)}</td><td className={"n " + (p.pending > 0 ? "neg" : "")}>{inr(p.pending)}</td></tr>; })}</tbody></table></div> : <p className="empty">Pay shows here once crew are assigned.</p>}
      <h2>Assignments</h2>
      {work.length ? <div className="tablewrap"><table><thead><tr><th>Date</th><th>Event</th><th>Person</th><th>Duty</th><th className="n">Pay</th><th className="n">Paid</th><th>Status</th><th /></tr></thead><tbody>
        {work.map((r) => <tr key={r.id} style={{ cursor: "default" }}><td>{fmtDate(ev(r.event_id)?.event_date)}</td><td>{ev(r.event_id)?.name}</td><td><b>{r.person}</b>{!r.profile_id && <div className="m">No login yet</div>}</td><td>{r.duty}</td><td className="n">{inr(r.pay)}</td><td className="n">{num(r.paid) ? inr(r.paid) : ""}</td>
          <td><span className={"pill " + (r.status === "Done" ? "Done" : "Confirmed")}>{r.status}</span></td>
          <td><div className="rowbtns">{r.status === "Assigned" && <button className="btn sm" onClick={() => act(sb.from("crew_jobs").update({ status: "Done" }).eq("id", r.id))}>Mark done</button>}{num(r.pay) - num(r.paid) > 0 && <button className="btn sm" onClick={() => markPaid(r)}>Mark paid</button>}</div></td></tr>)}
      </tbody></table></div> : <p className="empty">No assignments yet.</p>}
      {form && (
        <Modal small onClose={() => setForm(null)}>
          <form className="form" onSubmit={submit}>
            <h2>{form === "job" ? "Post a job for crew" : "Assign crew"}<span className="dot">.</span></h2>
            <div className="field"><label htmlFor="c_ev">Event</label><select id="c_ev" name="event_id" defaultValue=""><option value="">Choose event</option>{upcomingEvents.map((e) => <option key={e.id} value={e.id}>{e.name} ({fmtDate(e.event_date)})</option>)}</select></div>
            {form === "assign" && <div className="field"><label htmlFor="c_p">Person</label><select id="c_p" name="profile_id" defaultValue=""><option value="">Choose person</option>{people.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}</select></div>}
            <div className="pair"><div className="field"><label htmlFor="c_duty">Duty</label><input id="c_duty" name="duty" placeholder="e.g. Welcome roses" required /></div>
              <div className="field"><label htmlFor="c_pay">Pay {form === "job" ? "per person " : ""}(₹)</label><input id="c_pay" name="pay" type="number" min={0} required /></div></div>
            {form === "job" && <div className="field"><label htmlFor="c_slots">People needed</label><input id="c_slots" name="slots" type="number" min={1} defaultValue={1} /></div>}
            <div className="field"><label htmlFor="c_note">Note for crew</label><input id="c_note" name="note" placeholder="Report time, dress code…" /></div>
            <div className="actions"><span className="sp" /><button type="button" className="btn ghost" onClick={() => setForm(null)}>Cancel</button><button className="btn primary">{form === "job" ? "Post job" : "Assign"}</button></div>
          </form>
        </Modal>)}
    </>
  );
}
