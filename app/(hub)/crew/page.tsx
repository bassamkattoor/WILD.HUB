import { requireAdmin } from "@/lib/auth";
import CrewAdmin from "@/components/CrewAdmin";
import type { CrewJob } from "@/lib/types";
export default async function CrewPage() {
  const { supabase } = await requireAdmin();
  const [{ data: jobs }, { data: events }, { data: people }] = await Promise.all([
    supabase.from("crew_jobs").select("*").order("created_at", { ascending: false }),
    supabase.from("events").select("id, name, event_date, status"),
    supabase.from("profiles").select("id, full_name").eq("active", true).order("full_name"),
  ]);
  return <CrewAdmin jobs={(jobs || []) as CrewJob[]} events={events || []} people={people || []} />;
}
