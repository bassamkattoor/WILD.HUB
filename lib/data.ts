import "server-only";
import type { createClient } from "./supabase/server";
import type { ChecklistStep, EventRow, Item, Need, Rate, StockMove } from "./types";

export type BudgetCtx = { events: EventRow[]; items: Item[]; moves: StockMove[]; needs: Need[]; rates: Rate[]; steps: ChecklistStep[]; vendors: string[]; people: string[]; taskEventIds: string[] };

export async function loadBudgetCtx(supabase: ReturnType<typeof createClient>): Promise<BudgetCtx> {
  const [ev, it, mv, nd, rt, st, vd, pr, tm, tk] = await Promise.all([
    supabase.from("events").select("*, budget_lines(*)").order("event_date", { ascending: false, nullsFirst: true }),
    supabase.from("items").select("*").order("name"),
    supabase.from("stock_moves").select("*"),
    supabase.from("event_needs").select("*"),
    supabase.from("rates").select("*").order("position"),
    supabase.from("checklist_steps").select("*").order("position"),
    supabase.from("vendors").select("name").order("name"),
    supabase.from("profiles").select("full_name").eq("active", true),
    supabase.from("team").select("name"),
    supabase.from("tasks").select("event_id"),
  ]);
  const events = (ev.data || []).map((e: EventRow) => ({ ...e, budget_lines: (e.budget_lines || []).sort((a, b) => (a.position ?? 0) - (b.position ?? 0)) }));
  return {
    events, items: it.data || [], moves: mv.data || [], needs: nd.data || [], rates: rt.data || [], steps: st.data || [],
    vendors: (vd.data || []).map((v: { name: string }) => v.name),
    people: [...new Set([...(pr.data || []).map((p: { full_name: string }) => p.full_name), ...(tm.data || []).map((t: { name: string }) => t.name)].filter(Boolean))].sort(),
    taskEventIds: [...new Set((tk.data || []).map((t: { event_id: string | null }) => t.event_id).filter(Boolean) as string[])],
  };
}
