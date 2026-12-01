import { requireAdmin } from "@/lib/auth";
import { loadBudgetCtx } from "@/lib/data";
import BudgetsBoard from "@/components/BudgetsBoard";

export default async function BudgetsPage({ searchParams }: { searchParams: { open?: string } }) {
  const { supabase } = await requireAdmin();
  const ctx = await loadBudgetCtx(supabase);
  return <BudgetsBoard ctx={ctx} openId={searchParams.open} />;
}
