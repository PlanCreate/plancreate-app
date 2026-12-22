import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/supabase/server";
import type { Database } from "@/lib/database.types";

export type Org = Database["public"]["Tables"]["orgs"]["Row"];
export type Member = Database["public"]["Tables"]["members"]["Row"];

// Church or studio wording.
export function words(mode: string) {
  const b = mode === "business";
  return {
    ministry: b ? "client" : "ministry",
    Ministry: b ? "Client" : "Ministry",
    ministries: b ? "clients" : "ministries",
    Ministries: b ? "Clients" : "Ministries",
    org: b ? "studio" : "church",
  };
}

// The account and who I am in it. Anyone not in the account gets a 404.
export async function loadOrg(orgId: string) {
  const supabase = await db();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");
  const { data: org } = await supabase.from("orgs").select("*").eq("id", orgId).maybeSingle();
  if (!org) notFound();
  const { data: me } = await supabase
    .from("members").select("*").eq("org_id", orgId).eq("user_id", auth.user.id).maybeSingle();
  if (!me) notFound();
  const staff = me.is_admin || me.is_manager || me.is_team;
  return { supabase, org, me, staff, admin: me.is_admin, w: words(org.mode) };
}

// The six setup steps, in order. Each knows whether it is done.
export async function setupSteps(orgId: string) {
  const { supabase, org, me, w } = await loadOrg(orgId);
  const [team, formats, mins, users] = await Promise.all([
    supabase.from("members").select("id", { count: "exact", head: true }).eq("org_id", orgId).or("is_team.eq.true,is_manager.eq.true").neq("id", me.id),
    supabase.from("formats").select("id", { count: "exact", head: true }).eq("org_id", orgId),
    supabase.from("ministries").select("id", { count: "exact", head: true }).eq("org_id", orgId),
    supabase.from("ministry_members").select("member_id", { count: "exact", head: true }).eq("org_id", orgId).eq("status", "confirmed"),
  ]);
  return [
    { done: org.name.trim() !== "", title: "Name your organization", tab: "general", hint: `Then choose church or business, and whether ${w.ministries} spend credits.` },
    { done: (team.count ?? 0) > 0, title: "Add your media team", tab: "team", hint: "Each person’s roles and weekly hours. Workload uses these, and you pick leads from them when you add formats." },
    { done: me.name.trim() !== "" && me.jobs.length > 0, title: "Add yourself to the team", tab: "team", hint: "Your name, roles and hours, so My work shows your list." },
    { done: (formats.count ?? 0) > 0, title: "Add the formats your team makes", tab: "formats", hint: "Name each one and set its request deadline, then add its other deadlines and cost." },
    { done: (mins.count ?? 0) > 0, title: `Add your ${w.ministries}`, tab: "ministries", hint: `Kids, students, worship: whoever makes requests. Give each a budget if ${w.ministries} spend credits.` },
    { done: (users.count ?? 0) > 0, title: "Add users", tab: "users", hint: `Invite the people who request designs by email, and choose their ${w.ministry}.` },
  ];
}
