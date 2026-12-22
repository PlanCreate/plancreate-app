import Link from "next/link";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { loadOrg, setupSteps } from "@/lib/org";

async function finish(form: FormData) {
  "use server";
  const id = String(form.get("org"));
  const { supabase } = await loadOrg(id);
  await supabase.from("orgs").update({ setup_done: true }).eq("id", id);
  revalidatePath(`/o/${id}`, "layout");
  redirect(`/o/${id}/campaigns`);
}

export default async function Begin({ params }: { params: Promise<{ org: string }> }) {
  const { org: id } = await params;
  const { org, admin } = await loadOrg(id);
  if (!admin) redirect(`/o/${id}/campaigns`);
  const S = await setupSteps(id);
  const done = S.filter((s) => s.done).length;
  const next = S.findIndex((s) => !s.done);
  return (
    <>
      <div className="bar0">
        <h1>Get started</h1>
        <p className="mute" style={{ marginTop: 4 }}>Set up {org.name} one step at a time. {done} of {S.length} done.</p>
      </div>
      <div className="pad g" style={{ maxWidth: 760 }}>
        {S.map((s, i) => (
          <section key={i} className={`step ${i === next ? "next" : ""} ${s.done ? "done" : ""}`}>
            <div className="row sp">
              <h2 style={{ fontSize: 20 }}>
                Step {i + 1}. {s.done ? <><s>{s.title}</s> <span aria-label="done">✓</span></> : s.title}
              </h2>
              {i === next && <b>Next</b>}
            </div>
            <p className="mute">{s.hint}</p>
            <div>
              <Link className={`btn ${i === next ? "pri" : ""}`} href={`/o/${id}/setup/${s.tab}?step=${i + 1}`}>
                {s.done ? "Change this" : i === next ? `Start step ${i + 1}` : "Go to this step"}
              </Link>
            </div>
          </section>
        ))}
        <form action={finish}>
          <input type="hidden" name="org" value={id} />
          <button>I’m done, hide setup</button>
        </form>
      </div>
    </>
  );
}
