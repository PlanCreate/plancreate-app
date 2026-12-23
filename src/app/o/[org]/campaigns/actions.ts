"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { loadOrg } from "@/lib/org";
import { addDays, isDate, today, tooSoon } from "@/lib/dates";

const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

export type RequestInput = {
  org: string;
  ministry: string;
  title: string;
  event_date: string;
  where_text: string;
  audience: string;
  contact: string;
  message: string;
  items: { format: string; air_dates: string[]; answer: string }[];
};

// A new request: the campaign, one design per format, and each design's deadlines counted back from its first air date.
export async function submitRequest(input: RequestInput): Promise<{ error?: string; id?: string }> {
  const { supabase, me, staff, org } = await loadOrg(input.org);
  const title = input.title.trim();
  if (!title) return { error: "Give the campaign a name." };
  if (!isDate(input.event_date)) return { error: "Choose the event date." };
  if (!input.ministry) return { error: "Choose who this is for." };
  const items = input.items.map((i) => ({ ...i, air_dates: [...new Set(i.air_dates.filter(isDate))].sort() }));
  if (items.length === 0) return { error: "Choose at least one format." };
  const noDates = items.find((i) => i.air_dates.length === 0);
  if (noDates) return { error: "Every format needs at least one air date." };

  // You can request for your own ministries; the media team can request for any.
  if (!staff) {
    const { data: mine } = await supabase.from("ministry_members").select("ministry_id")
      .eq("member_id", me.id).eq("status", "confirmed").eq("ministry_id", input.ministry);
    if (!mine?.length) return { error: "You can only request for your own ministries." };
  }

  const ids = items.map((i) => i.format);
  const [{ data: formats }, { data: deadlines }] = await Promise.all([
    supabase.from("formats").select("*").eq("org_id", org.id).in("id", ids),
    supabase.from("format_deadlines").select("*").eq("org_id", org.id).in("format_id", ids).order("days_before", { ascending: false }),
  ]);
  const byId = new Map((formats ?? []).map((f) => [f.id, f]));
  if (items.some((i) => !byId.has(i.format))) return { error: "One of those formats no longer exists. Reload and try again." };

  const now = today();
  const rush = items.some((i) => tooSoon(i.air_dates[0], byId.get(i.format)!.request_days, now));
  const credits = items.reduce((a, i) => a + Number(byId.get(i.format)!.cost), 0);

  const { data: camp, error } = await supabase.from("campaigns").insert({
    org_id: org.id, ministry_id: input.ministry, title, event_date: input.event_date,
    where_text: input.where_text.trim(), audience: input.audience.trim(), contact: input.contact.trim(), message: input.message.trim(),
    requested_on: now, requested_by: me.id, rush, extra: rush ? "pending" : null, credits_needed: credits,
  }).select("id").single();
  if (error || !camp) return { error: error?.message ?? "That didn’t save." };

  for (const i of items) {
    const fm = byId.get(i.format)!;
    const { data: d, error: e2 } = await supabase.from("designs").insert({
      org_id: org.id, campaign_id: camp.id, format_id: fm.id, name: fm.name, cost: fm.cost,
      designer_member_id: fm.lead_member_id, air_dates: i.air_dates, answer: i.answer.trim(),
    }).select("id").single();
    if (e2 || !d) return { error: e2?.message ?? "A design didn’t save.", id: camp.id };
    const steps = (deadlines ?? []).filter((x) => x.format_id === fm.id);
    for (const [n, st] of steps.entries()) {
      const { data: t } = await supabase.from("tasks").insert({
        org_id: org.id, design_id: d.id, name: st.name, due: addDays(i.air_dates[0], -st.days_before), sort: n,
      }).select("id").single();
      if (t && st.items.length) {
        await supabase.from("task_items").insert(st.items.map((name, k) => ({ org_id: org.id, task_id: t.id, name, sort: k })));
      }
    }
  }
  revalidatePath(`/o/${org.id}`, "layout");
  return { id: camp.id };
}

// ---- Campaign page actions (media team) ----
async function team(f: FormData) {
  const ctx = await loadOrg(s(f, "org"));
  if (!ctx.staff) throw new Error("Only the media team can change this.");
  return ctx;
}
function back(f: FormData) {
  const org = s(f, "org"), c = s(f, "campaign");
  revalidatePath(`/o/${org}`, "layout");
  redirect(`/o/${org}/campaigns/${c}${s(f, "design") ? `#d-${s(f, "design")}` : ""}`);
}

export async function setDesign(f: FormData) {
  const { supabase } = await team(f);
  const status = s(f, "status");
  await supabase.from("designs").update({
    status: (["requested", "working", "review", "done", "declined"].includes(status) ? status : "requested") as "requested",
    designer_member_id: s(f, "designer") || null,
  }).eq("id", s(f, "design"));
  back(f);
}
export async function toggleTask(f: FormData) {
  const { supabase } = await team(f);
  await supabase.from("tasks").update({ done: s(f, "done") === "1" }).eq("id", s(f, "task"));
  back(f);
}
export async function toggleItem(f: FormData) {
  const { supabase } = await team(f);
  await supabase.from("task_items").update({ done: s(f, "done") === "1" }).eq("id", s(f, "item"));
  back(f);
}
export async function setItemDue(f: FormData) {
  const { supabase } = await team(f);
  const due = s(f, "due");
  await supabase.from("task_items").update({ due: isDate(due) ? due : null }).eq("id", s(f, "item"));
  back(f);
}
export async function addItem(f: FormData) {
  const { supabase, org } = await team(f);
  if (s(f, "name")) await supabase.from("task_items").insert({ org_id: org.id, task_id: s(f, "task"), name: s(f, "name"), sort: 99 });
  back(f);
}
export async function setLead(f: FormData) {
  const { supabase } = await team(f);
  await supabase.from("campaigns").update({ lead_member_id: s(f, "lead") || null }).eq("id", s(f, "campaign"));
  back(f);
}
// Approve or decline a rush or over-budget request (admins and managers).
export async function decide(f: FormData) {
  const { supabase, me } = await team(f);
  if (!me.is_admin && !me.is_manager) throw new Error("Only admins and managers can approve.");
  const ok = s(f, "decision") === "approve";
  await supabase.from("campaigns").update({ extra: ok ? "approved" : "denied" }).eq("id", s(f, "campaign"));
  back(f);
}

// Discussion: anyone who can see the campaign can post.
export async function post(f: FormData) {
  const { supabase, me, org } = await loadOrg(s(f, "org"));
  const body = s(f, "body");
  if (body) {
    await supabase.from("posts").insert({ org_id: org.id, campaign_id: s(f, "campaign"), design_id: s(f, "design") || null, author_member_id: me.id, body });
  }
  back(f);
}
