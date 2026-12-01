"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { hasBudget, pendingFor, stockCheck } from "@/lib/budget";
import { inr, today } from "@/lib/format";
import type { EventRow } from "@/lib/types";
import type { BudgetCtx } from "@/lib/data";
import BudgetEditor, { type Draft } from "./BudgetEditor";
import { copyDraft } from "./BudgetsBoard";
import { DateBox, Head } from "./ui";

const FILTERS = ["Upcoming", "Enquiry", "Confirmed", "Done", "Cancelled", "All"] as const;

export default function EventsList({ ctx }: { ctx: BudgetCtx }) {
  const router = useRouter();
  const [f, setF] = useState<(typeof FILTERS)[number]>("Upcoming");
  const [draft, setDraft] = useState<Draft | null>(null);
  let list = [...ctx.events];
  if (f === "Upcoming") list = list.filter((e) => e.status === "Enquiry" || e.status === "Confirmed"); else if (f !== "All") list = list.filter((e) => e.status === f);
  list.sort((a, b) => (a.event_date || "9").localeCompare(b.event_date || "9")); if (f === "Done" || f === "All") list.reverse();
  const stockCtx = { items: ctx.items, moves: ctx.moves, events: ctx.events, needs: ctx.needs };
  const ready = (e: EventRow) => { if (e.status === "Done" || e.status === "Cancelled") return null; const c = stockCheck(e, stockCtx); if (!c.short.length && !c.ok.length) return null;
    return c.short.length ? <span className="pill short">Short: {c.short.map((x) => `${x.name} ${x.short}`).join(", ")}</span> : <span className="pill ok">Stock ready</span>; };
  async function markDone(e: EventRow) { await createClient().from("events").update({ status: "Done" }).eq("id", e.id); router.refresh(); }
  return (
    <>
      <Head title="Events" sub="Every enquiry and booking. Confirming runs a stock check and adds the checklist.">
        <button className="btn primary" onClick={() => setDraft({})}>New budget</button>
      </Head>
      <div className="chips">{FILTERS.map((c) => <button key={c} className="chip" aria-pressed={c === f} onClick={() => setF(c)}>{c}</button>)}</div>
      {list.length ? <section className="panel"><ul className="list">{list.map((e) => { const p = pendingFor(e); return (
        <li key={e.id}><DateBox d={e.event_date} />
          <div className="grow"><div className="t">{e.name}</div><div className="m">{[e.client, e.venue, e.lead && "Lead: " + e.lead].filter(Boolean).join(", ")}</div>
            <div className="pills"><span className={"pill " + e.status}>{e.status}</span>{ready(e)}{p > 0 && <span className="pill low">{inr(p)} to collect</span>}</div></div>
          <div className="rowbtns">
            <button className="btn sm" onClick={() => setDraft(e)}>{hasBudget(e) ? "Budget" : "Add budget"}</button>
            {hasBudget(e) && <button className="btn sm" onClick={() => setDraft(copyDraft(e))}>Copy</button>}
            {e.status === "Enquiry" && <button className="btn sm" onClick={() => setDraft({ ...e, status: "Confirmed" })}>Confirm</button>}
            {e.status === "Confirmed" && e.event_date && e.event_date <= today() && <button className="btn sm" onClick={() => markDone(e)}>Mark done</button>}
          </div></li>); })}</ul></section> : <p className="empty">No {f === "All" ? "" : f.toLowerCase() + " "}events.</p>}
      {draft && <BudgetEditor draft={draft} ctx={ctx} onClose={() => setDraft(null)} onSaved={() => router.refresh()} />}
    </>
  );
}
