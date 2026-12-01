import { requireAdmin } from "@/lib/auth";
import UsersAdmin from "@/components/UsersAdmin";
import type { Profile } from "@/lib/types";
export default async function UsersPage() {
  const { supabase, me } = await requireAdmin();
  const { data } = await supabase.from("profiles").select("*").order("full_name");
  return <UsersAdmin users={(data || []) as Profile[]} meId={me.id} />;
}
