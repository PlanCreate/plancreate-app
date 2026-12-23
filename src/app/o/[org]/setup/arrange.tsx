"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveOrder } from "./actions";

type Group = { id: string | null; name: string; formats: { id: string; name: string }[] };
type Drag = { kind: "format"; id: string } | { kind: "section"; id: string } | null;

// Drag formats up and down, or under another heading. Headings can be dragged too.
// The arrow buttons do the same for keyboard users.
export function Arrange({ org, initial }: { org: string; initial: Group[] }) {
  const router = useRouter();
  const [groups, setGroups] = useState(initial);
  const [drag, setDrag] = useState<Drag>(null);
  const [over, setOver] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();

  function commit(next: Group[]) {
    setGroups(next);
    setMsg("Saving…");
    start(async () => {
      const r = await saveOrder(org, next.filter((g) => g.id).map((g) => g.id!), next.flatMap((g) => g.formats.map((f) => ({ id: f.id, section: g.id }))));
      setMsg(r.error ? `Didn’t save: ${r.error}` : "Saved.");
      router.refresh();
    });
  }
  const clone = () => groups.map((g) => ({ ...g, formats: [...g.formats] }));

  // Put a dragged format before `beforeId` in group `gi` (or at the end when beforeId is null).
  function placeFormat(fid: string, gi: number, beforeId: string | null) {
    const next = clone();
    let item: { id: string; name: string } | undefined;
    for (const g of next) { const i = g.formats.findIndex((f) => f.id === fid); if (i >= 0) item = g.formats.splice(i, 1)[0]; }
    if (!item) return;
    const list = next[gi].formats;
    const at = beforeId ? list.findIndex((f) => f.id === beforeId) : -1;
    list.splice(at < 0 ? list.length : at, 0, item);
    commit(next);
  }
  function placeSection(sid: string, beforeId: string | null) {
    const next = clone();
    const i = next.findIndex((g) => g.id === sid);
    const [g] = next.splice(i, 1);
    const at = beforeId ? next.findIndex((x) => x.id === beforeId) : -1;
    next.splice(at < 0 ? next.length : at, 0, g);
    commit(next);
  }
  // Keyboard: move one step; at the edge of a heading, cross into the next one.
  function stepFormat(gi: number, fi: number, dir: -1 | 1) {
    const next = clone();
    const [item] = next[gi].formats.splice(fi, 1);
    if (dir === -1) {
      if (fi > 0) next[gi].formats.splice(fi - 1, 0, item);
      else if (gi > 0) next[gi - 1].formats.push(item);
      else next[gi].formats.unshift(item);
    } else {
      if (fi < next[gi].formats.length) next[gi].formats.splice(fi + 1, 0, item);
      else if (gi < next.length - 1) next[gi + 1].formats.unshift(item);
      else next[gi].formats.push(item);
    }
    commit(next);
  }
  function stepSection(gi: number, dir: -1 | 1) {
    const next = clone();
    const j = gi + dir;
    if (j < 0 || j >= next.length || !next[j].id) return;
    [next[gi], next[j]] = [next[j], next[gi]];
    commit(next);
  }

  const lastFormatOverall = groups.flatMap((g) => g.formats).at(-1)?.id;
  return (
    <section className="set" aria-labelledby="arr">
      <div className="row sp">
        <h3 id="arr">Order and headings</h3>
        <small className="mute" role="status" aria-live="polite">{pending ? "Saving…" : msg}</small>
      </div>
      <small className="mute">Drag a format by its handle to move it, including under another heading. This is the order people see on the request form.</small>
      {groups.map((g, gi) => (
        <div key={g.id ?? "none"}
          onDragOver={(e) => { if (drag) { e.preventDefault(); setOver(`g:${g.id}`); } }}
          onDragLeave={() => setOver(null)}
          onDrop={(e) => {
            e.preventDefault(); setOver(null);
            if (drag?.kind === "format") placeFormat(drag.id, gi, null);
            if (drag?.kind === "section" && g.id && drag.id !== g.id) placeSection(drag.id, g.id);
            setDrag(null);
          }}
          style={{ border: "1px dashed", borderColor: over === `g:${g.id}` ? "var(--head)" : "transparent", borderRadius: 6, padding: 4 }}>
          <div className="row sp" style={{ padding: "4px 2px" }}
            draggable={!!g.id} onDragStart={() => g.id && setDrag({ kind: "section", id: g.id })} onDragEnd={() => setDrag(null)}>
            <b style={{ fontSize: 16 }}>{g.id && <span aria-hidden="true" style={{ cursor: "grab", marginRight: 6 }}>⠿</span>}{g.name}</b>
            {g.id && (
              <span className="row" style={{ gap: 4 }}>
                <button type="button" className="lnk" aria-label={`Move heading ${g.name} up`} disabled={gi === 0 || !groups[gi - 1].id} onClick={() => stepSection(gi, -1)}>↑</button>
                <button type="button" className="lnk" aria-label={`Move heading ${g.name} down`} disabled={gi === groups.length - 1} onClick={() => stepSection(gi, 1)}>↓</button>
              </span>
            )}
          </div>
          {g.formats.length === 0 && <small className="mute" style={{ paddingLeft: 24 }}>Drag formats here.</small>}
          {g.formats.map((f, fi) => (
            <div key={f.id} draggable
              onDragStart={(e) => { e.stopPropagation(); setDrag({ kind: "format", id: f.id }); }}
              onDragEnd={() => setDrag(null)}
              onDragOver={(e) => { if (drag?.kind === "format") { e.preventDefault(); e.stopPropagation(); setOver(`f:${f.id}`); } }}
              onDrop={(e) => { e.preventDefault(); e.stopPropagation(); setOver(null); if (drag?.kind === "format" && drag.id !== f.id) placeFormat(drag.id, gi, f.id); setDrag(null); }}
              className="row sp"
              style={{ background: "#fff", border: "1px solid var(--line)", borderTop: over === `f:${f.id}` ? "3px solid var(--head)" : "1px solid var(--line)", borderRadius: 5, padding: "6px 10px", margin: "4px 0 4px 18px", opacity: drag?.kind === "format" && drag.id === f.id ? 0.4 : 1 }}>
              <span><span aria-hidden="true" style={{ cursor: "grab", marginRight: 8, color: "var(--mute)" }}>⠿</span>{f.name}</span>
              <span className="row" style={{ gap: 4 }}>
                <button type="button" className="lnk" aria-label={`Move ${f.name} up`} disabled={gi === 0 && fi === 0} onClick={() => stepFormat(gi, fi, -1)}>↑</button>
                <button type="button" className="lnk" aria-label={`Move ${f.name} down`} disabled={f.id === lastFormatOverall} onClick={() => stepFormat(gi, fi, 1)}>↓</button>
              </span>
            </div>
          ))}
        </div>
      ))}
    </section>
  );
}
