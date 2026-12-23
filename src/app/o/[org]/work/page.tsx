import Link from "next/link";
import { redirect } from "next/navigation";
import { loadOrg } from "@/lib/org";
import { addDays, fmt, today } from "@/lib/dates";

// My work: every open deadline on designs I'm the designer for, soonest first.
// Managers and admins see the whole team, grouped by person, and can switch to just their own.
export default async function Work({ params, searchParams }: {
  params: Promise<{ org: string }>;
  searchParams: Promise<{ who?: string }>;
}) {
  const { org: id } = await params;
  const q = await searchParams;
  const { supabase, me, staff } = await loadOrg(id);
  if (!staff) redirect(`/o/${id}/campaigns`);
  const boss = me.is_admin || me.is_manager;
  const mineOnly = !boss || q.who === "me";
  const now = today();

  const [{ data: people }, { data: designs }] = await Promise.all([
    supabase.from("members").select("id,name,email,is_team,is_manager,is_admin").eq("org_id", id),
    supabase.from("designs").select("id,name,campaign_id,designer_member_id,status,air_dates").eq("org_id", id).not("status", "in", "(done,declined)"),
  ]);
  const ds = (designs ?? []).filter((d) => !mineOnly || d.designer_member_id === me.id);
  const dIds = ds.map((d) => d.id);
  const campIds = [...new Set(ds.map((d) => d.campaign_id))];
  const [{ data: tasks }, { data: camps }] = await Promise.all([
    dIds.length ? supabase.from("tasks").select("*").in("design_id", dIds).eq("done", false).order("due") : Promise.resolve({ data: [] as never[] }),
    campIds.length ? supabase.from("campaigns").select("id,title,extra").in("id", campIds) : Promise.resolve({ data: [] as never[] }),
  ]);
  const camp = (cid: string) => (camps ?? []).find((c) => c.id === cid);
  const name = (mid: string | null) => { const p = (people ?? []).find((x) => x.id === mid); return p ? p.name || p.email : "Not assigned"; };
  // Held requests (rush or over budget) don't show until they're approved.
  const open = (tasks ?? []).filter((t) => { const d = ds.find((x) => x.id === t.design_id)!; const c = camp(d.campaign_id); return c && c.extra !== "pending" && c.extra !== "denied"; });

  const groups: [string, (t: (typeof open)[number]) => boolean][] = [
    ["Late", (t) => !!t.due && t.due < now],
    ["Today", (t) => t.due === now],
    ["This week", (t) => !!t.due && t.due > now && t.due <= addDays(now, 7)],
    ["Coming up", (t) => !t.due || t.due > addDays(now, 7)],
  ];
  const list = (ts: typeof open, showWho: boolean) => groups.map(([label, test]) => {
    const g = ts.filter(test);
    if (!g.length) return null;
    return (
      <section key={label} className="g" style={{ gap: 6 }}>
        <h3 className={label === "Late" ? "hot" : undefined}>{label} <span className="mute">({g.length})</span></h3>
        {g.map((t) => {
          const d = ds.find((x) => x.id === t.design_id)!;
          return (
            <Link key={t.id} href={`/o/${id}/campaigns/${d.campaign_id}#d-${d.id}`} className="set row sp" style={{ textDecoration: "none", padding: "10px 14px" }}>
              <span><b>{t.name}</b> · {d.name} <span className="mute">for {camp(d.campaign_id)?.title}</span>{showWho ? <span className="mute"> · {name(d.designer_member_id)}</span> : null}</span>
              <span className={t.due && t.due < now ? "hot" : "mute"}>{t.due ? fmt(t.due) : "No date"}</span>
            </Link>
          );
        })}
      </section>
    );
  });

  const byPerson = new Map<string, typeof open>();
  for (const t of open) {
    const k = ds.find((x) => x.id === t.design_id)!.designer_member_id ?? "";
    byPerson.set(k, [...(byPerson.get(k) ?? []), t]);
  }

  return (
    <>
      <div className="bar0 row sp">
        <h1>{mineOnly ? "My work" : "Team work"}</h1>
        {boss && (
          <nav className="row">
            <Link href="?who=me" style={{ fontWeight: mineOnly ? 700 : 400 }}>Just mine</Link>
            <span className="mute">·</span>
            <Link href="?" style={{ fontWeight: !mineOnly ? 700 : 400 }}>Whole team</Link>
          </nav>
        )}
      </div>
      <div className="pad g" style={{ gap: 18 }}>
        {open.length === 0 && <p className="mute">Nothing open. {mineOnly ? "When you’re the designer on a request, its deadlines show up here." : ""}</p>}
        {mineOnly ? list(open, false) : [...byPerson.entries()]
          .sort((a, b) => name(a[0]).localeCompare(name(b[0])))
          .map(([pid, ts]) => (
            <details key={pid || "none"} open className="set">
              <summary><b>{name(pid || null)}</b> <span className="mute">· {ts.length} open{ts.some((t) => t.due && t.due < now) ? " · some late" : ""}</span></summary>
              <div className="g" style={{ marginTop: 10 }}>{list(ts, false)}</div>
            </details>
          ))}
      </div>
    </>
  );
}
