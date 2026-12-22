import { redirect } from "next/navigation";
import { db } from "@/lib/supabase/server";
import { Logo } from "@/app/ui";

async function create(form: FormData) {
  "use server";
  const name = String(form.get("name") || "").trim();
  const mode = form.get("mode") === "business" ? "business" : "church";
  if (!name) redirect("/start?e=name");
  const supabase = await db();
  const { data, error } = await supabase.rpc("create_org", { org_name: name, org_mode: mode });
  if (error || !data) redirect("/start?e=fail");
  redirect(`/o/${data}/begin`);
}

export default async function Start({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  const { e } = await searchParams;
  return (
    <main className="narrow">
      <form action={create} className="card g">
        <Logo />
        <h1>Start your account</h1>
        <p className="mute">You’ll be its first admin. A 30-day free trial starts today.</p>
        {e === "name" && <p className="err">Type your organization’s name.</p>}
        {e === "fail" && <p className="err">That didn’t save. Try again.</p>}
        <label>
          Organization name
          <input name="name" required placeholder="City Lights Church" />
        </label>
        <fieldset className="g" style={{ border: 0, padding: 0, margin: 0, gap: 8 }}>
          <legend style={{ fontWeight: 500, marginBottom: 6 }}>Used for</legend>
          <label className="chk"><input type="radio" name="mode" value="church" defaultChecked /> A church: ministries make requests</label>
          <label className="chk"><input type="radio" name="mode" value="business" /> A creative studio: clients make requests</label>
        </fieldset>
        <button className="pri">Create account</button>
      </form>
    </main>
  );
}
