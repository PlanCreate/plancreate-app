import { loadOrg } from "@/lib/org";

// Stage 2 builds requests, campaigns, deadlines and the calendar here.
export default async function Campaigns({ params }: { params: Promise<{ org: string }> }) {
  const { org: id } = await params;
  const { org } = await loadOrg(id);
  return (
    <>
      <div className="bar0"><h1>Campaigns</h1></div>
      <div className="pad"><p className="mute">Requests and campaigns for {org.name} arrive in the next stage of the build.</p></div>
    </>
  );
}
