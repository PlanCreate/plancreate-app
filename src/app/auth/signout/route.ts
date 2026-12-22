import { NextResponse } from "next/server";
import { db } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const supabase = await db();
  await supabase.auth.signOut();
  return NextResponse.redirect(new URL("/login", request.url), { status: 303 });
}
