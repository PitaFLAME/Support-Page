import Shell from "./shell";
import { db, isLoggedIn } from "./lib";

export const dynamic = "force-dynamic";

const NOTICES: Record<string, string> = {
  "wrong-password": "Wrong password.",
  sent: "Reply sent.",
  closed: "Ticket closed.",
  failed: "That didn't work. Check the Vercel logs.",
};

const button = "px-4 py-2 rounded-lg bg-slate-600 hover:bg-slate-500 transition-colors";
const field = "w-full px-4 py-2 rounded-lg bg-slate-800 border border-slate-700";

export default async function AdminPage({ searchParams }: { searchParams: { notice?: string } }) {
  const notice = NOTICES[searchParams.notice ?? ""];

  if (!isLoggedIn()) {
    return (
      <Shell>
        <form action="/admin/login" method="post" className="mx-auto max-w-sm flex flex-col gap-4 text-white">
          <label htmlFor="password">Admin password</label>
          <input id="password" name="password" type="password" required className={field} />
          <button className={button}>Log in</button>
          {notice && <p role="alert">{notice}</p>}
        </form>
      </Shell>
    );
  }

  const { data: tickets, error } = await db()
    .from("tickets")
    .select("*")
    .eq("status", "open")
    .order("created_at", { ascending: false });

  return (
    <Shell>
      <div className="mx-auto max-w-3xl flex flex-col gap-4 text-white">
        <h1 className="text-3xl font-light">Open tickets</h1>
        {notice && <p role="status">{notice}</p>}
        {error && <p className="text-red-400">Couldn&apos;t load tickets: {error.message}</p>}
        {tickets?.length === 0 && <p>No open tickets.</p>}
        {tickets?.map((t) => (
          <article key={t.case_number} className="rounded-lg border border-slate-700 bg-slate-900/85 p-4 flex flex-col gap-3">
            <h2 className="text-xl">{t.case_number} - {t.subject}</h2>
            <p className="text-sm text-slate-400">
              {t.name} ({t.email}) | {t.category} | {t.priority} |{" "}
              {new Date(t.created_at).toLocaleString("en-US", { timeZone: "America/Chicago" })}
            </p>
            <p className="whitespace-pre-wrap">{t.description}</p>

            <form action="/admin/reply" method="post" className="flex flex-col gap-2">
              <input type="hidden" name="caseNumber" value={t.case_number} />
              <textarea name="message" required maxLength={5000} aria-label={`Reply to ${t.case_number}`}
                        placeholder="Write a reply" className={`${field} h-28`} />
              <button className={`${button} self-end`}>Send reply</button>
            </form>

            <form action="/admin/close" method="post">
              <input type="hidden" name="caseNumber" value={t.case_number} />
              <button className="text-sm text-slate-400 underline hover:text-white">Close ticket</button>
            </form>
          </article>
        ))}
      </div>
    </Shell>
  );
}