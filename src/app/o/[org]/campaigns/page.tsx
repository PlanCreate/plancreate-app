import Link from "next/link";
import { loadOrg } from "@/lib/org";
import { addDays, fmt, isDate, today } from "@/lib/dates";

export default async function Campaigns({ params, searchParams }: {
  params: Promise<{ org: string }>;
  searchParams: Promise<{ all?: string; m?: string; d?: string }>;
}) {
  const { org: id } = await params;
  const q = await searchParams;
  const { supabase, org, me, staff, w } = await loadOrg(id);
  const now = today();
  // Users see the campaigns they asked for by default; a checkbox shows every campaign they can see.
  const showAll = staff ? q.all !== "0" : q.all === "1";

  const [{ data: camps }, { data: mins }, { data: designs }] = await Promise.all([
    supabase.from("campaigns").select("*").eq("org_id", id).order("event_date"),
    supabase.from("ministries").select("id,name").eq("org_id", id),
    supabase.from("designs").select("id,campaign_id,name,air_dates,status").eq("org_id", id),
  ]);
  const minName = (mid: string) => (mins ?? []).find((m) => m.id === mid)?.name ?? "";
  let list = (camps ?? []).filter((c) => showAll || c.requested_by === me.id);
  const visibleIds = new Set(list.map((c) => c.id));
  const airs = new Map<string, string[]>(); // date -> "Campaign: Design"
  for (const d of designs ?? []) {
    if (!visibleIds.has(d.campaign_id) || d.status === "declined") continue;
    const c = list.find((x) => x.id === d.campaign_id)!;
    for (const a of d.air_dates) airs.set(a, [...(airs.get(a) ?? []), `${c.title}: ${d.name}`]);
  }
  if (isDate(q.d)) list = list.filter((c) => (designs ?? []).some((d) => d.campaign_id === c.id && d.air_dates.includes(q.d!)));
  const upcoming = list.filter((c) => c.event_date >= now);
  const past = list.filter((c) => c.event_date < now).reverse();

  // Month calendar
  const month = q.m && /^\d{4}-\d{2}$/.test(q.m) ? q.m : now.slice(0, 7);
  const first = `${month}-01`;
  const start = addDays(first, -new Date(first + "T12:00:00Z").getUTCDay());
  const cells = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  const shift = (n: number) => { const [y, m] = month.split("-").map(Number); const t = new Date(Date.UTC(y, m - 1 + n, 1)); return t.toISOString().slice(0, 7); };
  const keep = (extra: Record<string, string>) => {
    const p = new URLSearchParams({ ...(q.all ? { all: q.all } : {}), m: month, ...extra });
    return `?${p.toString()}`;
  };

  const row = (c: NonNullable<typeof camps>[number]) => {
    const held = c.extra === "pending" || c.extra === "denied";
    const ds = (designs ?? []).filter((d) => d.campaign_id === c.id);
    return (
      <Link key={c.id} href={`/o/${id}/campaigns/${c.id}`} className="set" style={{ textDecoration: "none", gap: 4, borderColor: held ? "var(--hot)" : undefined }}>
        <div className="row sp">
          <b style={{ color: held ? "var(--hot)" : undefined }}>{c.title}</b>
          <span className="mute">{fmt(c.event_date)}</span>
        </div>
        <small className="mute">{minName(c.ministry_id)} · {ds.map((d) => d.name).join(", ") || "no designs"}</small>
        {c.extra === "pending" && <small className="hot"><b>{c.rush ? "Rush request" : "Request for additional credits"}</b>, waiting for approval</small>}
        {c.extra === "denied" && <small className="hot"><b>Not approved</b></small>}
      </Link>
    );
  };

  return (
    <>
      <div className="bar0 row sp">
        <h1>Campaigns</h1>
        <Link className="btn pri" href={`/o/${id}/request`}>New request</Link>
      </div>
      <div className="pad" style={{ display: "grid", gridTemplateColumns: "minmax(0,2fr) minmax(260px,1fr)", gap: 20 }}>
        <div className="g">
          <div className="row sp">
            <nav className="row" aria-label="Which campaigns">
              <Link href={`?all=0&m=${month}`} aria-current={!showAll ? "page" : undefined} style={{ fontWeight: !showAll ? 700 : 400 }}>My requests</Link>
              <span className="mute">·</span>
              <Link href={`?all=1&m=${month}`} aria-current={showAll ? "page" : undefined} style={{ fontWeight: showAll ? 700 : 400 }}>
                {staff ? "All campaigns" : `Everything in my ${w.ministries}`}
              </Link>
            </nav>
            {isDate(q.d) && <span>Airing {fmt(q.d)} · <Link href={keep({})}>show all dates</Link></span>}
          </div>
          {upcoming.length === 0 && <p className="mute">No upcoming campaigns{showAll ? "" : " that you requested"}. <Link href={`/o/${id}/request`}>Make a request</Link>.</p>}
          {upcoming.map(row)}
          {past.length > 0 && (
            <details>
              <summary className="mute">Past campaigns ({past.length})</summary>
              <div className="g" style={{ marginTop: 10 }}>{past.map(row)}</div>
            </details>
          )}
        </div>
        <aside className="set" style={{ alignSelf: "start" }}>
          <div className="row sp">
            <Link href={keep({ m: shift(-1) })} aria-label="Previous month">‹</Link>
            <b>{fmt(first, { month: "long", year: "numeric" })}</b>
            <Link href={keep({ m: shift(1) })} aria-label="Next month">›</Link>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 3, textAlign: "center", fontSize: 14 }}>
            {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => <small key={i} className="mute">{d}</small>)}
            {cells.map((d) => {
              const on = airs.get(d);
              const inMonth = d.startsWith(month);
              return (
                <Link key={d} href={keep({ d })} title={on ? on.join("\n") : undefined}
                  aria-label={`${fmt(d)}${on ? `, ${on.length} airing` : ""}`}
                  style={{ padding: "6px 0", borderRadius: 5, textDecoration: "none", opacity: inMonth ? 1 : 0.35,
                    background: on ? "var(--accent)" : d === now ? "var(--tint)" : undefined, fontWeight: on || d === now ? 700 : 400,
                    outline: q.d === d ? "2px solid var(--head)" : undefined }}>
                  {Number(d.slice(8))}
                </Link>
              );
            })}
          </div>
          <small className="mute">Highlighted days have something airing. Click a day to see what.</small>
        </aside>
      </div>
    </>
  );
}
