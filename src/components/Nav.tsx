"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LayoutDashboard, List, PieChart, Target, PiggyBank, Settings, Plus, Moon, Sun, LogOut, Wallet } from "lucide-react";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useData } from "./DataProvider";

const LINKS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/transactions", label: "Transactions", icon: List },
  { href: "/reports", label: "Reports", icon: PieChart },
  { href: "/budgets", label: "Budgets", icon: Target },
  { href: "/goals", label: "Goals", icon: PiggyBank },
  { href: "/settings", label: "Settings", icon: Settings },
];

export default function Nav() {
  const path = usePathname();
  const router = useRouter();
  const { openForm } = useData();
  const [dark, setDark] = useState(false);

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("theme", next ? "dark" : "light");
  }

  async function signOut() {
    await createClient().auth.signOut();
    router.replace("/login");
  }

  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden md:flex fixed inset-y-0 left-0 w-60 flex-col border-r border-border bg-card p-4">
        <div className="flex items-center gap-2 px-2 mb-8">
          <div className="h-9 w-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center"><Wallet size={18} /></div>
          <span className="font-bold">Expense Tracker</span>
        </div>
        <button onClick={() => openForm()} className="btn-primary mb-6 py-2.5"><Plus size={18} /> Add transaction</button>
        <nav className="space-y-1 flex-1">
          {LINKS.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm ${
                active(href) ? "bg-emerald-600/10 text-emerald-700 dark:text-emerald-400 font-medium" : "hover:bg-black/5 dark:hover:bg-white/5"
              }`}
            >
              <Icon size={18} /> {label}
            </Link>
          ))}
        </nav>
        <div className="flex gap-2">
          <button onClick={toggleTheme} className="btn-ghost flex-1">{dark ? <Sun size={16} /> : <Moon size={16} />}</button>
          <button onClick={signOut} className="btn-ghost flex-1"><LogOut size={16} /></button>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="md:hidden sticky top-0 z-30 flex items-center justify-between border-b border-border bg-card/90 backdrop-blur px-4 py-3">
        <span className="font-bold">Expense Tracker</span>
        <div className="flex gap-1">
          <button onClick={toggleTheme} className="p-2">{dark ? <Sun size={18} /> : <Moon size={18} />}</button>
          <button onClick={signOut} className="p-2"><LogOut size={18} /></button>
        </div>
      </header>

      {/* Mobile bottom nav */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 grid grid-cols-6 border-t border-border bg-card pb-[env(safe-area-inset-bottom)]">
        {LINKS.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className={`flex flex-col items-center py-2 text-[10px] ${active(href) ? "text-emerald-600" : "text-muted"}`}>
            <Icon size={20} /> {label}
          </Link>
        ))}
      </nav>

      {/* Mobile floating add button */}
      <button
        onClick={() => openForm()}
        aria-label="Add transaction"
        className="md:hidden fixed bottom-20 right-5 z-40 h-14 w-14 rounded-full bg-emerald-600 text-white shadow-lg flex items-center justify-center"
      >
        <Plus size={26} />
      </button>
    </>
  );
}

