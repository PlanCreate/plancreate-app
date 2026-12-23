import Link from "next/link";
import { notFound } from "next/navigation";
import { loadOrg } from "@/lib/org";
import { fmt, today } from "@/lib/dates";
import * as A from "../actions";

export default async function Campaign({ params, searchParams }: {
  params: Promise<{ org: string; id: string }>;
  searchParams: Promise<{ new?: string }>;
}) {
  const { org: oid, id } = await params;
  const q = await searchParams;
  const { supabase, me, staff } = await loadOrg(oid);
  const { data: c } = await supabase.from("campaigns").select("*").eq("id", id).eq("org_id", oid).maybeSingle();
  if (!c) notFound();
  const [{ data: min }, { data: designs }, { data: people }, { data: posts }] = await Promise.all([
    supabase.from("ministries").select("name").eq("id", c.ministry_id).maybeSingle(),
    supabase.from("designs").select("*").eq("campaign_id", id).order("created_at"),
    supabase.from("members").select("id,name,email,is_team,is_manager,is_admin").eq("org_id", oid),
    supabase.from("posts").select("*").eq("campaign_id", id).order("created_at"),
  ]);
  const dIds = (designs ?? []).map((d) => d.id);
  const { data: tasks } = dIds.length ? await supabase.from("tasks").select("*").in("design_id", dIds).order("sort") : { data: [] };
  const tIds = (tasks ?? []).map((t) => t.id);
  const { data: items } = tIds.length ? await supabase.from("task_items").select("*").in("task_id", tIds).order("sort") : { data: [] };
  const who = (mid: string | null) => { const p = (people ?? []).find((x) => x.id === mid); return p ? p.name || p.email : ""; };
  const team = (people ?? []).filter((p) => p.is_team || p.is_manager || p.is_admin);
  const boss = me.is_admin || me.is_manager;
  const now = today();
  const H = (extra?: Record<string, string>) => (
    <>
      <input type="hidden" name="org" value={oid} />
      <input type="hidden" name="campaign" value={id} />
      {extra && Object.entries(extra).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
    </>
  );
  const STATUS = [["requested", "Requested"], ["working", "In progress"], ["review", "In review"], ["done", "Done"], ["declined", "Declined"]];

  return (
    <>
      <div className="bar0 g" style={{ gap: 6 }}>
        <Link href={`/o/${oid}/campaigns`} className="mute">← Campaigns</Link>
        <h1 style={{ color: c.extra === "pending" || c.extra === "denied" ? "var(--hot)" : undefined }}>{c.title}</h1>
        <p className="mute">{min?.name} · event {fmt(c.event_date, { weekday: "long", month: "long", day: "numeric" })}{c.where_text ? ` · ${c.where_text}` : ""} · requested by {who(c.requested_by)} on {fmt(c.requested_on)}</p>
      </div>
      <div className="pad g" style={{ gap: 18 }}>
        {q.new && <p className="note ok" role="status">Request sent. The media team has it, and its deadlines are set.</p>}
        {c.extra === "pending" && (
          <div className="err g" style={{ gap: 8 }}>
            <b>{c.rush ? "Rush request" : "Request for additional credits"}: waiting for approval.</b>
            <span>{c.rush ? "At least one format was requested after its request deadline." : "This is over the budget."} Design won’t start until an admin or manager approves it.</span>
            {staff && boss && (
              <form action={A.decide} className="row">
                {H()}
                <button className="pri" name="decision" value="approve">Make an exception and approve</button>
                <button name="decision" value="decline">Decline</button>
              </form>
            )}
          </div>
        )}
        {c.extra === "denied" && <p className="err"><b>This request wasn’t approved.</b></p>}

        <div className="two">
          {c.audience && <p><span className="mute">Who it’s for</span><br />{c.audience}</p>}
          {c.contact && <p><span className="mute">Contact</span><br />{c.contact}</p>}
          {staff ? (
            <form action={A.setLead} className="row" style={{ alignItems: "end" }}>
              {H()}
              <label>Lead designer
                <select name="lead" defaultValue={c.lead_member_id ?? ""}>
                  <option value="">Nobody yet</option>
                  {team.map((p) => <option key={p.id} value={p.id}>{p.name || p.email}</option>)}
                </select>
              </label>
              <button>Save</button>
            </form>
          ) : c.lead_member_id && <p><span className="mute">Lead designer</span><br />{who(c.lead_member_id)}</p>}
        </div>
        {c.message && <p style={{ whiteSpace: "pre-wrap" }}>{c.message}</p>}

        <div style={{ display: "grid", gridTemplateColumns: "minmax(0,3fr) minmax(280px,2fr)", gap: 20, alignItems: "start" }}>
          <section className="g">
            <h2>Designs</h2>
            {(designs ?? []).map((d) => {
              const ts = (tasks ?? []).filter((t) => t.design_id === d.id);
              return (
                <article key={d.id} id={`d-${d.id}`} className="set" style={{ opacity: d.status === "declined" ? 0.6 : 1 }}>
                  <div className="row sp">
                    <h3>{d.name}</h3>
                    {!staff && <span className="mute">{STATUS.find((x) => x[0] === d.status)?.[1]}</span>}
                  </div>
                  <small className="mute">Airs {d.air_dates.map((a) => fmt(a)).join(", ")}</small>
                  {d.answer && <p style={{ whiteSpace: "pre-wrap" }}>{d.answer}</p>}
                  {staff && (
                    <form action={A.setDesign} className="row" style={{ alignItems: "end" }}>
                      {H({ design: d.id })}
                      <label>Status<select name="status" defaultValue={d.status}>{STATUS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
                      <label>Designer<select name="designer" defaultValue={d.designer_member_id ?? ""}><option value="">Nobody yet</option>{team.map((p) => <option key={p.id} value={p.id}>{p.name || p.email}</option>)}</select></label>
                      <button>Save</button>
                    </form>
                  )}
                  {ts.length > 0 && (
                    <div className="g" style={{ gap: 6 }}>
                      <b>Deadlines</b>
                      {ts.map((t) => {
                        const its = (items ?? []).filter((x) => x.task_id === t.id);
                        const late = !t.done && t.due && t.due < now;
                        return (
                          <div key={t.id} className="g" style={{ gap: 4, borderTop: "1px solid var(--line)", paddingTop: 6 }}>
                            <div className="row sp">
                              {staff ? (
                                <form action={A.toggleTask}>{H({ design: d.id, task: t.id, done: t.done ? "0" : "1" })}
                                  <button className="lnk" style={{ textDecoration: "none", fontWeight: 600 }} aria-pressed={t.done}>
                                    {t.done ? "☑" : "☐"} <span style={{ textDecoration: t.done ? "line-through" : undefined }}>{t.name}</span>
                                  </button>
                                </form>
                              ) : <span style={{ fontWeight: 600 }}>{t.done ? "✓ " : ""}{t.name}</span>}
                              <span className={late ? "hot" : "mute"}>{t.due ? fmt(t.due) : ""}{late ? " · late" : ""}</span>
                            </div>
                            {its.map((it) => {
                              const itLate = !it.done && it.due && it.due < now;
                              return (
                                <div key={it.id} className="row sp" style={{ paddingLeft: 22 }}>
                                  {staff ? (
                                    <form action={A.toggleItem}>{H({ design: d.id, item: it.id, done: it.done ? "0" : "1" })}
                                      <button className="lnk" style={{ textDecoration: "none" }} aria-pressed={it.done}>{it.done ? "☑" : "☐"} <span style={{ textDecoration: it.done ? "line-through" : undefined }}>{it.name}</span></button>
                                    </form>
                                  ) : <span>{it.done ? "✓ " : ""}{it.name}</span>}
                                  {staff ? (
                                    <form action={A.setItemDue} className="row" style={{ gap: 4 }}>{H({ design: d.id, item: it.id })}
                                      <input type="date" name="due" defaultValue={it.due ?? ""} aria-label={`Due date for ${it.name}`} style={{ width: 150, minHeight: 34, padding: "4px 6px", borderColor: itLate ? "var(--hot)" : undefined }} />
                                      <button style={{ minHeight: 34, padding: "4px 10px" }}>Set</button>
                                    </form>
                                  ) : it.due && <small className={itLate ? "hot" : "mute"}>{fmt(it.due)}</small>}
                                </div>
                              );
                            })}
                            {staff && (
                              <form action={A.addItem} className="row" style={{ paddingLeft: 22, gap: 6 }}>{H({ design: d.id, task: t.id })}
                                <input name="name" placeholder="Add a checklist item" aria-label={`Add a checklist item to ${t.name}`} style={{ flex: 1, minHeight: 34, padding: "4px 8px" }} />
                                <button style={{ minHeight: 34, padding: "4px 10px" }}>Add</button>
                              </form>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </article>
              );
            })}
          </section>

          <section className="set" aria-labelledby="talk">
            <h2 id="talk">Discussion</h2>
            {(posts ?? []).length === 0 && <p className="mute">Nothing yet. Questions, feedback and proof links go here.</p>}
            {(posts ?? []).map((p) => (
              <div key={p.id} className="g" style={{ gap: 2, borderTop: "1px solid var(--line)", paddingTop: 8 }}>
                <small><b>{who(p.author_member_id) || "Someone"}</b> <span className="mute">· {new Date(p.created_at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Denver" })}{p.design_id ? ` · ${(designs ?? []).find((d) => d.id === p.design_id)?.name ?? ""}` : ""}</span></small>
                <p style={{ whiteSpace: "pre-wrap" }}>{linkify(p.body)}</p>
                {embeds(p.body).map((src) => (
                  <iframe key={src} src={src} title="Proof" loading="lazy" allow="autoplay; fullscreen; picture-in-picture" allowFullScreen
                    style={{ width: "100%", aspectRatio: "16 / 9", border: 0, borderRadius: 6, background: "#000" }} />
                ))}
              </div>
            ))}
            <form action={A.post} className="g" style={{ gap: 8 }}>
              {H()}
              <label>Add to the discussion<textarea name="body" rows={3} required placeholder="Paste a YouTube, Vimeo or Google Drive link for proofing" /></label>
              {(designs ?? []).length > 1 && (
                <label>About<select name="design" defaultValue=""><option value="">The whole campaign</option>{(designs ?? []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
              )}
              <div><button className="pri">Post</button></div>
            </form>
          </section>
        </div>
      </div>
    </>
  );
}

// Links become clickable.
function linkify(text: string) {
  return text.split(/(https?:\/\/[^\s]+)/g).map((part, i) =>
    /^https?:\/\//.test(part) ? <a key={i} href={part} target="_blank" rel="noopener noreferrer">{part}</a> : part,
  );
}

// YouTube, Vimeo and Google Drive links also play right in the discussion.
function embeds(text: string): string[] {
  const out: string[] = [];
  for (const u of text.match(/https?:\/\/[^\s]+/g) ?? []) {
    let m;
    if ((m = u.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/)([\w-]{6,})/))) out.push(`https://www.youtube-nocookie.com/embed/${m[1]}`);
    else if ((m = u.match(/vimeo\.com\/(?:video\/)?(\d+)(?:\/(\w+))?/))) out.push(`https://player.vimeo.com/video/${m[1]}${m[2] ? `?h=${m[2]}` : ""}`);
    else if ((m = u.match(/drive\.google\.com\/file\/d\/([\w-]+)/))) out.push(`https://drive.google.com/file/d/${m[1]}/preview`);
  }
  return [...new Set(out)];
}
