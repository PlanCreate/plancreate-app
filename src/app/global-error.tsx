"use client";

export default function GlobalError() {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", padding: 32 }}>
        <h1>Something went wrong</h1>
        <p>PlanCreate may have been updated while this page was open.</p>
        <button onClick={() => window.location.reload()} style={{ padding: "10px 16px", fontSize: 16 }}>Reload the page</button>
      </body>
    </html>
  );
}
