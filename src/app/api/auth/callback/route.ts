import { createClient, createAdminClient } from "@/lib/db/client";
import { NextRequest, NextResponse } from "next/server";

function safeRedirectPath(next: string | null): string {
  if (!next) return "/";
  // Must be a relative path starting with / and not //
  if (next.startsWith("/") && !next.startsWith("//")) return next;
  return "/";
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = safeRedirectPath(searchParams.get("next"));

  if (code) {
    const supabase = await createClient();
    const {
      data: { session },
      error,
    } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && session) {
      const admin = createAdminClient();
      const { data: existing } = await admin
        .from("users")
        .select("id")
        .eq("id", session.user.id)
        .single();
      if (!existing) {
        const { error: insertError } = await admin.from("users").insert({
          id: session.user.id,
          email: session.user.email!,
          full_name: session.user.user_metadata?.full_name ?? null,
          roles: ["client"],
        });
        if (insertError) {
          return NextResponse.redirect(`${origin}/auth/error`);
        }
      }
      let destination = next;
      if (next === "/") {
        const { data: profile } = await admin
          .from("users")
          .select("roles")
          .eq("id", session.user.id)
          .single();
        const isStaff = profile?.roles?.some((r: string) =>
          ["owner", "barber"].includes(r),
        );
        if (isStaff) destination = "/admin";
      }
      return NextResponse.redirect(`${origin}${destination}`);
    }
  }
  return NextResponse.redirect(`${origin}/auth/error`);
}
