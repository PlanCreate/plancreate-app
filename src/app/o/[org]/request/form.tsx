"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { submitRequest } from "../campaigns/actions";

type Fmt = { id: string; name: string; cost: number; request_days: number; ask: string; section_id: string | null };
type Min = { id: string; name: string; mine: boolean };

const addDays = (d: string, n: number) => { const t = new Date(d + "T12:00:00Z"); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const nice = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });

export function RequestForm({ org, today, ministries, formats, sections, word, showCost }: {
  org: string; today: string; ministries: Min[]; formats: Fmt[]; sections: { id: string; name: string }[]; word: string; showCost: boolean;
}) {
  // Formats grouped under the headings the media team arranged.
  const known = new Set(sections.map((x) => x.id));
  const groups = [
    { id: "", name: "", list: formats.filter((fm) => !fm.section_id || !known.has(fm.section_id)) },
    ...sections.map((x) => ({ id: x.id, name: x.name, list: formats.filter((fm) => fm.section_id === x.id) })),
  ].filter((g) => g.list.length);
  const router = useRouter();
  const [ministry, setMinistry] = useState(ministries.length === 1 ? ministries[0].id : "");
  const [f, setF] = useState({ title: "", event_date: "", where_text: "", audience: "", contact: "", message: "" });
  const [picked, setPicked] = useState<Record<string, { air: string[]; answer: string; next: string }>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  function toggle(id: string, on: boolean) {
    const p = { ...picked };
    if (on) p[id] = { air: f.event_date ? [f.event_date] : [], answer: "", next: "" };
    else delete p[id];
    setPicked(p);
  }
  function addAir(id: string) {
    const p = picked[id];
    if (!p.next) return;
    setPicked({ ...picked, [id]: { ...p, air: [...new Set([...p.air, p.next])].sort(), next: "" } });
  }
  const removeAir = (id: string, d: string) => setPicked({ ...picked, [id]: { ...picked[id], air: picked[id].air.filter((x) => x !== d) } });

  const late = formats.filter((fm) => picked[fm.id]?.air[0] && addDays(picked[fm.id].air[0], -fm.request_days) < today);
  const total = formats.filter((fm) => picked[fm.id]).reduce((a, fm) => a + fm.cost, 0);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    const r = await submitRequest({
      org, ministry, ...f,
      items: Object.entries(picked).map(([format, p]) => ({ format, air_dates: p.air, answer: p.answer })),
    });
    setBusy(false);
    if (r.error) { setErr(r.error); window.scrollTo({ top: 0, behavior: "smooth" }); return; }
    router.push(`/o/${org}/campaigns/${r.id}?new=1`);
  }

  return (
    <form onSubmit={send} className="g" style={{ maxWidth: 820 }}>
      {err && <p className="err" role="alert">{err}</p>}
      <div className="two">
        {ministries.length > 1 ? (
          <label>Requesting for
            <select value={ministry} onChange={(e) => setMinistry(e.target.value)} required>
              <option value="" disabled>Choose a {word}…</option>
              {ministries.map((m) => <option key={m.id} value={m.id}>{m.name}{m.mine ? "" : " (on their behalf)"}</option>)}
            </select>
          </label>
        ) : <p><span className="mute">Requesting for</span><br /><b>{ministries[0].name}</b></p>}
        <label>Campaign or event name<input value={f.title} onChange={set("title")} required placeholder="Easter Egg Hunt" /></label>
        <label>Event date<input type="date" value={f.event_date} onChange={set("event_date")} required /></label>
        <label>Where and when<input value={f.where_text} onChange={set("where_text")} placeholder="Front lawn, 10:00 AM" /></label>
        <label>Who it’s for<input value={f.audience} onChange={set("audience")} placeholder="Families with kids" /></label>
        <label>Contact person<input value={f.contact} onChange={set("contact")} /></label>
      </div>
      <label>What should people know?<textarea rows={3} value={f.message} onChange={set("message")} /></label>

      <fieldset className="set">
        <legend><b>What do you need?</b></legend>
        {groups.map((g) => (
          <div key={g.id || "none"} className="g" style={{ gap: 8 }}>
            {g.name && <h3 style={{ marginTop: 6 }}>{g.name}</h3>}
        {g.list.map((fm) => {
          const p = picked[fm.id];
          const first = p?.air[0];
          const isLate = first && addDays(first, -fm.request_days) < today;
          return (
            <div key={fm.id} className="g" style={{ gap: 8, borderTop: "1px solid var(--line)", paddingTop: 10 }}>
              <label className="chk">
                <input type="checkbox" checked={!!p} onChange={(e) => toggle(fm.id, e.target.checked)} />
                <b>{fm.name}</b>
                <span className="mute">· needs {fm.request_days} days’ notice{showCost ? ` · ${fm.cost} credits` : ""}</span>
              </label>
              {p && (
                <div className="g" style={{ gap: 8, paddingLeft: 28 }}>
                  <div className="row">
                    <span>Air dates:</span>
                    {p.air.length === 0 && <span className="mute">none yet</span>}
                    {p.air.map((d) => (
                      <span key={d} className="row" style={{ gap: 4, background: "var(--tint)", borderRadius: 5, padding: "3px 8px" }}>
                        {nice(d)} <button type="button" className="lnk" aria-label={`Remove ${nice(d)}`} onClick={() => removeAir(fm.id, d)}>×</button>
                      </span>
                    ))}
                  </div>
                  <div className="row">
                    <input type="date" aria-label={`Add an air date for ${fm.name}`} value={p.next} style={{ width: 180 }}
                      onChange={(e) => setPicked({ ...picked, [fm.id]: { ...p, next: e.target.value } })} />
                    <button type="button" onClick={() => addAir(fm.id)}>Add date</button>
                  </div>
                  {isLate && (
                    <p className="hot"><b>Too soon.</b> This needed to be requested by {nice(addDays(first!, -fm.request_days))}. It will go in as a <b>rush request</b> for approval.</p>
                  )}
                  <label>{fm.ask || "What do you need?"}
                    <textarea rows={2} value={p.answer} onChange={(e) => setPicked({ ...picked, [fm.id]: { ...p, answer: e.target.value } })} />
                  </label>
                </div>
              )}
            </div>
          );
        })}
          </div>
        ))}
      </fieldset>

      {late.length > 0 && <p className="err">{late.length === 1 ? "One format is" : `${late.length} formats are`} past the request deadline, so this whole request will wait for approval before design starts.</p>}
      <div className="row">
        <button className="pri" disabled={busy}>{busy ? "Sending…" : late.length ? "Send as a rush request" : "Send request"}</button>
        {showCost && total > 0 && <span className="mute">Total: {total} credits</span>}
      </div>
    </form>
  );
}
