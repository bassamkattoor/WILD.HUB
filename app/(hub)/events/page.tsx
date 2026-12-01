import { requireAdmin } from "@/lib/auth";
import { loadBudgetCtx } from "@/lib/data";
import EventsList from "@/components/EventsList";
export default async function EventsPage() {
  const { supabase } = await requireAdmin();
  return <EventsList ctx={await loadBudgetCtx(supabase)} />;
}
