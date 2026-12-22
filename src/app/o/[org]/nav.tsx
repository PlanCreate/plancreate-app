"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function Nav({ links }: { links: { href: string; label: string }[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Main">
      {links.map((l) => {
        const base = l.href.replace(/\/general$/, "");
        return (
          <Link key={l.href} href={l.href} aria-current={path.startsWith(base) ? "page" : undefined}>
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
