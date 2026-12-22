import { redirect } from "next/navigation";
import { loadOrg } from "@/lib/org";

export default async function OrgHome({ params }: { params: Promise<{ org: string }> }) {
  const { org: id } = await params;
  const { org, admin } = await loadOrg(id);
  redirect(admin && !org.setup_done ? `/o/${id}/begin` : `/o/${id}/campaigns`);
}
