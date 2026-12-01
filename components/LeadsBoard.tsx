"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { digits, fmtDate, waLink } from "@/lib/format";
import type { Enquiry } from "@/lib/types";
import type { BudgetCtx } from "@/lib/data";
import BudgetEditor, { type Draft } from "./BudgetEditor";
import { Head } from "./ui";

const LSTAT = ["New", "Contacted", "Quoted", "Booked", "Lost"] as const;

export default function LeadsBoard({ leads, ctx }: { leads: Enquiry[]; ctx: BudgetCtx }) {
  const router = useRouter();
  const [f, setF] = useState<string>("New");
  const [draft, setDraft] = useState<(Draft & { fromLead?: Enquiry }) | null>(null);
  const list = leads.filter((q) => f === "All" || q.status === f);
  const count = (s: string) => leads.filter((q) => q.status === s).length;
  async function setStatus(q: Enquiry, status: string) { await createClient().from("enquiries").update({ status }).eq("id", q.id); router.refresh(); }
  const toDraft = (q: Enquiry): Draft => ({ name: q.org || q.name, client: q.org || q.name, client_phone: q.phone, event_date: q.event_date, venue: q.city, status: "Enquiry", enquiry_id: q.id,
    notes: [q.event_type, q.guests && "Guests: " + q.guests, q.budget && "Budget: " + q.budget, q.needs && "Needs: " + q.needs, q.notes].filter(Boolean).join("\n") });
  return (
    <>
      <Head title="Leads" sub="Enquiries from your website land here automatically. Message them, then turn the good ones into a budget." />
      <div className="chips">{[...LSTAT, "All"].map((c) => <button key={c} className="chip" aria-pressed={c === f} onClick={() => setF(c)}>{c}{c !== "All" && <span className="cnt"> {count(c)}</span>}</button>)}</div>
      {list.length ? <div className="leads">{list.map((q) => (
        <article className="lead" key={q.id}>
          <div className="lh"><div><div className="t">{q.name}{q.org && <span className="m"> · {q.org}</span>}</div><div className="m">Received {fmtDate(q.received_at)}</div></div>
            <select aria-label="Lead status" value={q.status} onChange={(e) => setStatus(q, e.target.value)}>{LSTAT.map((s) => <option key={s}>{s}</option>)}</select></div>
          <dl>{([["Event", q.event_type], ["Date", q.event_date && fmtDate(q.event_date)], ["Place", q.city], ["Guests", q.guests], ["Budget", q.budget], ["Needs", q.needs], ["Notes", q.notes], ["Phone", q.phone], ["Email", q.email]] as [string, string | null][])
            .filter((x) => x[1]).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          <div className="la">
            {q.phone && <><a className="btn sm" target="_blank" rel="noopener noreferrer" href={waLink(q.phone, `Hi ${q.name}, thanks for your enquiry with WILD Productions${q.event_type ? " about your " + q.event_type.toLowerCase() : ""}${q.event_date ? " on " + fmtDate(q.event_date) : ""}. When is a good time to talk?`)}>WhatsApp</a>
              <a className="btn sm ghost" href={`tel:${digits(q.phone)}`}>Call</a></>}
            {q.event_id ? <a className="btn sm" href={`/budgets?open=${q.event_id}`}>Open budget</a> : <button className="btn sm primary" onClick={() => setDraft({ ...toDraft(q), fromLead: q })}>Make budget</button>}
          </div>
        </article>))}</div> : <p className="empty">No {f === "All" ? "" : f.toLowerCase() + " "}leads.</p>}
      {draft && <BudgetEditor draft={draft} ctx={ctx} onClose={() => setDraft(null)} onSaved={async (id) => {
        const q = draft.fromLead!; await createClient().from("enquiries").update({ event_id: id, status: q.status === "New" || q.status === "Contacted" ? "Quoted" : q.status }).eq("id", q.id); router.refresh(); }} />}
    </>
  );
}
