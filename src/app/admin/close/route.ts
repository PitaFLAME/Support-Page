import { NextRequest } from "next/server";
import { back, db, isLoggedIn } from "../lib";

export async function POST(req: NextRequest) {
  if (!isLoggedIn()) return back(req);

  const data = await req.formData();
  const caseNumber = String(data.get("caseNumber") ?? "");

  const { error } = await db()
    .from("tickets")
    .update({ status: "survey" })
    .eq("case_number", caseNumber);

  if (error) console.error(`Could not close ${caseNumber}:`, error);
  return back(req, error ? "failed" : "closed");
}