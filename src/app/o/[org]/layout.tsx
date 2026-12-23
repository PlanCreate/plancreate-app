import Link from "next/link";
import { loadOrg } from "@/lib/org";
import { Logo } from "@/app/ui";
import { Nav } from "./nav";

export default async function OrgLayout({ children, params }: { children: React.ReactNode; params: Promise<{ org: string }> }) {
  const { org: id } = await params;
  const { org, staff, admin, me, w } = await loadOrg(id);
  const links = [
    { href: `/o/${id}/campaigns`, label: "Campaigns" },
    { href: `/o/${id}/request`, label: "New request" },
    ...(staff ? [{ href: `/o/${id}/work`, label: me.is_manager || me.is_admin ? "Team work" : "My work" }] : []),
    ...(admin ? [{ href: `/o/${id}/setup/general`, label: "Setup" }] : []),
    ...(admin && !org.setup_done ? [{ href: `/o/${id}/begin`, label: "Get started" }] : []),
  ];
  return (
    <>
      <header className="top" style={org.head_color ? { background: org.head_color } : undefined}>
        <div className="in">
          <Link href={`/o/${id}`} style={{ textDecoration: "none" }}><Logo light size={26} /></Link>
          <span className="org">{org.name}</span>
          <Nav links={links} />
          <form action="/auth/signout" method="post" style={{ marginLeft: "auto" }}>
            <button className="lnk" style={{ color: "#fff" }}>Sign out</button>
          </form>
        </div>
      </header>
      <main className="page" data-words={w.ministry}>{children}</main>
    </>
  );
}
