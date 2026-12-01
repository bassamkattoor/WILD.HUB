import Link from "next/link";
import { getMe } from "@/lib/auth";
import { loadBudgetCtx } from "@/lib/data";
import { pendingFor, stockLevels } from "@/lib/budget";
import { fmtDate, inr, num, today } from "@/lib/format";
import { DateBox, Head } from "@/components/ui";
import CrewHome from "@/components/CrewHome";
import type { Enquiry, Task } from "@/lib/types";

export default async function Home() {
  const { supabase, me } = await getMe();
  if (me.role !== "admin") return <CrewHome me={me} />;
  const ctx = await loadBudgetCtx(supabase);
  const ym = today().slice(0, 7);
  const [{ data: money }, { data: leads }, { data: tasks }] = await Promise.all([
    supabase.from("money").select("type, amount").gte("entry_date", ym + "-01"),
    supabase.from("enquiries").select("*").eq("status", "New").order("received_at", { ascending: false }).limit(5),
    supabase.from("tasks").select("*").neq("status", "Done").order("due", { ascending: true, nullsFirst: false }).limit(6),
  ]);
  let inc = 0, exp = 0; (money || []).forEach((m: { type: string; amount: number }) => (m.type === "Income" ? (inc += num(m.amount)) : (exp += num(m.amount))));
  const owed = ctx.events.filter((e) => e.status !== "Cancelled" && pendingFor(e) > 0).sort((a, b) => (a.event_date || "").localeCompare(b.event_date || ""));
  const toCollect = owed.reduce((a, e) => a + pendingFor(e), 0);
  const up = ctx.events.filter((e) => (e.status === "Enquiry" || e.status === "Confirmed") && (!e.event_date || e.event_date >= today())).sort((a, b) => (a.event_date || "9").localeCompare(b.event_date || "9")).slice(0, 6);
  const st = stockLevels(ctx.items, ctx.moves, ctx.events, ctx.needs);
  const low = ctx.items.filter((i) => st[i.id] && st[i.id].available <= num(i.warn_at));
  const month = new Date().toLocaleDateString("en-IN", { month: "long" });
  const hr = new Date().getHours();
  return (
    <>
      <p className="hello">{hr < 12 ? "Good morning" : hr < 17 ? "Good afternoon" : "Good evening"}, {me.full_name} · {fmtDate(today())}</p>
      <Head title="Overview" sub="Where WILD stands today." />
      <div className="quickbar">
        <Link className="qa" href="/budgets"><i>+</i><b>Budgets</b><span>Quote an event</span></Link>
        <Link className="qa" href="/leads"><i>{(leads || []).length}</i><b>New leads</b><span>From the website</span></Link>
        <Link className="qa" href="/events"><i>●</i><b>Events</b><span>Confirm & track</span></Link>
        <Link className="qa" href="/crew"><i>✓</i><b>Crew</b><span>Jobs & pay</span></Link>
        <Link className="qa" href="/users"><i>+</i><b>Users</b><span>Invite your team</span></Link>
      </div>
      <div className="stats">
        <div className="stat"><div className="v">{inr(inc)}</div><div className="l">Income in {month}</div></div>
        <div className="stat"><div className="v">{inr(exp)}</div><div className="l">Expenses in {month}</div></div>
        <div className="stat"><div className={"v " + (inc - exp < 0 ? "neg" : "")}>{inr(inc - exp)}</div><div className="l">Profit in {month}</div></div>
        <div className="stat"><div className="v">{inr(toCollect)}</div><div className="l">Still to collect</div></div>
      </div>
      <div className="grid2">
        <div>
          <section className="panel"><h2>Coming up</h2>{up.length ? <ul className="list">{up.map((e) => <li key={e.id}><DateBox d={e.event_date} /><div className="grow"><Link href={`/budgets?open=${e.id}`} className="t" style={{ color: "inherit", textDecoration: "none" }}>{e.name}</Link><div className="m">{[e.client, e.venue].filter(Boolean).join(", ")}</div><div className="pills"><span className={"pill " + e.status}>{e.status}</span></div></div></li>)}</ul> : <p className="empty">No upcoming events.</p>}</section>
          <section className="panel"><h2>Payments to collect</h2>{owed.length ? <ul className="list">{owed.map((e) => <li key={e.id}><DateBox d={e.event_date} /><div className="grow"><Link href={`/budgets?open=${e.id}`} className="t" style={{ color: "inherit", textDecoration: "none" }}>{e.name}</Link><div className="m">{e.client}</div></div><b className="neg">{inr(pendingFor(e))}</b></li>)}</ul> : <p className="empty">Everyone has paid in full.</p>}</section>
        </div>
        <div>
          <section className="panel"><h2>New leads</h2>{(leads || []).length ? <ul className="list">{(leads as Enquiry[]).map((q) => <li key={q.id}><div className="grow"><Link href="/leads" className="t" style={{ color: "inherit", textDecoration: "none" }}>{q.name}{q.org ? " · " + q.org : ""}</Link><div className="m">{[q.event_type, q.event_date && fmtDate(q.event_date), q.city].filter(Boolean).join(" · ")}</div></div><span className="pill low">New</span></li>)}</ul> : <p className="empty">No new website enquiries.</p>}</section>
          <section className="panel"><h2>Low stock</h2>{low.length ? <ul className="list">{low.map((i) => <li key={i.id}><div className="grow"><div className="t">{i.name}</div><div className="m">{st[i.id].available} {i.unit} available</div></div></li>)}</ul> : <p className="empty">{ctx.items.length ? "Everything is above its warning level." : "No stock items yet."}</p>}</section>
          <section className="panel"><h2>Open tasks</h2>{(tasks || []).length ? <ul className="list">{(tasks as Task[]).map((t) => <li key={t.id}><div className="grow"><div className="t">{t.title}</div><div className="m">{t.assignee || "Anyone"}{t.due ? <>, <span className={t.due < today() ? "overdue" : ""}>due {fmtDate(t.due)}</span></> : null}</div></div><span className="pill">{t.status}</span></li>)}</ul> : <p className="empty">No open tasks.</p>}</section>
        </div>
      </div>
    </>
  );
}
