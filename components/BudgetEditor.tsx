"use client";
import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { availFor, budgetCalc, itemForService, lineAmt, lineCost, stockCheck } from "@/lib/budget";
import { addDays, fmtDate, inr, num, today } from "@/lib/format";
import type { BudgetLine, EventRow, EventStatus } from "@/lib/types";
import type { BudgetCtx } from "@/lib/data";
import { Modal } from "./ui";

const DEFAULT_SERVICES = ["Hall", "LED screen", "Sound & light", "Media", "WILD", "Rose", "Tag & ticket", "Decor"];
const EXTRA_SERVICES = ["Watch & trophy", "Watch", "Anchor", "Photo & video", "Stage", "Transport"];
const STATUSES: EventStatus[] = ["Enquiry", "Confirmed", "Done", "Cancelled"];
export const DEFAULT_CHECKLIST: [string, number][] = [["Confirm hall / venue booking", 14], ["Book LED screen, sound & light", 10], ["Plan stage décor", 7], ["Collect hand bands, tags & tickets", 5], ["Print tags & tickets", 4], ["Order roses", 3], ["Make programme schedule & duty chart", 3], ["Brief the crew", 1], ["Sound & LED check at venue", 0], ["Collect balance payment", 0], ["Pack-up and stock count", -1]];

type Line = { service: string; qty: string; rate: string; cost: string; vendor: string };
const toLine = (l: Partial<BudgetLine>): Line => ({ service: l.service || "", qty: l.qty ? String(l.qty) : "", rate: l.rate != null && l.rate !== 0 ? String(l.rate) : l.rate === 0 ? "0" : "", cost: l.cost ? String(l.cost) : "", vendor: l.vendor || "" });
const fromLine = (l: Line): BudgetLine => ({ service: l.service.trim(), qty: l.qty === "" ? null : num(l.qty), rate: num(l.rate), cost: l.cost === "" ? null : num(l.cost), vendor: l.vendor.trim() });

export type Draft = Partial<EventRow> & { copiedFrom?: EventRow };

export default function BudgetEditor({ draft, ctx, onClose, onSaved }: { draft: Draft; ctx: BudgetCtx; onClose: () => void; onSaved?: (id: string) => void }) {
  const existing = draft.id ? ctx.events.find((e) => e.id === draft.id) : undefined;
  const isNew = !(existing && (existing.budget_lines || []).length);
  const templates = useMemo(() => { const t = [...new Set(ctx.steps.map((s) => s.template))]; return t.length ? t : ["Herbalife standard"]; }, [ctx.steps]);
  const startLines = draft.budget_lines && draft.budget_lines.length ? draft.budget_lines.map(toLine)
    : ctx.rates.length ? ctx.rates.map((r) => toLine({ service: r.service, rate: r.rate ?? undefined, cost: r.cost })) : DEFAULT_SERVICES.map((s) => toLine({ service: s }));

  const [f, setF] = useState({ name: draft.name || "", event_date: draft.event_date || "", client: draft.client ?? "Herbalife", client_phone: draft.client_phone || "",
    venue: draft.venue || "", status: (draft.status || "Confirmed") as EventStatus, discount: draft.discount ? String(draft.discount) : "", advance: draft.advance ? String(draft.advance) : "", paid: draft.paid ? String(draft.paid) : "" });
  const [lines, setLines] = useState<Line[]>(startLines);
  const [checklist, setChecklist] = useState(templates[0]);
  const [guard, setGuard] = useState<null | { res: (ok: boolean) => void; check: ReturnType<typeof stockCheck> }>(null);
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false); const [sureDel, setSureDel] = useState(false);

  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }));
  const setLine = (i: number, k: keyof Line, v: string) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, [k]: v } : l)));
  const addLine = (svc = "") => { const r = ctx.rates.find((x) => x.service.toLowerCase() === svc.toLowerCase()); setLines((ls) => [...ls, toLine({ service: svc, rate: r?.rate ?? undefined, cost: r?.cost })]); };
  const stockCtx = { items: ctx.items, moves: ctx.moves, events: ctx.events, needs: ctx.needs };
  const built: EventRow = { ...(existing || ({} as EventRow)), id: draft.id || "", name: f.name, status: f.status, discount: num(f.discount), advance: num(f.advance), paid: num(f.paid), budget_lines: lines.map(fromLine).filter((l) => l.service || l.rate) } as EventRow;
  const c = budgetCalc(built);

  // live stock messages per line (cumulative for repeated items)
  const used: Record<string, number> = {};
  const warn = lines.map((l) => {
    const it = itemForService(ctx.items, l.service); if (!it) return null;
    const q = num(l.qty); const av = availFor(it.id, draft.id, stockCtx) - (used[it.id] || 0); used[it.id] = (used[it.id] || 0) + q;
    if (!q) return { cls: "info", text: `${it.name}: ${Math.max(0, av)} ${it.unit || ""} in stock. Add a Qty to reserve them.` };
    if (q > av) return { cls: "bad", text: `⚠ Only ${Math.max(0, av)} ${it.unit || ""} ${it.name.toLowerCase()} available. Short by ${q - Math.max(0, av)}.` };
    return { cls: "good", text: `✓ ${q} of ${av} ${it.unit || ""} ${it.name.toLowerCase()} available.` };
  });

  const copyFrom = (id: string) => { const src = ctx.events.find((e) => e.id === id); if (!src) return; setLines((src.budget_lines || []).map(toLine));
    setF((x) => ({ ...x, name: x.name || src.name, client: x.client || src.client || "", client_phone: x.client_phone || src.client_phone || "", venue: x.venue || src.venue || "" })); };

  const askGuard = (ev: EventRow) => { const check = stockCheck(ev, stockCtx); if (!check.short.length && !check.ok.length && !check.unchecked.length) return Promise.resolve(true);
    return new Promise<boolean>((res) => setGuard({ res, check })); };

  async function applyChecklist(eventId: string, date: string, template: string) {
    if (template === "none" || ctx.taskEventIds.includes(eventId)) return 0;
    const steps = ctx.steps.filter((s) => s.template === template).sort((a, b) => a.position - b.position);
    const list = steps.length ? steps.map((s) => ({ task: s.task, days: s.days_before, who: s.assignee || "" })) : template === "Herbalife standard" ? DEFAULT_CHECKLIST.map(([t, d]) => ({ task: t, days: d, who: "" })) : [];
    if (!list.length) return 0;
    const rows = list.map((s) => ({ title: s.task, event_id: eventId, assignee: s.who, due: date ? addDays(date, -s.days) : null, status: "To do", note: "From checklist: " + template }));
    const { error } = await createClient().from("tasks").insert(rows);
    return error ? 0 : rows.length;
  }

  async function save(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    if (!f.name.trim()) return setErr("Add the event or team name.");
    const becoming = f.status === "Confirmed" && existing?.status !== "Confirmed";
    if (f.status === "Confirmed" && !(await askGuard(built))) return;
    setBusy(true);
    const ev = { id: draft.id || "", name: f.name.trim(), event_date: f.event_date, client: f.client.trim(), client_phone: f.client_phone.trim(), venue: f.venue.trim(), status: f.status,
      lead: existing?.lead || draft.lead || "", discount: num(f.discount), advance: num(f.advance), paid: num(f.paid), notes: existing?.notes || draft.notes || "",
      confirmed_on: f.status === "Confirmed" ? existing?.confirmed_on || today() : existing?.confirmed_on || "", enquiry_id: draft.enquiry_id || "" };
    const { data: id, error } = await createClient().rpc("save_budget", { ev, lines: built.budget_lines });
    if (error || !id) { setBusy(false); return setErr("Couldn’t save: " + (error?.message || "unknown error")); }
    if (becoming) await applyChecklist(id as string, f.event_date, checklist);
    setBusy(false); onSaved?.(id as string); onClose();
  }

  async function removeBudget() {
    if (!sureDel) { setSureDel(true); setTimeout(() => setSureDel(false), 4000); return; }
    const { error } = await createClient().from("budget_lines").delete().eq("event_id", draft.id!);
    if (error) return setErr(error.message);
    onSaved?.(draft.id!); onClose();
  }

  const past = ctx.events.filter((x) => (x.budget_lines || []).length && x.id !== draft.id);
  const chips = [...new Set([...ctx.rates.map((r) => r.service), ...DEFAULT_SERVICES, ...EXTRA_SERVICES])];

  return (
    <Modal onClose={onClose}>
      <form className="form wide" onSubmit={save} noValidate>
        <h2>{draft.copiedFrom ? `Copy of ${draft.copiedFrom.name}` : isNew ? "New event budget" : "Edit budget"}</h2>
        {draft.copiedFrom && <div className="banner">Copied from {draft.copiedFrom.name} on {fmtDate(draft.copiedFrom.event_date)}. Set the new date and change anything that’s different. Advance and paid start at zero.</div>}
        {isNew && !draft.copiedFrom && past.length > 0 && (
          <div className="field"><label htmlFor="b_from">Start from a past event</label>
            <select id="b_from" defaultValue="" onChange={(e) => copyFrom(e.target.value)}><option value="">Blank / rate card</option>{past.map((x) => <option key={x.id} value={x.id}>{x.name} · {fmtDate(x.event_date)} · {inr(budgetCalc(x).final)}</option>)}</select>
            <small className="hint">Pick one you’ve done before to copy its services and rates.</small></div>)}
        <div className="pair"><div className="field"><label htmlFor="b_name">Event / team name</label><input id="b_name" value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Powerhouse" autoFocus /></div>
          <div className="field"><label htmlFor="b_date">Date</label><input id="b_date" type="date" value={f.event_date} onChange={(e) => set("event_date", e.target.value)} /></div></div>
        <div className="pair"><div className="field"><label htmlFor="b_client">Client</label><input id="b_client" value={f.client} onChange={(e) => set("client", e.target.value)} /></div>
          <div className="field"><label htmlFor="b_phone">Client phone</label><input id="b_phone" type="tel" value={f.client_phone} onChange={(e) => set("client_phone", e.target.value)} placeholder="For WhatsApp quotes" /></div></div>
        <div className="pair"><div className="field"><label htmlFor="b_venue">Venue</label><input id="b_venue" value={f.venue} onChange={(e) => set("venue", e.target.value)} /></div>
          <div className="field"><label htmlFor="b_status">Status</label><select id="b_status" value={f.status} onChange={(e) => set("status", e.target.value)}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></div></div>

        <div className="field"><label>Services</label>
          <div className="bl h"><span>Service</span><span>Qty</span><span>Rate ₹</span><span>Amount</span><span className="opt">Our cost ₹</span><span className="opt">Vendor</span><span /></div>
          {lines.map((l, i) => (
            <div className="bl" key={i}>
              <input aria-label="Service" value={l.service} onChange={(e) => setLine(i, "service", e.target.value)} placeholder="Service" />
              <input aria-label="Quantity" type="number" min={0} value={l.qty} onChange={(e) => setLine(i, "qty", e.target.value)} placeholder="–" />
              <input aria-label="Rate" type="number" min={0} value={l.rate} onChange={(e) => setLine(i, "rate", e.target.value)} placeholder="0" />
              <span className="amt" title={num(l.qty) ? `${num(l.qty)} × ${inr(l.rate)}` : ""}>{l.qty || l.rate ? inr(lineAmt(fromLine(l))) : "–"}</span>
              <input className="opt" aria-label="Our cost" type="number" min={0} value={l.cost} onChange={(e) => setLine(i, "cost", e.target.value)} placeholder="–" />
              <input className="opt" aria-label="Vendor" list="vlist" value={l.vendor} onChange={(e) => setLine(i, "vendor", e.target.value)} placeholder="–" />
              <button type="button" className="x" aria-label="Remove line" onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))}>×</button>
              {warn[i] && <div className={"bwarn " + warn[i]!.cls}>{warn[i]!.text}</div>}
            </div>))}
          <datalist id="vlist">{ctx.vendors.map((v) => <option key={v} value={v} />)}</datalist>
          <div className="quick">{chips.map((s) => <button key={s} type="button" className="chip" onClick={() => addLine(s)}>+ {s}</button>)}<button type="button" className="chip" onClick={() => addLine("")}>+ Other</button></div>
          <small className="hint">Leave Qty empty for a fixed price (Hall ₹15,000). Fill in Qty and the Rate and Cost become per piece, so 100 roses at ₹15 = ₹1,500. Cost and vendor are only for you and never show on the client’s quote.</small>
        </div>

        <div className="pair three">
          <div className="field"><label htmlFor="b_disc">Discount ₹</label><input id="b_disc" type="number" min={0} value={f.discount} onChange={(e) => set("discount", e.target.value)} /></div>
          <div className="field"><label htmlFor="b_adv">Advance ₹</label><input id="b_adv" type="number" min={0} value={f.advance} onChange={(e) => set("advance", e.target.value)} /></div>
          <div className="field"><label htmlFor="b_paid">Paid after advance ₹</label><input id="b_paid" type="number" min={0} value={f.paid} onChange={(e) => set("paid", e.target.value)} /></div>
        </div>
        <div className="btotals">
          <div><span>Total</span><b>{inr(c.total)}</b></div>
          {c.discount ? <div><span>Final amount</span><b>{inr(c.final)}</b></div> : null}
          <div><span>Advance + paid</span><span>{inr(c.advance + c.paid)}</span></div>
          <div className="big"><span>Remaining</span><span className={c.remaining > 0 ? "neg" : "pos"}>{inr(c.remaining)}</span></div>
          {c.hasCost && <><div><span>Our cost</span><span>{inr(c.cost)}</span></div><div><span>Profit</span><b className={c.profit < 0 ? "neg" : "pos"}>{inr(c.profit)}</b></div></>}
        </div>
        {!(draft.id && ctx.taskEventIds.includes(draft.id)) && (
          <div className="field"><label htmlFor="b_check">Checklist when confirmed</label>
            <select id="b_check" value={checklist} onChange={(e) => setChecklist(e.target.value)}>{templates.map((t) => <option key={t}>{t}</option>)}<option value="none">No checklist</option></select></div>)}
        {err && <div className="banner" role="alert">{err}</div>}
        <div className="actions">
          {!isNew && <button type="button" className={"btn danger" + (sureDel ? " sure" : "")} onClick={removeBudget}>{sureDel ? "Tap again to remove" : "Remove budget"}</button>}
          <span className="sp" />
          <button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn primary" disabled={busy}>{busy ? "Saving…" : "Save budget"}</button>
        </div>
      </form>

      {guard && (
        <Modal small onClose={() => { guard.res(false); setGuard(null); }}>
          <div className="form">
            <h2>{guard.check.short.length ? "Not enough stock" : "Stock check"}<span className="dot">.</span></h2>
            <p className="sub" style={{ marginTop: -6 }}>{f.name}{f.event_date ? " · " + fmtDate(f.event_date) : ""}</p>
            {guard.check.short.length > 0 && <ul className="list">{guard.check.short.map((x) => <li key={x.name}><div className="grow"><div className="t">{x.name}</div><div className="m">Need {x.need} {x.unit}, only {x.avail} available</div></div><b className="neg">Short {x.short}</b></li>)}</ul>}
            {guard.check.ok.length > 0 && <ul className="list">{guard.check.ok.map((x) => <li key={x.name}><div className="grow"><div className="t">{x.name}</div><div className="m">Need {x.need} {x.unit}, {x.avail} available</div></div><span className="pill ok">Ready</span></li>)}</ul>}
            {guard.check.unchecked.length > 0 && <p className="hint">Not checked because no quantity is set: {guard.check.unchecked.join(", ")}. Add a Qty to track them.</p>}
            <div className="actions"><span className="sp" />
              <button type="button" className="btn ghost" onClick={() => { guard.res(false); setGuard(null); }}>Go back</button>
              <button type="button" className="btn primary" onClick={() => { guard.res(true); setGuard(null); }}>{guard.check.short.length ? "Confirm anyway" : "Confirm event"}</button></div>
          </div>
        </Modal>)}
    </Modal>
  );
}

// re-export for other components
export { lineCost };
