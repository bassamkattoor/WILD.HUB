import { getMe } from "@/lib/auth";
import { crewData } from "@/components/CrewHome";
import { fmtDate, inr, num } from "@/lib/format";
import { Head } from "@/components/ui";

export default async function PayPage() {
  const { me } = await getMe();
  const d = await crewData(me);
  const ev = (id: string) => d.events.find((e) => e.id === id);
  const rows = d.mine.filter((r) => r.status === "Assigned" || r.status === "Done").sort((a, b) => (ev(b.event_id)?.event_date || "").localeCompare(ev(a.event_id)?.event_date || ""));
  return (
    <>
      <Head title="My pay" sub="What you’ve earned, what’s been paid and what’s still due." />
      <div className="stats">
        <div className="stat"><div className="v">{inr(d.pay.earned)}</div><div className="l">Earned (work done)</div></div>
        <div className="stat"><div className="v pos">{inr(d.pay.paid)}</div><div className="l">Paid to you</div></div>
        <div className="stat"><div className={"v " + (d.pay.pending > 0 ? "neg" : "")}>{inr(d.pay.pending)}</div><div className="l">Pending pay</div></div>
        <div className="stat"><div className="v">{inr(d.pay.upcoming)}</div><div className="l">Upcoming work</div></div>
      </div>
      {rows.length ? <div className="tablewrap"><table><thead><tr><th>Date</th><th>Event</th><th>Duty</th><th className="n">Pay</th><th className="n">Paid</th><th>Status</th></tr></thead><tbody>
        {rows.map((r) => { const due = num(r.pay) - num(r.paid); return <tr key={r.id}><td>{fmtDate(ev(r.event_id)?.event_date)}</td><td>{ev(r.event_id)?.name}</td><td>{r.duty}</td><td className="n">{inr(r.pay)}</td><td className="n">{num(r.paid) ? inr(r.paid) : ""}</td>
          <td>{r.status === "Assigned" ? <span className="pill">Upcoming</span> : due > 0 ? <span className="pill low">{inr(due)} due</span> : <span className="pill ok">Paid</span>}</td></tr>; })}
      </tbody></table></div> : <p className="empty">No work yet. Apply for jobs to get started.</p>}
    </>
  );
}
