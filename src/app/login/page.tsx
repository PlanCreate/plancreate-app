"use client";
import { useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import { Logo } from "@/app/ui";

export default function Login() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [msg, setMsg] = useState("");

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    );
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) {
      setState("error");
      setMsg(error.message);
    } else setState("sent");
  }

  return (
    <main className="narrow">
      <div className="card g">
        <Logo />
        <h1>Sign in</h1>
        {state === "sent" ? (
          <p>Check your email. We sent a sign-in link to <b>{email}</b>. Open it on this device.</p>
        ) : (
          <form onSubmit={send} className="g">
            <label>
              Email
              <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            <button className="pri" disabled={state === "sending"}>
              {state === "sending" ? "Sending…" : "Email me a sign-in link"}
            </button>
            {state === "error" && <p className="hot">{msg}</p>}
            <small className="mute">No password needed. If you were invited, use the email address the invite went to.</small>
          </form>
        )}
      </div>
    </main>
  );
}
