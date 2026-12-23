import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { loadOrg, setupSteps } from "@/lib/org";
import * as A from "../actions";
import { Arrange } from "../arrange";

const TABS = ["general", "team", "formats", "ministries", "users", "look"] as const;

export default async function Setup({ params, searchParams }: {
  params: Promise<{ org: string; tab: string }>;
  searchParams: Promise<{ ok?: string; err?: string; step?: string }>;
}) {
  const { org: id, tab } = await params;
  const q = await searchParams;
  if (!TABS.includes(tab as (typeof TABS)[number])) notFound();
  const ctx = await loadOrg(id);
  if (!ctx.admin) redirect(`/o/${id}/campaigns`);
  const { org, w } = ctx;
  const names: Record<string, string> = { general: "General", team: "Team", formats: "Formats", ministries: w.Ministries, users: "Users", look: "Look" };

  // Mark Team and Users when someone there hasn't been sent an invitation yet.
  // Someone on the team who also requests for a ministry counts on both tabs; one invitation covers both.
  const [{ data: notSent }, { data: inMin }] = await Promise.all([
    ctx.supabase.from("members").select("id,is_team,is_manager,is_admin").eq("org_id", id).is("user_id", null).is("invited_at", null),
    ctx.supabase.from("ministry_members").select("member_id").eq("org_id", id),
  ]);
  const inAny = new Set((inMin ?? []).map((x) => x.member_id));
  const waiting = {
    team: (notSent ?? []).filter((m) => m.is_team || m.is_manager || m.is_admin).length,
    users: (notSent ?? []).filter((m) => inAny.has(m.id)).length,
  };

  // Step bar while setup is unfinished.
  let bar = null;
  if (!org.setup_done) {
    const S = await setupSteps(id);
    const cur = q.step ? Math.min(Math.max(Number(q.step) - 1, 0), S.length - 1) : S.findIndex((x) => x.tab === tab);
    if (cur >= 0) {
      const nx = cur + 1 < S.length ? cur + 1 : -1;
      bar = (
        <div className="note row sp" style={{ border: "2px solid var(--accent)", marginBottom: 14 }}>
          <span><b>Step {cur + 1} of {S.length}:</b> {S[cur].title}{S[cur].done ? " ✓ done" : ""}</span>
          <span className="row">
            <Link className="btn" href={`/o/${id}/begin`}>All steps</Link>
            {nx >= 0 && <Link className={`btn ${S[cur].done ? "pri" : ""}`} href={`/o/${id}/setup/${S[nx].tab}?step=${nx + 1}`}>Next: step {nx + 1}</Link>}
          </span>
        </div>
      );
    }
  }

  const hidden = (
    <>
      <input type="hidden" name="org" value={id} />
      {q.step && <input type="hidden" name="step" value={q.step} />}
    </>
  );

  return (
    <>
      {bar}
      <div className="bar0"><h1>Setup</h1></div>
      <div className="pad">
        <nav className="tabs" aria-label="Setup sections">
          {TABS.map((t) => (
            <Link key={t} href={`/o/${id}/setup/${t}`} aria-current={t === tab ? "page" : undefined}>
              {names[t]}
              {(t === "team" || t === "users") && waiting[t] > 0 && (
                <span className="star" data-tip={`${waiting[t]} not invited yet`} aria-label={`, ${waiting[t]} not invited yet`}>*</span>
              )}
            </Link>
          ))}
        </nav>
        {q.ok && <p className="note ok" role="status" style={{ marginBottom: 14 }}>{q.ok}</p>}
        {q.err && <p className="err" role="alert" style={{ marginBottom: 14 }}>{q.err}</p>}
        {tab === "general" && <General ctx={ctx} hidden={hidden} />}
        {tab === "team" && <Team ctx={ctx} hidden={hidden} />}
        {tab === "formats" && <Formats ctx={ctx} hidden={hidden} />}
        {tab === "ministries" && <Ministries ctx={ctx} hidden={hidden} />}
        {tab === "users" && <Users ctx={ctx} hidden={hidden} />}
        {tab === "look" && <Look ctx={ctx} hidden={hidden} />}
      </div>
    </>
  );
}

type Ctx = Awaited<ReturnType<typeof loadOrg>>;
type P = { ctx: Ctx; hidden: React.ReactNode };

function General({ ctx, hidden }: P) {
  const { org, w } = ctx;
  const f = org.features as Record<string, boolean>;
  return (
    <form action={A.saveGeneral} className="g" style={{ maxWidth: 720 }}>
      {hidden}
      <label>Organization name<input name="name" defaultValue={org.name} required /></label>
      <fieldset className="set"><legend><b>Used for</b></legend>
        <label className="chk"><input type="radio" name="mode" value="church" defaultChecked={org.mode === "church"} /> A church: ministries make requests</label>
        <label className="chk"><input type="radio" name="mode" value="business" defaultChecked={org.mode === "business"} /> A creative studio: clients make requests</label>
      </fieldset>
      <fieldset className="set"><legend><b>Credits</b></legend>
        <label className="chk"><input type="checkbox" name="charge" defaultChecked={org.charge} /> {w.Ministries} spend credits from a budget</label>
        <small className="mute">Off: every request still has a cost in credits, so you can see what each {w.ministry} uses in the Credit bank. They just don’t spend it.</small>
        <label>Budgets are set per
          <select name="period" defaultValue={org.period}><option value="month">Month</option><option value="quarter">Quarter</option><option value="year">Year</option></select>
        </label>
        <label>Who sees budgets and fees
          <select name="money_view" defaultValue={org.money_view}>
            <option value="admins">Admins only</option><option value="managers">Admins and managers</option><option value="team">The whole media team</option>
          </select>
        </label>
      </fieldset>
      <fieldset className="set"><legend><b>Turn features on or off</b></legend>
        <label className="chk"><input type="checkbox" name="f_time" defaultChecked={f.time} /> Time tracking</label>
        <label className="chk"><input type="checkbox" name="f_retainer" defaultChecked={f.retainer} /> Retainers and contract years</label>
        <label className="chk"><input type="checkbox" name="f_nudge" defaultChecked={f.nudge} /> Reply reminders after 8 work hours</label>
        <label className="chk"><input type="checkbox" name="f_away" defaultChecked={f.away} /> Out of office</label>
      </fieldset>
      <label>Roles on your team, separated by commas
        <input name="jobs" defaultValue={org.jobs.join(", ")} placeholder="Graphic designer, Motion graphic designer, Videographer/editor" />
      </label>
      <input type="hidden" name="head_color" value={org.head_color ?? ""} />
      <div><button className="pri">Save</button></div>
    </form>
  );
}

async function Team({ ctx, hidden }: P) {
  const { supabase, org, me } = ctx;
  const { data: people } = await supabase.from("members").select("*").eq("org_id", org.id)
    .or("is_team.eq.true,is_manager.eq.true,is_admin.eq.true").order("name");
  const [{ data: mins }, { data: links }] = await Promise.all([
    supabase.from("ministries").select("id,name").eq("org_id", org.id),
    supabase.from("ministry_members").select("ministry_id,member_id").eq("org_id", org.id).eq("status", "confirmed"),
  ]);
  const requestsFor = (mid: string) => (links ?? []).filter((l) => l.member_id === mid)
    .map((l) => (mins ?? []).find((m) => m.id === l.ministry_id)?.name).filter(Boolean);
  const roles = (m?: { jobs: string[] }) => (
    <div className="row">
      {[...new Set([...org.jobs, ...(m?.jobs ?? [])])].map((j) => (
        <label key={j} className="chk"><input type="checkbox" name="jobs" value={j} defaultChecked={m?.jobs.includes(j)} /> {j}</label>
      ))}
      {org.jobs.length === 0 && <small className="mute">Add your team’s roles on the General tab.</small>}
    </div>
  );
  return (
    <div className="g">
      <p className="mute">Check every role a person fills. Managers see everyone’s work. Admins can change setup.</p>
      <InviteBar ctx={ctx} hidden={hidden} tab="team" waiting={(people ?? []).filter((m) => !m.user_id && !m.invited_at).length} />
      {(people ?? []).map((m) => (
        <form key={m.id} action={A.saveMember} className="set">
          {hidden}<input type="hidden" name="member" value={m.id} />
          <div className="two">
            <label>Name<input name="name" defaultValue={m.name} required /></label>
            <label>Email<input value={m.email} disabled /></label>
            <label>Hours a week<input name="hours" type="number" min="0" step="0.5" defaultValue={m.weekly_hours} /></label>
          </div>
          <div className="row">
            <label className="chk"><input type="checkbox" name="is_manager" defaultChecked={m.is_manager} /> Manager</label>
            <label className="chk"><input type="checkbox" name="is_admin" defaultChecked={m.is_admin} disabled={m.id === me.id} /> Admin{m.id === me.id ? " (you)" : ""}</label>
          </div>
          {roles(m)}
          {requestsFor(m.id).length > 0 && <small className="mute">Also requests designs for: {requestsFor(m.id).join(", ")}. Change this on the Users tab.</small>}
          <div className="row">
            <button className="pri">Save</button>
            {m.id !== me.id && <button formAction={A.removeMember}>Remove</button>}
            {!m.user_id && <><small className="mute">{m.invited_at ? "Invited, hasn’t signed in yet." : "Not invited yet."}</small><button className="lnk" formAction={A.reinvite} name="tab" value="team">{m.invited_at ? "Send invite again" : "Send invite"}</button></>}
          </div>
        </form>
      ))}
      <form action={A.addMember} className="set">
        {hidden}
        <h3>Add someone to the media team</h3>
        <div className="two">
          <label>Name<input name="name" required /></label>
          <label>Email<input name="email" type="email" required /></label>
          <label>Hours a week<input name="hours" type="number" min="0" step="0.5" /></label>
        </div>
        <div className="row">
          <label className="chk"><input type="checkbox" name="is_manager" /> Manager</label>
          <label className="chk"><input type="checkbox" name="is_admin" /> Admin</label>
        </div>
        {roles()}
        <label className="chk"><input type="checkbox" name="send_now" defaultChecked={org.setup_done} /> Send their invitation email now</label>
        <div><button className="pri">Add</button></div>
      </form>
    </div>
  );
}

async function Formats({ ctx, hidden }: P) {
  const { supabase, org } = ctx;
  const [{ data: fm }, { data: dl }, { data: team }, { data: secs }] = await Promise.all([
    supabase.from("formats").select("*").eq("org_id", org.id).order("sort").order("created_at"),
    supabase.from("format_deadlines").select("*").eq("org_id", org.id).order("days_before", { ascending: false }),
    supabase.from("members").select("id,name").eq("org_id", org.id).or("is_team.eq.true,is_manager.eq.true").order("name"),
    supabase.from("format_sections").select("*").eq("org_id", org.id).order("sort").order("created_at"),
  ]);
  // Headings in order, with formats under them; formats with no heading come first.
  const loose = (fm ?? []).filter((h) => !h.section_id || !(secs ?? []).some((x) => x.id === h.section_id));
  const groups = [
    ...(loose.length || !(secs ?? []).length ? [{ id: null as string | null, name: (secs ?? []).length ? "No heading" : "Formats", formats: loose }] : []),
    ...(secs ?? []).map((x) => ({ id: x.id as string | null, name: x.name, formats: (fm ?? []).filter((h) => h.section_id === x.id) })),
  ];
  const pick = (name: string, val: string | null, label: string) => (
    <label>{label}
      <select name={name} defaultValue={val ?? ""}>
        <option value="">Nobody yet</option>
        {(team ?? []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
      </select>
    </label>
  );
  return (
    <div className="g">
      <form action={A.addFormat} className="set">
        {hidden}
        <h3>Add a format</h3>
        <div className="two">
          <label>Name<input name="name" required placeholder="Video announcement" /></label>
          <label>Request deadline: days before the first air date<input name="request_days" type="number" min="0" required placeholder="21" /></label>
          <label>Cost in credits<input name="cost" type="number" min="0" step="0.25" placeholder="0" /></label>
          {pick("lead", null, "Default lead")}
          {pick("backup", null, "Back-up")}
          {(secs ?? []).length > 0 && (
            <label>Heading<select name="section" defaultValue={(secs ?? []).at(-1)?.id ?? ""}><option value="">No heading</option>{(secs ?? []).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
          )}
        </div>
        <div><button className="pri">Add format</button></div>
      </form>
      <div className="two" style={{ alignItems: "start" }}>
        {(fm ?? []).length > 0 && (
          <Arrange org={org.id} initial={groups.map((g) => ({ id: g.id, name: g.name, formats: g.formats.map((h) => ({ id: h.id, name: h.name })) }))} />
        )}
        <div className="g">
          <form action={A.addSection} className="set">
            {hidden}
            <h3>Add a heading</h3>
            <div className="row" style={{ alignItems: "end" }}>
              <label style={{ flex: 1 }}>Heading name<input name="name" required placeholder="Video" /></label>
              <button>Add heading</button>
            </div>
          </form>
          {(secs ?? []).map((x) => (
            <form key={x.id} action={A.renameSection} className="row" style={{ alignItems: "end" }}>
              {hidden}<input type="hidden" name="section" value={x.id} />
              <label style={{ flex: 1 }}>Heading<input name="name" defaultValue={x.name} required /></label>
              <button>Rename</button>
              <button formAction={A.removeSection}>Remove</button>
            </form>
          ))}
        </div>
      </div>
      {groups.map((g) => (
        <div key={g.id ?? "none"} className="g">
          {(secs ?? []).length > 0 && <h2 style={{ marginTop: 6 }}>{g.name}</h2>}
      {g.formats.map((h) => {
        const mine = (dl ?? []).filter((d) => d.format_id === h.id);
        return (
          <details key={h.id} className="set">
            <summary><b>{h.name}</b> <span className="mute">· request {h.request_days} days ahead · {h.cost} credits · {mine.length} deadlines</span></summary>
            <form action={A.saveFormat} className="g">
              {hidden}<input type="hidden" name="format" value={h.id} />
              <div className="two">
                <label>Name<input name="name" defaultValue={h.name} required /></label>
                <label>Request deadline (days before)<input name="request_days" type="number" min="0" defaultValue={h.request_days} required /></label>
                <label>Cost in credits<input name="cost" type="number" min="0" step="0.25" defaultValue={h.cost} /></label>
                {pick("lead", h.lead_member_id, "Default lead")}
                {pick("backup", h.backup_member_id, "Back-up")}
                <label>Role<select name="job" defaultValue={h.job ?? ""}><option value="">Any</option>{org.jobs.map((j) => <option key={j}>{j}</option>)}</select></label>
                <label>How many can run on the same day<input name="per_day_cap" type="number" min="1" defaultValue={h.per_day_cap ?? ""} placeholder="No limit" /></label>
                <label>How many a week<input name="per_week_cap" type="number" min="1" defaultValue={h.per_week_cap ?? ""} placeholder="No limit" /></label>
              </div>
              <label>Question on the request form<input name="ask" defaultValue={h.ask} placeholder="What do you need?" /></label>
              <div className="row">
                <label className="chk"><input type="checkbox" name="same_week" defaultChecked={h.same_week_hours !== null} /> Extra requests in the same week take less time:</label>
                <label className="row" style={{ fontWeight: 400 }}><input name="same_week_hours" type="number" min="0" step="0.25" style={{ width: 100 }} defaultValue={h.same_week_hours ?? ""} /> hours each</label>
              </div>
              <div className="row"><button className="pri">Save</button><button formAction={A.removeFormat}>Remove format</button></div>
            </form>
            <div className="g" style={{ gap: 8 }}>
              <h3>Deadlines</h3>
              <table className="list"><tbody>
                <tr><td><b>Request deadline</b></td><td>{h.request_days} days before the first air date</td><td></td></tr>
                {mine.map((d) => (
                  <tr key={d.id}>
                    <td>{d.name}{d.items.length > 0 && <><br /><small className="mute">Checklist: {d.items.join(", ")}</small></>}</td>
                    <td>{d.days_before} days before</td>
                    <td><form action={A.removeDeadline}>{hidden}<input type="hidden" name="deadline" value={d.id} /><button className="lnk">Remove</button></form></td>
                  </tr>
                ))}
              </tbody></table>
              <form action={A.addDeadline} className="two" style={{ alignItems: "end" }}>
                {hidden}<input type="hidden" name="format" value={h.id} />
                <label>Deadline<input name="name" required placeholder="First cut" /></label>
                <label>Days before the air date<input name="days_before" type="number" min="0" required /></label>
                <label>Checklist, separated by commas<input name="items" placeholder="Script, Music" /></label>
                <button>Add a deadline</button>
              </form>
            </div>
          </details>
        );
      })}
        </div>
      ))}
      {(fm ?? []).length === 0 && <p className="mute">No formats yet. Add the first one above.</p>}
    </div>
  );
}

async function Ministries({ ctx, hidden }: P) {
  const { supabase, org, w } = ctx;
  const [{ data: ms }, { data: bs }] = await Promise.all([
    supabase.from("ministries").select("*").eq("org_id", org.id).order("name"),
    supabase.from("ministry_budgets").select("*").eq("org_id", org.id),
  ]);
  const per = { month: "month", quarter: "quarter", year: "year" }[org.period];
  return (
    <div className="g">
      <form action={A.addMinistry} className="set">
        {hidden}
        <h3>Add a {w.ministry}</h3>
        <div className="two">
          <label>Name<input name="name" required placeholder="Kids Ministry" /></label>
          <label>Budget per {per} (credits)<input name="budget" type="number" min="0" placeholder="0" /></label>
        </div>
        <div><button className="pri">Add</button></div>
      </form>
      {(ms ?? []).map((m) => {
        const b = (bs ?? []).find((x) => x.ministry_id === m.id);
        return (
          <form key={m.id} action={A.saveMinistry} className="set">
            {hidden}<input type="hidden" name="ministry" value={m.id} />
            <div className="two" style={{ alignItems: "end" }}>
              <label>Name<input name="name" defaultValue={m.name} required /></label>
              <label>Budget per {per}<input name="budget" type="number" min="0" defaultValue={b?.budget ?? 0} /></label>
              <span className="row"><button className="pri">Save</button><button formAction={A.removeMinistry}>Remove</button></span>
            </div>
          </form>
        );
      })}
    </div>
  );
}

async function Users({ ctx, hidden }: P) {
  const { supabase, org, w } = ctx;
  const [{ data: ms }, { data: mm }, { data: people }] = await Promise.all([
    supabase.from("ministries").select("id,name").eq("org_id", org.id).order("name"),
    supabase.from("ministry_members").select("*").eq("org_id", org.id),
    supabase.from("members").select("id,name,email,user_id,invited_at,is_team,is_manager,is_admin").eq("org_id", org.id),
  ]);
  const who = (id: string) => (people ?? []).find((p) => p.id === id);
  const pending = (mm ?? []).filter((x) => x.status === "pending");
  return (
    <div className="g">
      <p className="mute">Users request designs. They see only their {w.ministries}’ campaigns{org.charge ? " and budgets" : ""}. Someone on your media team can be a user too: add them here with the same email and they keep their team roles.</p>
      <InviteBar ctx={ctx} hidden={hidden} tab="users" waiting={(people ?? []).filter((p) => !p.user_id && !p.invited_at && (mm ?? []).some((x) => x.member_id === p.id)).length} />
      {pending.map((x) => (
        <form key={x.ministry_id + x.member_id} action={A.confirmUser} className="note row sp">
          {hidden}<input type="hidden" name="ministry" value={x.ministry_id} /><input type="hidden" name="member" value={x.member_id} />
          <span><b>{who(x.member_id)?.name || who(x.member_id)?.email}</b> asked to join <b>{(ms ?? []).find((m) => m.id === x.ministry_id)?.name}</b>.</span>
          <span className="row"><button className="pri">Confirm</button><button formAction={A.removeFromMinistry}>Decline</button></span>
        </form>
      ))}
      <form action={A.inviteUser} className="set">
        {hidden}
        <h3>Add a user</h3>
        {(ms ?? []).length === 0 ? <p className="mute">Add your {w.ministries} first.</p> : (
          <>
            <div className="two">
              <label>Name<input name="name" required /></label>
              <label>Email<input name="email" type="email" required /></label>
            </div>
            <fieldset className="g" style={{ border: 0, padding: 0, margin: 0, gap: 6 }}>
              <legend style={{ fontWeight: 500, marginBottom: 6 }}>{w.Ministries} they request for <span className="mute" style={{ fontWeight: 400 }}>(choose one or more)</span></legend>
              <div className="row">{(ms ?? []).map((m) => <label key={m.id} className="chk"><input type="checkbox" name="ministry" value={m.id} /> {m.name}</label>)}</div>
            </fieldset>
            <label className="chk"><input type="checkbox" name="send_now" defaultChecked={org.setup_done} /> Send their invitation email now</label>
            <div><button className="pri">Add user</button></div>
            <small className="mute">The invitation lets them sign in with this email. No password needed.</small>
          </>
        )}
      </form>
      {(ms ?? []).map((m) => {
        const inIt = (mm ?? []).filter((x) => x.ministry_id === m.id && x.status === "confirmed");
        return (
          <section key={m.id} className="set">
            <h3>{m.name}</h3>
            {inIt.length === 0 && <p className="mute">No users yet.</p>}
            {inIt.map((x) => {
              const p = who(x.member_id);
              return (
                <form key={x.member_id} action={A.removeFromMinistry} className="row sp">
                  {hidden}<input type="hidden" name="ministry" value={m.id} /><input type="hidden" name="member" value={x.member_id} />
                  <span>{p?.name}{p && (p.is_team || p.is_manager || p.is_admin) && <small className="mute"> · also on the media team</small>}{(() => { const more = (mm ?? []).filter((y) => y.member_id === x.member_id && y.ministry_id !== m.id && y.status === "confirmed").map((y) => (ms ?? []).find((z) => z.id === y.ministry_id)?.name).filter(Boolean); return more.length ? <small className="mute"> · also {more.join(", ")}</small> : null; })()} <span className="mute">{p?.email}{p && !p.user_id ? (p.invited_at ? " · invited, hasn’t signed in yet" : " · not invited yet") : ""}</span></span>
                  <span className="row">{p && !p.user_id && <button className="lnk" formAction={A.reinvite} name="tab" value="users">{p.invited_at ? "Send invite again" : "Send invite"}</button>}<button className="lnk">Remove</button></span>
                </form>
              );
            })}
            {(() => {
              const others = (people ?? []).filter((p) => !inIt.some((x) => x.member_id === p.id))
                .sort((a, b) => (a.name || a.email).localeCompare(b.name || b.email));
              return others.length > 0 && (
                <form action={A.addToMinistry} className="row" style={{ alignItems: "end" }}>
                  {hidden}<input type="hidden" name="ministry" value={m.id} />
                  <label style={{ flex: "1 1 220px" }}>Add someone already in {org.name}
                    <select name="member" defaultValue="" required>
                      <option value="" disabled>Choose…</option>
                      {others.map((p) => <option key={p.id} value={p.id}>{p.name || p.email}{p.is_team || p.is_manager || p.is_admin ? " (media team)" : ""}</option>)}
                    </select>
                  </label>
                  <button>Add to {m.name}</button>
                </form>
              );
            })()}
          </section>
        );
      })}
    </div>
  );
}

function Look({ ctx, hidden }: P) {
  const { org } = ctx;
  return (
    <form action={A.saveGeneral} className="g" style={{ maxWidth: 520 }}>
      {hidden}
      {/* Look reuses the General save, so carry the other settings through unchanged. */}
      <input type="hidden" name="name" value={org.name} />
      <input type="hidden" name="mode" value={org.mode} />
      {org.charge && <input type="hidden" name="charge" value="on" />}
      <input type="hidden" name="period" value={org.period} />
      <input type="hidden" name="money_view" value={org.money_view} />
      <input type="hidden" name="jobs" value={org.jobs.join(", ")} />
      {Object.entries(org.features as Record<string, boolean>).filter(([, v]) => v).map(([k]) => <input key={k} type="hidden" name={`f_${k}`} value="on" />)}
      <div className="row" style={{ alignItems: "end" }}>
        <label>Header color<input type="color" name="head_color" defaultValue={org.head_color ?? "#262626"} style={{ width: 90, padding: 4 }} /></label>
        <button name="reset_color" value="1" disabled={!org.head_color}>Default</button>
      </div>
      <small className="mute">{org.head_color ? "Default puts back PlanCreate’s dark gray." : "Using PlanCreate’s default dark gray."}</small>
      <small className="mute">Logo upload comes in the next stage.</small>
      <div><button className="pri">Save</button></div>
    </form>
  );
}

function InviteBar({ hidden, tab, waiting }: P & { tab: string; waiting: number }) {
  if (!waiting) return null;
  return (
    <form action={A.inviteAll} className="note row sp">
      {hidden}<input type="hidden" name="tab" value={tab} />
      <span><b>{waiting} {waiting === 1 ? "person hasn’t" : "people haven’t"}</b> been invited yet.</span>
      <button className="pri">Send {waiting === 1 ? "invitation" : `all ${waiting} invitations`}</button>
    </form>
  );
}
