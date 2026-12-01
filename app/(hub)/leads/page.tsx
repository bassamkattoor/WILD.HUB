import { requireAdmin } from "@/lib/auth";
import { loadBudgetCtx } from "@/lib/data";
import LeadsBoard from "@/components/LeadsBoard";
import type { Enquiry } from "@/lib/types";
export default async function LeadsPage() {
  const { supabase } = await requireAdmin();
  const [{ data }, ctx] = await Promise.all([supabase.from("enquiries").select("*").order("received_at", { ascending: false }), loadBudgetCtx(supabase)]);
  return <LeadsBoard leads={(data || []) as Enquiry[]} ctx={ctx} />;
}
