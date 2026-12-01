import { getMe } from "@/lib/auth";
import { crewData } from "@/components/CrewHome";
import { fmtDate, today } from "@/lib/format";
import { Head } from "@/components/ui";
import TaskButton from "@/components/TaskButton";

export default async function TasksPage() {
  const { me } = await getMe();
  const d = await crewData(me);
  const cols = ["To do", "Doing", "Done"] as const;
  return (
    <>
      <Head title="My tasks" sub="Tasks an admin has given you. Tap to move them along." />
      <div className="board">{cols.map((st) => { const ts = d.tasks.filter((t) => t.status === st); return (
        <div className="col" key={st}><h3><span>{st}</span><span style={{ color: "var(--muted)" }}>{ts.length}</span></h3>
          {ts.length ? ts.map((t) => <div className="task" key={t.id}><div className="t">{t.title}</div><div className="m">{t.due ? <span className={t.due < today() && st !== "Done" ? "overdue" : ""}>{fmtDate(t.due)}</span> : "No due date"}</div>{t.note && <div className="m">{t.note}</div>}<div className="row"><span /><TaskButton id={t.id} status={t.status} /></div></div>) : <p className="empty" style={{ padding: 4 }}>Nothing here.</p>}
        </div>); })}</div>
    </>
  );
}
