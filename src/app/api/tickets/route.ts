import { NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { promises as fs } from "fs";
import path from "path";
import { CATEGORIES } from '../../data/constants'

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ASSIGN_DELAY_MS = 2 * 60 * 1000;

const PRIORITY_LABELS: Record<string, string> = {
  P1: "P1 - Everything is broken",
  P2: "P2 - Pretty important",
  P3: "P3 - Whenever you get a chance",
  P4: "P4 - Not urgent, just curious",
};

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT ?? 587),
  secure: process.env.SMTP_SECURE === "true",
  auth: process.env.SMTP_USER
    ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
    : undefined,
});

type StoredTicket = {
  caseNumber: string;
  name: string;
  email: string;
  subject: string;
  createdAt: string;
};

type Store = {
  lastCaseNumber: number;
  openTickets: StoredTicket[];
};

const STORE_PATH =
  process.env.TICKETS_PATH ?? path.join(process.cwd(), "data", "tickets.json");

const STARTING_CASE_NUMBER = 3021993;

const formatCaseNumber = (n: number) => String(n).padStart(8, "0");

async function readStore(): Promise<Store> {
  try {
    const raw = await fs.readFile(STORE_PATH, "utf8");
    const parsed = JSON.parse(raw);
    if (typeof parsed.lastCaseNumber !== "number" || !Array.isArray(parsed.openTickets)) {
      throw new Error("Ticket file has an unexpected shape");
    }
    return parsed as Store;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") {
      return { lastCaseNumber: STARTING_CASE_NUMBER, openTickets: [] };
    }
    throw err;
  }
}

async function writeStore(store: Store) {
  await fs.mkdir(path.dirname(STORE_PATH), { recursive: true });
  const tmp = `${STORE_PATH}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(store, null, 2));
  await fs.rename(tmp, STORE_PATH);
}

let storeQueue: Promise<unknown> = Promise.resolve();

function createTicket(ticket: Ticket): Promise<string> {
  const run = storeQueue.then(async () => {
    const store = await readStore();
    const next = store.lastCaseNumber + 1;
    const caseNumber = formatCaseNumber(next);

    store.lastCaseNumber = next;
    store.openTickets.push({
      caseNumber,
      name: ticket.name,
      email: ticket.email,
      subject: ticket.subject,
      createdAt: new Date().toISOString(),
    });

    await writeStore(store);
    return caseNumber;
  });
  storeQueue = run.catch(() => {});
  return run;
}


type Ticket = {
  name: string;
  email: string;
  category: string;
  priority: string;
  subject: string;
  description: string;
};

const clean = (value: unknown, max: number) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

function parseTicket(body: Record<string, unknown>): Ticket | null {
  const name = clean(body.name, 100);
  const email = clean(body.email, 200);
  const category = clean(body.category, 50);
  const priority = clean(body.priority, 2);
  const subject = clean(body.subject, 120).replace(/[\r\n]+/g, " ");
  const description = clean(body.description, 4000);

  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  if (!name || !emailOk || !subject || !description) return null;
  if (!CATEGORIES.includes(category) || !(priority in PRIORITY_LABELS)) return null;

  return { name, email, category, priority, subject, description };
}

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


  // Honeypot
  if (typeof body.website === "string" && body.website !== "") {
    return NextResponse.json({ ok: true });
  }

  const ticket = parseTicket(body as Record<string, unknown>);
  if (!ticket) {
    return NextResponse.json({ error: "Invalid ticket data" }, { status: 400 });
  }

  const from = process.env.MAIL_FROM ?? process.env.SMTP_USER;
  const adminTo = process.env.ADMIN_EMAIL;
  if (!from || !adminTo) {
    console.error("MAIL_FROM/SMTP_USER or ADMIN_EMAIL is not set");
    return NextResponse.json({ error: "Server misconfigured" }, { status: 500 });
  }

  let caseNumber: string;
  try {
    caseNumber = await createTicket(ticket);
  } catch (err) {
    console.error("Could not save ticket:", err);
    return NextResponse.json({ error: "Could not create ticket" }, { status: 500 });
  }

  const details = [
    `Case number: ${caseNumber}`,
    `Category: ${ticket.category}`,
    `Priority: ${PRIORITY_LABELS[ticket.priority]}`,
    `Subject: ${ticket.subject}`,
    "",
    "Description:",
    ticket.description,
  ].join("\n");

  const [adminResult, userResult] = await Promise.allSettled([
    transporter.sendMail({
      from,
      to: adminTo,
      replyTo: ticket.email,
      subject: `[${caseNumber}] ${ticket.priority} - ${ticket.subject}`,
      text: `New ticket from ${ticket.name} <${ticket.email}>\n\n${details}`,
    }),
    transporter.sendMail({
      from,
      to: ticket.email,
      subject: `Ticket ${caseNumber} received: ${ticket.subject}`,
      text: `Hi ${ticket.name},\n\nYour ticket has been received.\n\n${details}`,
    }),
  ]);

  if (adminResult.status === "rejected") {
    console.error(`Admin email failed for ${caseNumber}:`, adminResult.reason);
  }
  if (userResult.status === "rejected") {
    console.error(`Confirmation email failed for ${caseNumber}:`, userResult.reason);
  }


  setTimeout(() => {
    transporter
      .sendMail({
        from,
        to: ticket.email,
        subject: `[${caseNumber}] has been assigned`,
        text: `${ticket.name},\n\nYour ticket ${caseNumber} (${ticket.subject}) has been assigned to Pita.\n\nThey'll be in touch.`,
      })
      .catch((err) =>
        console.error(`Assignment email failed for ${caseNumber}:`, err)
      );
  }, ASSIGN_DELAY_MS);

  return NextResponse.json({ ok: true });
}

