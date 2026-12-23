"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { loadOrg } from "@/lib/org";
import { sendInvite } from "@/lib/supabase/admin";
type Ctx = Awaited<ReturnType<typeof loadOrg>>;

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
async function invite(supabase: Ctx["supabase"], memberId: string, email: string, orgName: string) {
  const r = await sendInvite(email, orgName, await site());
  if (r === "sent" || r === "existing") await supabase.from("members").update({ invited_at: new Date().toISOString() }).eq("id", memberId);
  return r === "sent" ? `An invitation email is on its way to ${email}.`
    : r === "existing" ? `They already have a PlanCreate login, so they can sign in with ${email}.`
    : r === "off" ? `Invitations aren’t switched on yet. Tell them to sign in at ${await site()} with ${email}.`
    : `The invitation to ${email} didn’t send. Try "Send invite" again in a few minutes.`;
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
    head_color: s(f, "reset_color") === "1" ? null : s(f, "head_color") || null,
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
  const { data: row, error } = await supabase.from("members").insert({
    org_id: id, name: s(f, "name"), email, is_team: true,
    is_manager: on(f, "is_manager"), is_admin: on(f, "is_admin"),
    jobs: f.getAll("jobs").map(String), weekly_hours: n(f, "hours") ?? 0,
  }).select("id").single();
  if (error || !row) fail(id, "team", f, error?.code === "23505" ? "Someone with that email is already in this account." : error?.message ?? "That didn’t save.");
  const note = on(f, "send_now") ? await invite(supabase, row.id, email, ctxName(f)) : "No invitation sent yet. Use “Send invitations” when you’re ready.";
  done(id, "team", f, `${s(f, "name")} added. ${note}`);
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
    section_id: s(f, "section") || null, sort: 1000,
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
  const mids = [...new Set(f.getAll("ministry").map(String).filter(Boolean))];
  if (!s(f, "name") || !email || mids.length === 0) fail(id, "users", f, "Add a name, an email address and at least one ministry.");
  let memberId: string | undefined;
  const { data: existing } = await supabase.from("members").select("id,name,user_id,invited_at,is_team,is_manager,is_admin").eq("org_id", id).eq("email", email).maybeSingle();
  if (existing) memberId = existing.id;
  else {
    const { data, error } = await supabase.from("members").insert({ org_id: id, name: s(f, "name"), email }).select("id").single();
    if (error || !data) fail(id, "users", f, error?.message ?? "That didn’t save.");
    memberId = data.id;
  }
  const { error } = await supabase.from("ministry_members").upsert(mids.map((m) => ({ ministry_id: m, member_id: memberId!, org_id: id, status: "confirmed" as const })));
  if (error) fail(id, "users", f, error.message);
  const { data: minRows } = await supabase.from("ministries").select("name").in("id", mids);
  const minNames = (minRows ?? []).map((m) => m.name).join(", ") || "these ministries";
  // Someone already in the account (for example a team member who also requests for a ministry) keeps their roles.
  if (existing && (existing.user_id || existing.invited_at || existing.is_team || existing.is_manager || existing.is_admin)) {
    const already = existing.user_id ? "They can already sign in, so no new invitation was sent." : existing.invited_at ? "Their invitation was already sent." : "Send their invitation from the Team tab.";
    done(id, "users", f, `${existing.name || email} can now request for ${minNames}${existing.is_team || existing.is_manager || existing.is_admin ? ", as well as keeping their team roles" : ""}. ${already}`);
  }
  const note = on(f, "send_now") ? await invite(supabase, memberId!, email, org.name) : "No invitation sent yet. Use “Send invitations” when you’re ready.";
  done(id, "users", f, `${s(f, "name")} added to ${minNames}. ${note}`);
}

// Add someone already in the account to another ministry.
export async function addToMinistry(f: FormData) {
  const { id, supabase } = await admin(f);
  const mid = s(f, "ministry"), member = s(f, "member");
  if (!mid || !member) fail(id, "users", f, "Choose a person to add.");
  const { error } = await supabase.from("ministry_members").upsert({ ministry_id: mid, member_id: member, org_id: id, status: "confirmed" });
  if (error) fail(id, "users", f, error.message);
  done(id, "users", f, "Added. They’ll choose which one they’re requesting for on the request form.");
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
  const { data: m } = await supabase.from("members").select("id,email,user_id").eq("id", s(f, "member")).eq("org_id", id).maybeSingle();
  if (!m) fail(id, tab, f, "Couldn’t find that person.");
  if (m.user_id) fail(id, tab, f, "They’ve already signed in.");
  done(id, tab, f, await invite(supabase, m.id, m.email, org.name));
}

// Invite everyone on this tab who hasn't been invited yet.
export async function inviteAll(f: FormData) {
  const { id, supabase, org } = await admin(f);
  const tab = s(f, "tab") === "users" ? "users" : "team";
  let q = supabase.from("members").select("id,email").eq("org_id", id).is("user_id", null).is("invited_at", null);
  if (tab === "team") q = q.or("is_team.eq.true,is_manager.eq.true,is_admin.eq.true");
  else {
    const { data: inMin } = await supabase.from("ministry_members").select("member_id").eq("org_id", id);
    q = q.in("id", [...new Set((inMin ?? []).map((x) => x.member_id))]);
  }
  const { data: list } = await q;
  if (!list?.length) fail(id, tab, f, "Everyone here has already been invited.");
  let sent = 0, off = false;
  for (const m of list) {
    const r = await sendInvite(m.email, org.name, await site());
    if (r === "off") { off = true; break; }
    if (r === "sent" || r === "existing") { sent++; await supabase.from("members").update({ invited_at: new Date().toISOString() }).eq("id", m.id); }
  }
  if (off) fail(id, tab, f, "Invitations aren’t switched on yet: the app is missing its secret key.");
  done(id, tab, f, sent === list.length ? `Invitations sent to ${sent} ${sent === 1 ? "person" : "people"}.` : `Sent ${sent} of ${list.length}. Try again in a few minutes for the rest.`);
}

// Format sections and order
export async function addSection(f: FormData) {
  const { id, supabase } = await admin(f);
  if (!s(f, "name")) fail(id, "formats", f, "Give the heading a name.");
  const { data: last } = await supabase.from("format_sections").select("sort").eq("org_id", id).order("sort", { ascending: false }).limit(1);
  const { error } = await supabase.from("format_sections").insert({ org_id: id, name: s(f, "name"), sort: (last?.[0]?.sort ?? 0) + 1 });
  if (error) fail(id, "formats", f, error.message);
  done(id, "formats", f, `Heading “${s(f, "name")}” added. Drag formats under it.`);
}
export async function renameSection(f: FormData) {
  const { id, supabase } = await admin(f);
  if (!s(f, "name")) fail(id, "formats", f, "A heading needs a name.");
  const { error } = await supabase.from("format_sections").update({ name: s(f, "name") }).eq("id", s(f, "section")).eq("org_id", id);
  if (error) fail(id, "formats", f, error.message);
  done(id, "formats", f, "Heading renamed.");
}
export async function removeSection(f: FormData) {
  const { id, supabase } = await admin(f);
  const { error } = await supabase.from("format_sections").delete().eq("id", s(f, "section")).eq("org_id", id);
  if (error) fail(id, "formats", f, error.message);
  done(id, "formats", f, "Heading removed. Its formats moved to “No heading”.");
}

// Called by the drag-and-drop list: the full order of headings and formats.
export async function saveOrder(org: string, sections: string[], formats: { id: string; section: string | null }[]) {
  const ctx = await loadOrg(org);
  if (!ctx.admin) return { error: "Only admins can change setup." };
  const { supabase } = ctx;
  const results = await Promise.all([
    ...sections.map((sid, i) => supabase.from("format_sections").update({ sort: i }).eq("id", sid).eq("org_id", org)),
    ...formats.map((fm, i) => supabase.from("formats").update({ sort: i, section_id: fm.section }).eq("id", fm.id).eq("org_id", org)),
  ]);
  const bad = results.find((r) => r.error);
  revalidatePath(`/o/${org}`, "layout");
  return bad ? { error: bad.error!.message } : {};
}
