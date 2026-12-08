import { NextResponse } from "next/server";
import { createClient, createAdminClient } from "@/lib/supabase/server";

/**
 * Google OAuth callback (via Supabase).
 * Exchanges the code for a session and stores the Google refresh token
 * (server-side only) so we can write to the user's Google Sheet later,
 * including from the daily/monthly scheduled sync.
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/";

  if (!code) return NextResponse.redirect(`${origin}/login?error=missing_code`);

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.session) {
    return NextResponse.redirect(`${origin}/login?error=auth_failed`);
  }

  const refreshToken = data.session.provider_refresh_token;
  if (refreshToken && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    const admin = createAdminClient();
    await admin.from("google_tokens").upsert({
      user_id: data.session.user.id,
      refresh_token: refreshToken,
      updated_at: new Date().toISOString(),
    });
  }

  return NextResponse.redirect(`${origin}${next}`);
}

