import { getMe } from "@/lib/auth";
import Shell from "@/components/Shell";

export const dynamic = "force-dynamic";

export default async function HubLayout({ children }: { children: React.ReactNode }) {
  const { supabase, me } = await getMe();
  const badges: Record<string, number> = {};
  if (me.role === "admin") {
    const [{ count: leads }, { count: apps }] = await Promise.all([
      supabase.from("enquiries").select("id", { count: "exact", head: true }).eq("status", "New"),
      supabase.from("crew_jobs").select("id", { count: "exact", head: true }).eq("status", "Applied"),
    ]);
    if (leads) badges["/leads"] = leads; if (apps) badges["/crew"] = apps;
  }
  return <Shell me={me} badges={badges}>{children}</Shell>;
}
