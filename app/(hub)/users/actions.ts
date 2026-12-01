"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

export type ActionResult = { ok: boolean; message: string };

export async function inviteUser(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const { me } = await requireAdmin(); // checks the caller on the server
  const email = String(form.get("email") || "").trim().toLowerCase();
  const full_name = String(form.get("full_name") || "").trim();
  const phone = String(form.get("phone") || "").trim();
  const role = form.get("role") === "admin" ? "admin" : "crew";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, message: "Enter a valid email address." };
  if (!full_name) return { ok: false, message: "Enter their name." };
  const admin = createAdminClient();
  const site = process.env.NEXT_PUBLIC_SITE_URL || "";
  const { data, error } = await admin.auth.admin.inviteUserByEmail(email, { data: { full_name }, redirectTo: `${site}/auth/callback?next=/reset` });
  if (error || !data.user) return { ok: false, message: error?.message?.includes("already") ? "That email already has an account." : "Couldn’t send the invite: " + (error?.message || "unknown") };
  await admin.from("profiles").upsert({ id: data.user.id, email, full_name, phone, role, active: true });
  // link existing crew rows and team entries with the same name
  await admin.from("crew_jobs").update({ profile_id: data.user.id }).is("profile_id", null).ilike("person", full_name);
  await admin.from("tasks").update({ assignee_id: data.user.id }).is("assignee_id", null).ilike("assignee", full_name);
  await admin.from("team").update({ profile_id: data.user.id }).is("profile_id", null).ilike("name", full_name);
  void me;
  revalidatePath("/users");
  return { ok: true, message: `Invite sent to ${email}. They’ll get an email to set their password.` };
}

export async function updateUser(id: string, patch: { role?: "admin" | "crew"; active?: boolean; full_name?: string; phone?: string }): Promise<ActionResult> {
  const { me, supabase } = await requireAdmin();
  if (id === me.id && (patch.role === "crew" || patch.active === false)) return { ok: false, message: "You can’t remove your own admin access." };
  const { error } = await supabase.from("profiles").update(patch).eq("id", id);
  if (error) return { ok: false, message: error.message };
  if (patch.active === false) { await createAdminClient().auth.admin.signOut(id).catch(() => null); }
  revalidatePath("/users");
  return { ok: true, message: "Saved." };
}

export async function resendReset(email: string): Promise<ActionResult> {
  await requireAdmin();
  const site = process.env.NEXT_PUBLIC_SITE_URL || "";
  const { error } = await createAdminClient().auth.resetPasswordForEmail(email, { redirectTo: `${site}/auth/callback?next=/reset` });
  return error ? { ok: false, message: error.message } : { ok: true, message: `Password reset link sent to ${email}.` };
}
