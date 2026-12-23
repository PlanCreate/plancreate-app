import { loadOrg } from "@/lib/org";
import { today } from "@/lib/dates";
import { RequestForm } from "./form";

export default async function Request({ params }: { params: Promise<{ org: string }> }) {
  const { org: id } = await params;
  const { supabase, org, me, staff, w } = await loadOrg(id);
  const [{ data: allMins }, { data: mine }, { data: formats }, { data: secs }] = await Promise.all([
    supabase.from("ministries").select("id,name").eq("org_id", id).order("name"),
    supabase.from("ministry_members").select("ministry_id").eq("member_id", me.id).eq("status", "confirmed"),
    supabase.from("formats").select("id,name,cost,request_days,ask,section_id").eq("org_id", id).order("sort").order("created_at"),
    supabase.from("format_sections").select("id,name").eq("org_id", id).order("sort").order("created_at"),
  ]);
  const myIds = new Set((mine ?? []).map((x) => x.ministry_id));
  // Your own ministries first; the media team can also request for any other.
  const ministries = (allMins ?? [])
    .filter((m) => staff || myIds.has(m.id))
    .map((m) => ({ ...m, mine: myIds.has(m.id) }))
    .sort((a, b) => Number(b.mine) - Number(a.mine) || a.name.localeCompare(b.name));
  return (
    <>
      <div className="bar0">
        <h1>New request</h1>
        <p className="mute" style={{ marginTop: 4 }}>Tell the team about your event, then choose what you need and when it airs.</p>
      </div>
      <div className="pad">
        {ministries.length === 0 ? (
          <p className="note">You’re not in a {w.ministry} yet. Ask an admin to add you.</p>
        ) : (formats ?? []).length === 0 ? (
          <p className="note">The media team hasn’t added any formats yet.</p>
        ) : (
          <RequestForm org={id} today={today()} ministries={ministries} formats={(formats ?? []).map((f) => ({ ...f, cost: Number(f.cost) }))} sections={secs ?? []}
            word={w.ministry} showCost={org.charge} />
        )}
      </div>
    </>
  );
}
