"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { budgetCalc, hasBudget, lineAmt, quoteText, reminderText } from "@/lib/budget";
import { inr, num, waLink } from "@/lib/format";
import type { EventRow } from "@/lib/types";
import type { BudgetCtx } from "@/lib/data";
import BudgetEditor, { type Draft } from "./BudgetEditor";
import { PrintChooser } from "./Printing";
import { Head } from "./ui";

export const copyDraft = (src: EventRow): Draft => ({ name: src.name, client: src.client, client_phone: src.client_phone, venue: src.venue, status: "Enquiry", lead: src.lead, notes: src.notes,
  budget_lines: (src.budget_lines || []).map((l) => ({ ...l, id: undefined, event_id: undefined })), discount: 0, advance: 0, paid: 0, copiedFrom: src });

function Sheet({ e, onOpen, onPrint, onCopy }: { e: EventRow; onOpen: () => void; onPrint: () => void; onCopy: () => void }) {
  const c = budgetCalc(e);
  const d = e.event_date ? new Date(e.event_date + "T00:00").toLocaleDateString("en-IN", { day: "2-digit", month: "2-digit", year: "numeric" }) : "No date";
  const Row = ({ l, v, cls = "" }: { l: React.ReactNode; v: React.ReactNode; cls?: string }) => <div className={"sr " + cls}><span>{l}</span><span>{v}</span></div>;
  return (
    <article className="sheet" tabIndex={0} onClick={onOpen} onKeyDown={(k) => { if (k.key === "Enter") onOpen(); }} aria-label={`Budget for ${e.name}`}>
      <div className="sd">{d}</div><div className="sn">{e.name}</div>{e.client && <div className="sc">{e.client}{e.venue ? ", " + e.venue : ""}</div>}
      <div className="sr sh"><span>SERVICE</span><span>RATE</span></div>
      <div className="lines">{c.lines.map((l, i) => <Row key={i} l={<>{l.service}{num(l.qty) ? <small> {num(l.qty)} × {inr(l.rate)}</small> : null}</>} v={inr(lineAmt(l))} />)}</div>
      <Row l="TOTAL" v={inr(c.total)} cls="tot" />
      <div className="sum">
        {c.discount ? <><Row l="DISCOUNT" v={inr(c.discount)} /><Row l="FINAL AMOUNT" v={inr(c.final)} /></> : null}
        <Row l="ADVANCE" v={inr(c.advance)} /><Row l="PAID" v={c.paid ? inr(c.paid) : ""} />
        <Row l="REMAINING" v={inr(c.remaining)} cls={"rem " + (c.remaining > 0 ? "due" : "clear")} />
        {c.hasCost && <><Row l="OUR COST" v={inr(c.cost)} /><Row l="PROFIT" v={<b className={c.profit < 0 ? "neg" : "pos"}>{inr(c.profit)}</b>} /></>}
      </div>
      <div className="foot" onClick={(x) => x.stopPropagation()}>
        <span className={"pill " + e.status}>{e.status}</span>
        <span className="fb">
          <a className="btn sm" href={waLink(e.client_phone, quoteText(e))} target="_blank" rel="noopener noreferrer">Quote</a>
          {c.remaining > 0 && <a className="btn sm" href={waLink(e.client_phone, reminderText(e))} target="_blank" rel="noopener noreferrer">Remind</a>}
          <button className="btn sm" type="button" onClick={onPrint}>PDF</button>
          <button className="btn sm" type="button" onClick={onCopy} title="Copy to a new date">Copy</button>
        </span>
      </div>
    </article>
  );
}

export default function BudgetsBoard({ ctx, openId }: { ctx: BudgetCtx; openId?: string }) {
  const router = useRouter();
  const [month, setMonth] = useState("");
  const [draft, setDraft] = useState<Draft | null>(() => { const e = openId && ctx.events.find((x) => x.id === openId); return e ? e : null; });
  const [printing, setPrinting] = useState<EventRow | null>(null);
  const list = useMemo(() => ctx.events.filter((e) => hasBudget(e) && e.status !== "Cancelled" && (!month || (e.event_date || "").startsWith(month)))
    .sort((a, b) => (b.event_date || "").localeCompare(a.event_date || "")), [ctx.events, month]);
  let billed = 0, got = 0, rem = 0, cost = 0, withCost = 0;
  list.forEach((e) => { const c = budgetCalc(e); billed += c.final; got += c.advance + c.paid; rem += Math.max(0, c.remaining); if (c.hasCost) { cost += c.cost; withCost += c.final; } });
  return (
    <>
      <Head title="Budgets" sub="One sheet per event. Quote sends it on WhatsApp, Remind asks for the balance, PDF prints a branded document.">
        <button className="btn primary" onClick={() => setDraft({})}>New budget</button>
      </Head>
      <div className="toolbar"><label htmlFor="bm" className="sub" style={{ margin: 0 }}>Month</label><input type="month" id="bm" value={month} onChange={(e) => setMonth(e.target.value)} />{month && <button className="btn sm ghost" onClick={() => setMonth("")}>Show all</button>}</div>
      <div className="stats">
        <div className="stat"><div className="v">{list.length}</div><div className="l">Event budgets</div></div>
        <div className="stat"><div className="v">{inr(billed)}</div><div className="l">Billed after discount</div></div>
        <div className="stat"><div className="v pos">{inr(got)}</div><div className="l">Advance + paid</div></div>
        <div className="stat"><div className={"v " + (rem > 0 ? "neg" : "")}>{inr(rem)}</div><div className="l">Remaining to collect</div></div>
      </div>
      {cost > 0 && <p className="sub" style={{ margin: "-12px 0 20px" }}>Profit on budgets with costs filled in: <b className={withCost - cost < 0 ? "neg" : "pos"}>{inr(withCost - cost)}</b> on {inr(withCost)} billed.</p>}
      {list.length ? <div className="sheets">{list.map((e) => <Sheet key={e.id} e={e} onOpen={() => setDraft(e)} onPrint={() => setPrinting(e)} onCopy={() => setDraft(copyDraft(e))} />)}</div>
        : <p className="empty">No budgets {month ? "for this month" : "yet"}. Tap New budget to make the first sheet.</p>}
      {draft && <BudgetEditor draft={draft} ctx={ctx} onClose={() => setDraft(null)} onSaved={() => router.refresh()} />}
      {printing && <PrintChooser e={printing} onClose={() => setPrinting(null)} />}
    </>
  );
}
