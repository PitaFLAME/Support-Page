import { NextRequest } from "next/server";
import { back, hash } from "../lib";

export async function POST(req: NextRequest) {
  const password = process.env.ADMIN_PASSWORD;
  const data = await req.formData();
  if (!password || data.get("password") !== password) return back(req, "wrong-password");

  const res = back(req);
  res.cookies.set("admin", hash(password), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: 60 * 60 * 8,
  });
  return res;
}