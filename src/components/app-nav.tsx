"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const links = [
  { href: "/watchlist", label: "Watchlist" },
  { href: "/trades", label: "Trades" },
  { href: "/journal", label: "Journal & Analytics" },
  { href: "/chart", label: "Charts" },
];

export function AppNav() {
  const pathname = usePathname();
  const router = useRouter();

  async function signOut() {
    await createClient().auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="hairline-b bg-paper/90 sticky top-0 z-40 backdrop-blur">
      <nav aria-label="Primary navigation" className="mx-auto max-w-screen-2xl px-4 sm:px-6 min-h-16 flex flex-wrap items-center gap-4">
        <Link href="/watchlist" className="brand-gradient text-xl font-extrabold">Mochex Unified</Link>
        {links.map(({ href, label }) => (
          <Link key={href} href={href} aria-current={pathname.startsWith(href) ? "page" : undefined}
            className={pathname.startsWith(href) ? "font-semibold text-accent" : "text-muted hover:text-text"}>
            {label}
          </Link>
        ))}
        <button type="button" onClick={signOut} className="ml-auto text-sm text-muted hover:text-loss">Sign out</button>
      </nav>
    </header>
  );
}
