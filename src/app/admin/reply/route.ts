import { NextRequest } from "next/server";
import { back, db, isLoggedIn } from "../lib";

export async function POST(req: NextRequest) {
  if (!isLoggedIn()) return back(req);

  const data = await req.formData();
  const caseNumber = String(data.get("caseNumber") ?? "");
  const message = String(data.get("message") ?? "").trim();
  if (!message) return back(req, "failed");

  // Look the recipient up here rather than trusting the form.
  const { data: ticket } = await db()
    .from("tickets")
    .select("name, email")
    .eq("case_number", caseNumber)
    .single();
  if (!ticket) return back(req, "failed");

  try {
    const res = await fetch(`${process.env.API_URL}/tickets/message`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Api-Key": process.env.API_KEY ?? "" },
      body: JSON.stringify({ to: ticket.email, name: ticket.name, caseNumber, message }),
    });
    if (!res.ok) throw new Error(`API returned ${res.status}`);
  } catch (err) {
    console.error(`Reply failed for ${caseNumber}:`, err);
    return back(req, "failed");
  }

  return back(req, "sent");
}