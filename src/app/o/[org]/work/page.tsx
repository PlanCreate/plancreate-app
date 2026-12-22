import { loadOrg } from "@/lib/org";

export default async function Work({ params }: { params: Promise<{ org: string }> }) {
  const { org: id } = await params;
  await loadOrg(id);
  return (
    <>
      <div className="bar0"><h1>My work</h1></div>
      <div className="pad"><p className="mute">Each person’s list of deadlines arrives with campaigns in the next stage.</p></div>
    </>
  );
}
