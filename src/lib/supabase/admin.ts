import "server-only";
import { createClient } from "@supabase/supabase-js";

// Sends the invitation email. Uses the secret key, so it only ever runs on the server.
// Returns "sent", "existing" (they already have a login: they just sign in), or "off" (no secret key set).
export async function sendInvite(email: string, orgName: string, siteUrl: string): Promise<"sent" | "existing" | "off" | "failed"> {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) return "off";
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await admin.auth.admin.inviteUserByEmail(email, {
    redirectTo: `${siteUrl}/auth/callback`,
    data: { org_name: orgName },
  });
  if (!error) return "sent";
  if (/already|registered|exists/i.test(error.message)) {
    // They already have a PlanCreate login (maybe from another account): send a sign-in link instead.
    const { error: e2 } = await admin.auth.signInWithOtp({ email, options: { emailRedirectTo: `${siteUrl}/auth/callback`, shouldCreateUser: false } });
    return e2 ? "existing" : "sent";
  }
  return "failed";
}
