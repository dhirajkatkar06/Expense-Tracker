"use client";

import { createClient } from "@/lib/supabase/client";
import { Wallet, Sheet, PieChart, ShieldCheck } from "lucide-react";
import { useState } from "react";

export default function LoginPage() {
  const [loading, setLoading] = useState(false);

  async function signIn() {
    setLoading(true);
    const supabase = createClient();
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        // drive.file = app can only touch sheets it created (non-sensitive scope)
        scopes: "https://www.googleapis.com/auth/drive.file",
        queryParams: { access_type: "offline", prompt: "consent" },
      },
    });
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-6 bg-gradient-to-br from-emerald-50 to-sky-50 dark:from-zinc-950 dark:to-zinc-900">
      <div className="w-full max-w-md card p-8 text-center">
        <div className="mx-auto mb-4 h-14 w-14 rounded-2xl bg-emerald-600 text-white flex items-center justify-center">
          <Wallet size={28} />
        </div>
        <h1 className="text-2xl font-bold">Expense Tracker</h1>
        <p className="mt-2 text-sm text-muted">
          Track every rupee. Get your daily or monthly data in your own Google Sheet.
        </p>

        <ul className="mt-6 space-y-3 text-left text-sm">
          <li className="flex gap-3"><PieChart size={18} className="text-emerald-600" /> Budgets, charts & reports</li>
          <li className="flex gap-3"><Sheet size={18} className="text-emerald-600" /> Auto-sync to Google Sheets</li>
          <li className="flex gap-3"><ShieldCheck size={18} className="text-emerald-600" /> Your data stays private to you</li>
        </ul>

        <button onClick={signIn} disabled={loading} className="btn-primary w-full mt-8 py-3">
          {loading ? "Redirecting…" : "Continue with Google"}
        </button>
        <p className="mt-4 text-xs text-muted">
          We only access spreadsheets this app creates for you.
        </p>
      </div>
    </main>
  );
}

