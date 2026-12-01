import type { BudgetLine, EventRow, Item, Need, StockMove } from "./types";
import { num, inr, fmtDate } from "./format";

// With a quantity, rate and cost are per piece (65 roses × ₹15 = ₹975). Without one, rate is the line total.
export const lineAmt = (l: Partial<BudgetLine>) => (num(l.qty) ? num(l.qty) * num(l.rate) : num(l.rate));
export const lineCost = (l: Partial<BudgetLine>) => (num(l.qty) ? num(l.qty) * num(l.cost) : num(l.cost));

export function budgetCalc(e: Pick<EventRow, "discount" | "advance" | "paid"> & { budget_lines?: BudgetLine[] }) {
  const lines = e.budget_lines || [];
  const total = lines.reduce((a, l) => a + lineAmt(l), 0);
  const cost = lines.reduce((a, l) => a + lineCost(l), 0);
  const hasCost = lines.some((l) => num(l.cost) > 0);
  const discount = num(e.discount), final = total - discount, advance = num(e.advance), paid = num(e.paid);
  return { lines, total, discount, final, advance, paid, remaining: final - advance - paid, cost, hasCost, profit: final - cost };
}
export const hasBudget = (e: { budget_lines?: BudgetLine[] }) => !!(e.budget_lines && e.budget_lines.length);
export const pendingFor = (e: EventRow) => (e.status === "Cancelled" ? 0 : hasBudget(e) ? Math.max(0, budgetCalc(e).remaining) : Math.max(0, num(e.amount) - num(e.advance) - num(e.paid)));

/* ---------- stock ---------- */
const words = (it: Item) => String(it.match_words || it.name || "").toLowerCase().split(",").map((s) => s.trim().replace(/s$/, "")).filter(Boolean);
export const itemForService = (items: Item[], service: string) => { const s = String(service || "").toLowerCase(); return items.find((i) => words(i).some((w) => s.includes(w))); };

export function eventNeeds(e: EventRow, items: Item[], needs: Need[]) {
  const m: Record<string, number> = {};
  needs.filter((n) => n.event_id === e.id).forEach((n) => (m[n.item_id] = (m[n.item_id] || 0) + num(n.qty)));
  (e.budget_lines || []).forEach((l) => { const q = num(l.qty); if (!q) return; const it = itemForService(items, l.service); if (it) m[it.id] = (m[it.id] || 0) + q; });
  return Object.entries(m).map(([item_id, qty]) => ({ item_id, qty }));
}
export function stockLevels(items: Item[], moves: StockMove[], events: EventRow[], needs: Need[]) {
  const m: Record<string, { onHand: number; reserved: number; available: number }> = {};
  items.forEach((i) => (m[i.id] = { onHand: 0, reserved: 0, available: 0 }));
  moves.forEach((r) => { if (m[r.item_id]) m[r.item_id].onHand += num(r.qty); });
  events.forEach((e) => eventNeeds(e, items, needs).forEach((n) => { const x = m[n.item_id]; if (!x) return;
    if (e.status === "Done") x.onHand -= n.qty; else if (e.status === "Confirmed") x.reserved += n.qty; }));
  Object.values(m).forEach((x) => (x.available = x.onHand - x.reserved));
  return m;
}
/** Free stock for an event, adding back what this event already reserves so edits don't double count. */
export function availFor(itemId: string, eventId: string | undefined, ctx: { items: Item[]; moves: StockMove[]; events: EventRow[]; needs: Need[] }) {
  const st = stockLevels(ctx.items, ctx.moves, ctx.events, ctx.needs);
  let av = (st[itemId] || { available: 0 }).available;
  const saved = eventId && ctx.events.find((x) => x.id === eventId);
  if (saved && saved.status === "Confirmed") eventNeeds(saved, ctx.items, ctx.needs).forEach((n) => { if (n.item_id === itemId) av += n.qty; });
  return av;
}
export function stockCheck(ev: EventRow, ctx: { items: Item[]; moves: StockMove[]; events: EventRow[]; needs: Need[] }) {
  const short: { name: string; unit: string; need: number; avail: number; short: number }[] = [], ok: typeof short = [], unchecked: string[] = [];
  eventNeeds(ev, ctx.items, ctx.needs).forEach((n) => { const it = ctx.items.find((i) => i.id === n.item_id); if (!it) return;
    const av = availFor(n.item_id, ev.id, ctx); (n.qty > av ? short : ok).push({ name: it.name, unit: it.unit || "", need: n.qty, avail: av, short: Math.max(0, n.qty - av) }); });
  (ev.budget_lines || []).forEach((l) => { if (!num(l.qty) && itemForService(ctx.items, l.service)) unchecked.push(l.service); });
  return { short, ok, unchecked };
}

/* ---------- WhatsApp text ---------- */
export const lineLabel = (l: BudgetLine) => (num(l.qty) ? `${l.service} (${num(l.qty)} × ${inr(l.rate)})` : l.service);
export function quoteText(e: EventRow) {
  const c = budgetCalc(e); const L = ["*WILD Productions*", `${e.name}${e.event_date ? " | " + fmtDate(e.event_date) : ""}`, ""];
  c.lines.forEach((l) => L.push(`${lineLabel(l)}: ${inr(lineAmt(l))}`));
  L.push("", `Total: ${inr(c.total)}`);
  if (c.discount) L.push(`Discount: ${inr(c.discount)}`, `*Final amount: ${inr(c.final)}*`);
  if (c.advance) L.push(`Advance: ${inr(c.advance)}`); if (c.paid) L.push(`Paid: ${inr(c.paid)}`);
  L.push(`*Remaining: ${inr(c.remaining)}*`, "", "Thank you for choosing WILD.");
  return L.join("\n");
}
export function reminderText(e: EventRow) {
  const c = budgetCalc(e);
  return `Hi${e.client ? " " + e.client : ""}, this is a friendly reminder from WILD Productions for *${e.name}*${e.event_date ? " (" + fmtDate(e.event_date) + ")" : ""}.\n\nFinal amount: ${inr(c.final)}\nReceived: ${inr(c.advance + c.paid)}\n*Balance due: ${inr(c.remaining)}*\n\nThank you!`;
}
