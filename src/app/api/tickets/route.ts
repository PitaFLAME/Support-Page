import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { CATEGORIES } from "../../data/constants";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PRIORITIES = ["P1", "P2", "P3", "P4"];

const clean = (value: unknown, max: number) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

const hits = new Map<string, number[]>();
const WINDOW_MS = 10 * 60 * 1000;
const MAX_HITS = 5;

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > MAX_HITS;
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
  if (rateLimited(ip)) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const name = clean(body.name, 80);
  const email = clean(body.email, 200);
  const category = clean(body.category, 50);
  const priority = clean(body.priority, 2);
  const subject = clean(body.subject, 120).replace(/[\r\n]+/g, " ");
  const description = clean(body.description, 2000);

  if (!name || !email || !subject || !description ||
      !CATEGORIES.includes(category) || !PRIORITIES.includes(priority)) {
    return NextResponse.json({ error: "Invalid ticket data" }, { status: 400 });
  }

  let caseNumber: string;
  try {
    const res = await fetch(`${process.env.API_URL}/tickets/newticket`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Api-Key": process.env.API_KEY ?? "" },
      body: JSON.stringify({ name, to: email, subject, details: description }),
    });
    if (!res.ok) throw new Error(`API returned ${res.status}`);
    ({ caseNumber } = await res.json());
  } catch (err) {
    console.error("Could not create ticket:", err);
    return NextResponse.json({ error: "Could not create ticket" }, { status: 502 });
  }

  try {
    const supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
      auth: { persistSession: false },
    });
    const { error } = await supabase.from("tickets").insert({
      case_number: caseNumber, name, email, category, priority, subject, description,
    });
    if (error) throw error;
  } catch (err) {
    console.error(`Could not save ticket ${caseNumber}:`, err);
  }

  return NextResponse.json({ ok: true, caseNumber });
}