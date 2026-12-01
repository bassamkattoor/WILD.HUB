"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Profile } from "@/lib/types";

const ADMIN_NAV: [string, string, string][] = [
  ["/", "Overview", "Home"], ["/leads", "Leads", "Leads"], ["/budgets", "Budgets", "Budgets"], ["/events", "Events", "Events"],
  ["/crew", "Crew", "Crew"], ["/users", "Users", "Users"],
];
const CREW_NAV: [string, string, string][] = [["/", "My work", "Home"], ["/jobs", "Jobs", "Jobs"], ["/pay", "My pay", "Pay"], ["/tasks", "My tasks", "Tasks"]];
const LIVE_TABLES = ["events", "budget_lines", "enquiries", "tasks", "crew_jobs", "money", "stock_moves"];

export default function Shell({ me, badges, children }: { me: Profile; badges?: Record<string, number>; children: React.ReactNode }) {
  const path = usePathname(); const router = useRouter();
  const nav = me.role === "admin" ? ADMIN_NAV : CREW_NAV;
  const [theme, setTheme] = useState<string | null>(null);
  const [more, setMore] = useState(false);

  useEffect(() => { try { const t = localStorage.getItem("wildTheme"); if (t) { document.documentElement.dataset.theme = t; setTheme(t); } } catch {} }, []);
  const cur = () => document.documentElement.dataset.theme || (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
  const toggle = () => { const n = cur() === "dark" ? "light" : "dark"; document.documentElement.dataset.theme = n; setTheme(n); try { localStorage.setItem("wildTheme", n); } catch {} };

  // Live updates: refresh the page data when someone else changes something.
  useEffect(() => {
    const sb = createClient(); let t: ReturnType<typeof setTimeout> | undefined;
    const ch = sb.channel("hub-live");
    LIVE_TABLES.forEach((table) => ch.on("postgres_changes", { event: "*", schema: "public", table }, () => { clearTimeout(t); t = setTimeout(() => router.refresh(), 400); }));
    ch.subscribe();
    return () => { clearTimeout(t); sb.removeChannel(ch); };
  }, [router]);

  async function signOut() { await createClient().auth.signOut(); router.replace("/login"); router.refresh(); }
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  const badge = (href: string) => badges && badges[href] ? <span className="badge">{badges[href]}</span> : null;
  const tab = nav.slice(0, 4);

  return (
    <>
      <div className="app">
        <aside className="side">
          <div className="brand logo-swap" style={{ alignItems: "flex-start" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="logo-d" src="/logo-dark-bg.webp" alt="WILD Productions" style={{ margin: 0 }} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="logo-l" src="/logo-light-bg.webp" alt="WILD Productions" style={{ margin: 0 }} />
            <small>Production hub</small>
          </div>
          <nav className="nav">{nav.map(([href, label]) => <Link key={href} href={href} aria-current={active(href) ? "page" : undefined}>{label} {badge(href)}</Link>)}</nav>
          <div className="conn">
            <div className="who">{me.full_name} · {me.role === "admin" ? "Admin" : "Crew"}</div>
            <span><span className="live" />Live</span>
            <div className="sidebtns"><button className="themebtn" type="button" onClick={toggle}>{theme === "light" ? "Dark mode" : "Light mode"}</button><button className="themebtn" type="button" onClick={signOut}>Sign out</button></div>
          </div>
        </aside>
        <main id="main">{children}</main>
      </div>
      <nav className="tabbar">
        {tab.map(([href, , short]) => <Link key={href} href={href} aria-current={active(href) ? "page" : undefined}>{short} {badge(href)}</Link>)}
        <a href="#" onClick={(e) => { e.preventDefault(); setMore(true); }}>More</a>
      </nav>
      {more && (
        <div className="modal-back" onClick={() => setMore(false)}>
          <div className="modal small" onClick={(e) => e.stopPropagation()}>
            <div className="form"><h2>Menu</h2>
              <div className="moregrid">{nav.slice(4).map(([href, label]) => <Link key={href} className="qa" href={href} onClick={() => setMore(false)}><b>{label}</b></Link>)}</div>
              <div className="actions"><button className="themebtn" type="button" onClick={toggle}>Switch theme</button><button className="themebtn" type="button" onClick={signOut}>Sign out</button><span className="sp" /><button className="btn ghost" type="button" onClick={() => setMore(false)}>Close</button></div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
