import { getMe } from "@/lib/auth";
import { crewData } from "@/components/CrewHome";
import { fmtDate, inr } from "@/lib/format";
import { Head } from "@/components/ui";
import { ApplyButton, WithdrawButton } from "@/components/JobActions";

export default async function JobsPage() {
  const { me } = await getMe();
  const d = await crewData(me);
  const ev = (id: string) => d.events.find((e) => e.id === id);
  return (
    <>
      <Head title="Jobs" sub="Open jobs at upcoming events. Apply and an admin will confirm you." />
      {d.openings.length ? <div className="leads">{d.openings.map((o) => { const e = ev(o.event_id); const a = d.mine.find((r) => r.opening_id === o.id); const full = (d.filled[o.id] || 0) >= o.slots;
        return <article className="lead" key={o.id}>
          <div className="lh"><div><div className="t">{o.duty}</div><div className="m">{e?.name}</div></div><b>{inr(o.pay)}</b></div>
          <dl><div><dt>Date</dt><dd>{fmtDate(e?.event_date)}</dd></div>{e?.venue && <div><dt>Venue</dt><dd>{e.venue}</dd></div>}<div><dt>Spots</dt><dd>{d.filled[o.id] || 0}/{o.slots} filled</dd></div>{o.note && <div><dt>Note</dt><dd>{o.note}</dd></div>}</dl>
          <div className="la">{a ? <><span className={"pill " + (a.status === "Assigned" || a.status === "Done" ? "ok" : a.status === "Declined" ? "short" : "low")}>{a.status === "Applied" ? "Applied, waiting" : a.status}</span>{a.status === "Applied" && <WithdrawButton id={a.id} />}</> : full ? <span className="pill">Full</span> : <ApplyButton id={o.id} />}</div>
        </article>; })}</div> : <p className="empty">No open jobs right now. You’ll see them here when an admin posts one.</p>}
    </>
  );
}
