import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PlanCreate",
  description: "Media requests and workload for church teams. Created to create.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
