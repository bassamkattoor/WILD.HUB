import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";
import type { Profile } from "./types";

export async function getMe(): Promise<{ supabase: ReturnType<typeof createClient>; me: Profile }> {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: me } = await supabase.from("profiles").select("*").eq("id", user.id).single<Profile>();
  if (!me || !me.active) { await supabase.auth.signOut(); redirect("/login?blocked=1"); }
  return { supabase, me };
}
export async function requireAdmin() {
  const r = await getMe();
  if (r.me.role !== "admin") redirect("/");
  return r;
}
