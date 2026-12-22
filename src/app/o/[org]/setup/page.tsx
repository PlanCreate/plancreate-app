import { redirect } from "next/navigation";

export default async function SetupHome({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  redirect(`/o/${org}/setup/general`);
}
