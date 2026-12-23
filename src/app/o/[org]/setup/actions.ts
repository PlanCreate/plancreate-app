"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { loadOrg } from "@/lib/org";
import { sendInvite } from "@/lib/supabase/admin";

const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const n = (f: FormData, k: string) => { const v = s(f, k); return v === "" ? null : Number(v); };
const on = (f: FormData, k: string) => f.get(k) === "on";
const ctxName = (f: FormData) => s(f, "_orgname");
const list = (v: string) => v.split(",").map((x) => x.trim()).filter(Boolean);

// Every action checks you are an admin of this account; the database rules check again.
async function admin(f: FormData) {
  const id = s(f, "org");
  const ctx = await loadOrg(id);
  if (!ctx.admin) throw new Error("Only admins can change setup.");
  return { id, ...ctx };
}
async function site() {
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
}
async function invite(email: string, orgName: string) {
  const r = await sendInvite(email, orgName, await site());
  return r === "sent" ? `An invitation email is on its way to ${email}.`
    : r === "existing" ? `They already have a PlanCreate login, so they can sign in with ${email}.`
    : `Tell them to sign in at ${await site()} with ${email}.`;
}
function done(id: string, tab: string, f: FormData, msg: string) {
  revalidatePath(`/o/${id}`, "layout");
  const step = s(f, "step");
  redirect(`/o/${id}/setup/${tab}?ok=${encodeURIComponent(msg)}${step ? `&step=${step}` : ""}`);
}
function fail(id: string, tab: string, f: FormData, msg: string): never {
  const step = s(f, "step");
  redirect(`/o/${id}/setup/${tab}?err=${encodeURIComponent(msg)}${step ? `&step=${step}` : ""}`);
}

// General
export async function saveGeneral(f: FormData) {
  const { id, supabase } = await admin(f);
  const name = s(f, "name");
  if (!name) fail(id, "general", f, "Type your organization’s name.");
  const { error } = await supabase.from("orgs").update({
    name,
    mode: s(f, "mode") === "business" ? "business" : "church",
    charge: on(f, "charge"),
    period: (["month", "quarter", "year"].includes(s(f, "period")) ? s(f, "period") : "quarter") as "month",
    money_view: (["admins", "managers", "team"].includes(s(f, "money_view")) ? s(f, "money_view") : "admins") as "admins",
    jobs: list(s(f, "jobs")),
    head_color: s(f, "head_color") || null,
    features: { time: on(f, "f_time"), retainer: on(f, "f_retainer"), nudge: on(f, "f_nudge"), away: on(f, "f_away") },
  }).eq("id", id);
  if (error) fail(id, "general", f, error.message);
  done(id, "general", f, "Saved.");
}

// Team
export async function addMember(f: FormData) {
  const { id, supabase, org } = await admin(f);
  f.set("_orgname", org.name);
  const email = s(f, "email").toLowerCase();
  if (!s(f, "name") || !email) fail(id, "team", f, "Add a name and an email address.");
  const { error } = await supabase.from("members").insert({
    org_id: id, name: s(f, "name"), email, is_team: true,
    is_manager: on(f, "is_manager"), is_admin: on(f, "is_admin"),
    jobs: f.getAll("jobs").map(String), weekly_hours: n(f, "hours") ?? 0,
  });
  if (error) fail(id, "team", f, error.code === "23505" ? "Someone with that email is already in this account." : error.message);
  done(id, "team", f, `${s(f, "name")} added. ${await invite(email, ctxName(f))}`);
}
export async function saveMember(f: FormData) {
  const { id, supabase, me } = await admin(f);
  const mid = s(f, "member");
  const isAdmin = mid === me.id ? true : on(f, "is_admin"); // you can't remove your own admin rights here
  const { error } = await supabase.from("members").update({
    name: s(f, "name"), is_manager: on(f, "is_manager"), is_admin: isAdmin,
    jobs: f.getAll("jobs").map(String), weekly_hours: n(f, "hours") ?? 0,
  }).eq("id", mid).eq("org_id", id);
  if (error) fail(id, "team", f, error.message);
  done(id, "team", f, "Saved.");
}
export async function removeMember(f: FormData) {
  const { id, supabase, me } = await admin(f);
  const mid = s(f, "member");
  if (mid === me.id) fail(id, "team", f, "You can’t remove yourself.");
  const { error } = await supabase.from("members").delete().eq("id", mid).eq("org_id", id);
  if (error) fail(id, "team", f, error.message);
  done(id, "team", f, "Removed.");
}

// Formats
export async function addFormat(f: FormData) {
  const { id, supabase } = await admin(f);
  const days = n(f, "request_days");
  if (!s(f, "name")) fail(id, "formats", f, "Give the format a name.");
  if (days === null || days < 0) fail(id, "formats", f, "Set a request deadline: how many days before the first air date.");
  const { error } = await supabase.from("formats").insert({
    org_id: id, name: s(f, "name"), request_days: days, cost: n(f, "cost") ?? 0,
    lead_member_id: s(f, "lead") || null, backup_member_id: s(f, "backup") || null,
  });
  if (error) fail(id, "formats", f, error.message);
  done(id, "formats", f, `${s(f, "name")} added. Open it to add its deadlines.`);
}
export async function saveFormat(f: FormData) {
  const { id, supabase } = await admin(f);
  const fid = s(f, "format");
  const days = n(f, "request_days");
  if (days === null || days < 0) fail(id, "formats", f, "Every format needs a request deadline.");
  const { error } = await supabase.from("formats").update({
    name: s(f, "name"), request_days: days, cost: n(f, "cost") ?? 0, ask: s(f, "ask"),
    job: s(f, "job") || null, lead_member_id: s(f, "lead") || null, backup_member_id: s(f, "backup") || null,
    per_day_cap: n(f, "per_day_cap"), per_week_cap: n(f, "per_week_cap"),
    same_week_hours: on(f, "same_week") ? n(f, "same_week_hours") ?? 0 : null,
  }).eq("id", fid).eq("org_id", id);
  if (error) fail(id, "formats", f, error.message);
  done(id, "formats", f, "Saved.");
}
export async function removeFormat(f: FormData) {
  const { id, supabase } = await admin(f);
  const { error } = await supabase.from("formats").delete().eq("id", s(f, "format")).eq("org_id", id);
  if (error) fail(id, "formats", f, error.message);
  done(id, "formats", f, "Format removed.");
}
export async function addDeadline(f: FormData) {
  const { id, supabase } = await admin(f);
  const days = n(f, "days_before");
  if (!s(f, "name") || days === null || days < 0) fail(id, "formats", f, "A deadline needs a name and how many days before the air date.");
  const { error } = await supabase.from("format_deadlines").insert({
    org_id: id, format_id: s(f, "format"), name: s(f, "name"), days_before: days, items: list(s(f, "items")),
  });
  if (error) fail(id, "formats", f, error.message);
  done(id, "formats", f, "Deadline added.");
}
export async function removeDeadline(f: FormData) {
  const { id, supabase } = await admin(f);
  const { error } = await supabase.from("format_deadlines").delete().eq("id", s(f, "deadline")).eq("org_id", id);
  if (error) fail(id, "formats", f, error.message);
  done(id, "formats", f, "Deadline removed.");
}

// Ministries
export async function addMinistry(f: FormData) {
  const { id, supabase } = await admin(f);
  if (!s(f, "name")) fail(id, "ministries", f, "Give it a name.");
  const { data, error } = await supabase.from("ministries").insert({ org_id: id, name: s(f, "name") }).select("id").single();
  if (error || !data) fail(id, "ministries", f, error?.message ?? "That didn’t save.");
  await supabase.from("ministry_budgets").insert({ ministry_id: data.id, org_id: id, budget: n(f, "budget") ?? 0 });
  done(id, "ministries", f, `${s(f, "name")} added.`);
}
export async function saveMinistry(f: FormData) {
  const { id, supabase } = await admin(f);
  const mid = s(f, "ministry");
  const { error } = await supabase.from("ministries").update({ name: s(f, "name") }).eq("id", mid).eq("org_id", id);
  if (error) fail(id, "ministries", f, error.message);
  await supabase.from("ministry_budgets").upsert({ ministry_id: mid, org_id: id, budget: n(f, "budget") ?? 0 });
  done(id, "ministries", f, "Saved.");
}
export async function removeMinistry(f: FormData) {
  const { id, supabase } = await admin(f);
  const { error } = await supabase.from("ministries").delete().eq("id", s(f, "ministry")).eq("org_id", id);
  if (error) fail(id, "ministries", f, error.code === "23503" ? "This one has campaigns, so it can’t be removed." : error.message);
  done(id, "ministries", f, "Removed.");
}

// Users
export async function inviteUser(f: FormData) {
  const { id, supabase, org } = await admin(f);
  const email = s(f, "email").toLowerCase();
  const mid = s(f, "ministry");
  if (!s(f, "name") || !email || !mid) fail(id, "users", f, "Add a name, an email address and a ministry.");
  let memberId: string | undefined;
  const { data: existing } = await supabase.from("members").select("id").eq("org_id", id).eq("email", email).maybeSingle();
  if (existing) memberId = existing.id;
  else {
    const { data, error } = await supabase.from("members").insert({ org_id: id, name: s(f, "name"), email }).select("id").single();
    if (error || !data) fail(id, "users", f, error?.message ?? "That didn’t save.");
    memberId = data.id;
  }
  const { error } = await supabase.from("ministry_members").upsert({ ministry_id: mid, member_id: memberId, org_id: id, status: "confirmed" });
  if (error) fail(id, "users", f, error.message);
  done(id, "users", f, `${s(f, "name")} added. ${await invite(email, org.name)}`);
}
export async function confirmUser(f: FormData) {
  const { id, supabase } = await admin(f);
  const { error } = await supabase.from("ministry_members").update({ status: "confirmed" })
    .eq("ministry_id", s(f, "ministry")).eq("member_id", s(f, "member")).eq("org_id", id);
  if (error) fail(id, "users", f, error.message);
  done(id, "users", f, "Confirmed.");
}
export async function removeFromMinistry(f: FormData) {
  const { id, supabase } = await admin(f);
  const { error } = await supabase.from("ministry_members").delete()
    .eq("ministry_id", s(f, "ministry")).eq("member_id", s(f, "member")).eq("org_id", id);
  if (error) fail(id, "users", f, error.message);
  done(id, "users", f, "Removed.");
}

// Send the invitation again to someone who hasn't signed in yet.
export async function reinvite(f: FormData) {
  const { id, supabase, org } = await admin(f);
  const tab = s(f, "tab") || "team";
  const { data: m } = await supabase.from("members").select("email,user_id").eq("id", s(f, "member")).eq("org_id", id).maybeSingle();
  if (!m) fail(id, tab, f, "Couldn’t find that person.");
  if (m.user_id) fail(id, tab, f, "They’ve already signed in.");
  done(id, tab, f, await invite(m.email, org.name));
}
