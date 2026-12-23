"use client";
import { useEffect } from "react";

// Shown instead of a blank error. The most common cause is a new version going live
// while this page was open, so reloading usually fixes it.
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <main className="narrow">
      <div className="card g">
        <h1>Something went wrong</h1>
        <p>This usually happens when PlanCreate was updated while the page was open. Reload and try again.</p>
        <div className="row">
          <button className="pri" onClick={() => window.location.reload()}>Reload the page</button>
          <button onClick={() => reset()}>Try again</button>
        </div>
        {error.digest && <small className="mute">Error code: {error.digest}</small>}
      </div>
    </main>
  );
}
