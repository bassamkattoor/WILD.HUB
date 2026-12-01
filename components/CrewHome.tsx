import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { fmtDate, inr, num, today } from "@/lib/format";
import { DateBox, Head } from "./ui";
import TaskButton from "./TaskButton";
import type { CrewJob, Profile, Task } from "@/lib/types";

export async function crewData(me: Profile) {
  const supabase = createClient();
  const [{ data: evs }, { data: jobs }, { data: tasks }, { data: duties }, { data: fill }] = await Promise.all([
    supabase.rpc("crew_events"), supabase.from("crew_jobs").select("*"), supabase.from("tasks").select("*").order("due"),
    supabase.from("run_sheet").select("*").eq("profile_id", me.id), supabase.rpc("opening_fill"),
  ]);
  const events = (evs || []) as { id: string; name: string; event_date: string | null; venue: string | null; status: string }[];
  const mine = ((jobs || []) as CrewJob[]).filter((j) => j.profile_id === me.id && j.kind === "assignment");
  const openings = ((jobs || []) as CrewJob[]).filter((j) => j.kind === "opening" && j.status === "Open");
  const filled: Record<string, number> = {}; ((fill || []) as { opening_id: string; filled: number }[]).forEach((f) => (filled[f.opening_id] = num(f.filled)));
  let earned = 0, paid = 0, upcoming = 0;
  mine.forEach((r) => { if (r.status === "Done") earned += num(r.pay); if (r.status === "Assigned") upcoming += num(r.pay); paid += num(r.paid); });
  return { events, mine, openings, filled, tasks: (tasks || []) as Task[], duties: (duties || []) as { id: string; event_id: string; at_time: string | null; item: string; area: string }[], pay: { earned, paid, pending: earned - paid, upcoming } };
}

export default async function CrewHome({ me }: { me: Profile }) {
  const d = await crewData(me);
  const ev = (id: string) => d.events.find((e) => e.id === id);
  const up = d.mine.filter((r) => r.status === "Assigned" && (ev(r.event_id)?.event_date || "9") >= today()).sort((a, b) => (ev(a.event_id)?.event_date || "").localeCompare(ev(b.event_id)?.event_date || ""));
  const open = d.tasks.filter((t) => t.status !== "Done");
  return (
    <>
      <p className="hello">Hi {me.full_name}</p>
      <Head title="My work" sub="Your upcoming events, duties and pay." />
      <div className="stats">
        <div className="stat"><div className="v">{up.length}</div><div className="l">Upcoming jobs</div></div>
        <div className="stat"><div className="v">{inr(d.pay.upcoming)}</div><div className="l">Pay for upcoming work</div></div>
        <div className="stat"><div className="v pos">{inr(d.pay.paid)}</div><div className="l">Paid to you</div></div>
        <div className="stat"><div className={"v " + (d.pay.pending > 0 ? "neg" : "")}>{inr(d.pay.pending)}</div><div className="l">Pending pay</div></div>
      </div>
      <div className="grid2">
        <div>
          <section className="panel"><h2>Upcoming work</h2>{up.length ? <ul className="list">{up.map((r) => { const e = ev(r.event_id); return <li key={r.id}><DateBox d={e?.event_date} /><div className="grow"><div className="t">{r.duty || "Crew"}</div><div className="m">{[e?.name, e?.venue].filter(Boolean).join(" · ")}{r.note ? " · " + r.note : ""}</div></div><b>{inr(r.pay)}</b></li>; })}</ul> : <p className="empty">Nothing booked yet. Check Jobs to apply.</p>}</section>
          <section className="panel"><h2>My duties on the run sheet</h2>{d.duties.length ? <ul className="list">{d.duties.map((r) => { const e = ev(r.event_id); return <li key={r.id}><DateBox d={e?.event_date} /><div className="grow"><div className="t">{r.at_time ? r.at_time.slice(0, 5) + " · " : ""}{r.item}</div><div className="m">{[e?.name, r.area].filter(Boolean).join(" · ")}</div></div></li>; })}</ul> : <p className="empty">No run sheet duties yet.</p>}</section>
        </div>
        <div>
          <section className="panel"><h2>My tasks</h2>{open.length ? <ul className="list">{open.map((t) => <li key={t.id}><div className="grow"><div className="t">{t.title}</div><div className="m">{t.due ? <span className={t.due < today() ? "overdue" : ""}>due {fmtDate(t.due)}</span> : "No due date"}</div></div><TaskButton id={t.id} status={t.status} /></li>)}</ul> : <p className="empty">No open tasks.</p>}</section>
          <section className="panel"><h2>Open jobs</h2>{d.openings.length ? <><p className="m">{d.openings.length} job{d.openings.length > 1 ? "s" : ""} you can apply for.</p><Link className="btn sm primary" href="/jobs" style={{ marginTop: 10 }}>See jobs</Link></> : <p className="empty">No open jobs right now.</p>}</section>
        </div>
      </div>
    </>
  );
}
