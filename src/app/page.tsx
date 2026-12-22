import { redirect } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/supabase/server";
import { Logo } from "@/app/ui";

// After sign-in: link any invites, then go to your account (or start one).
export default async function Home() {
  const supabase = await db();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");
  await supabase.rpc("claim_invites" as never);
  const { data: mine } = await supabase
    .from("members")
    .select("org_id, orgs(name)")
    .eq("user_id", auth.user.id);
  const orgs = (mine ?? []).map((m) => ({ id: m.org_id, name: (m.orgs as { name: string } | null)?.name ?? "" }));
  if (orgs.length === 1) redirect(`/o/${orgs[0].id}`);
  if (orgs.length === 0) redirect("/start");
  return (
    <main className="narrow">
      <div className="card g">
        <Logo />
        <h1>Choose an account</h1>
        {orgs.map((o) => (
          <Link key={o.id} className="btn" href={`/o/${o.id}`}>
            {o.name}
          </Link>
        ))}
        <Link href="/start" className="mute">Start another account</Link>
      </div>
    </main>
  );
}
