import { createClient } from "@supabase/supabase-js";
import { createHash } from "crypto";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

export const hash = (value: string) => createHash("sha256").update(value).digest("hex");

export function isLoggedIn() {
  const password = process.env.ADMIN_PASSWORD;
  return !!password && cookies().get("admin")?.value === hash(password);
}

export function db() {
  return createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false },
  });
}

export function back(req: NextRequest, notice?: string) {
  const url = new URL("/admin", req.url);
  if (notice) url.searchParams.set("notice", notice);
  return NextResponse.redirect(url, 303);
}