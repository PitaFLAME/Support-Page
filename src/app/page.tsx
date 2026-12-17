"use client"

import MaxWidthWrapper from '@/components/MaxWidthWrapper';
import StarAnimation from '@/components/Particles/StarCanvas';
import { useState, FormEvent } from "react";
import { CATEGORIES } from './data/constants'

type Status = "idle" | "submitting" | "success" | "error";

const PRIORITIES = [
  { value: "P1", label: "P1 - Everything is broken" },
  { value: "P2", label: "P2 - Pretty important" },
  { value: "P3", label: "P3 - Whenever you get a chance" },
  { value: "P4", label: "P4 - Not urgent, just curious" },
];

const inputClass = "w-full px-4 py-2 rounded-lg bg-slate-800 border border-slate-700 focus:outline-none focus:border-slate-400";

export default function Page() {

  const [status, setStatus] = useState<Status>("idle");
  const [caseNumber, setCaseNumber] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setStatus("submitting");
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form));

    try {
      const res = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Request failed");
      const json = await res.json();
      setCaseNumber(json.caseNumber ?? null);
      setStatus("success");
      form.reset();
    } catch {
      setStatus("error");
    }
  };


  return (
    <main className="bg-gradient-to-br from-slate-950 to-[#03091F] py-[3vh]">

        <StarAnimation />

        <MaxWidthWrapper className='relative flex flex-col justify-start items-center h-full min-h-screen bg-slate-800/85 rounded-t-2xl border-t-[2vh] border-slate-300 text-white'>
          <div className='w-full h-full overflow-y-auto pb-6'>
            <h1 className='font-light text-3xl md:text-5xl mt-[2vh] mb-[1.5vh]'>Submit a Support Ticket</h1>
            <div className='w-full h-[0.5px] bg-slate-300 mb-[1.5vh]' />
            <h2 className='mb-6'>Our team will get back to you as soon as we&apos;re available</h2>

            {status === "success" ? (
              <div role="status" className="rounded-lg border border-slate-500 bg-slate-900/60 p-6">
                <p className="text-xl">Ticket received.</p>
                {caseNumber && <p className="mt-2">Your case number is <strong>{caseNumber}</strong>. A confirmation has been sent to your email.</p>}
                <button type="button" onClick={() => setStatus("idle")}
                        className="mt-4 px-4 py-2 rounded-lg bg-slate-600 hover:bg-slate-500 transition-colors">
                  Submit another ticket
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-2">
                    <label htmlFor="name">Name</label>
                    <input id="name" name="name" type="text" required className={inputClass} placeholder="Your name" />
                  </div>
                  <div className="flex flex-col gap-2">
                    <label htmlFor="email">Email</label>
                    <input id="email" name="email" type="email" required className={inputClass} placeholder="you@example.com" />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-2">
                    <label htmlFor="category">Category</label>
                    <select id="category" name="category" required defaultValue="" className={inputClass}>
                      <option value="" disabled>Select a category</option>
                      {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div className="flex flex-col gap-2">
                    <label htmlFor="priority">Priority</label>
                    <select id="priority" name="priority" required defaultValue="P3" className={inputClass}>
                      {PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                    </select>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <label htmlFor="subject">Subject</label>
                  <input id="subject" name="subject" type="text" required maxLength={120}
                        className={inputClass} placeholder="Short summary of the problem" />
                </div>

                <div className="flex flex-col gap-2">
                  <label htmlFor="description">Description</label>
                  <textarea id="description" name="description" required maxLength={2000}
                            className={`${inputClass} h-40 resize-none`}
                            placeholder="What's happening? What have you tried? Any error messages?" />
                </div>

                {status === "error" && (
                  <p role="alert" className="text-red-400">
                    Something went wrong submitting your ticket. Please try again.
                  </p>
                )}

                <button type="submit" disabled={status === "submitting"}
                        className="self-end px-6 py-3 rounded-lg bg-slate-600 hover:bg-slate-500 transition-colors
                                  disabled:opacity-50 disabled:cursor-not-allowed">
                  {status === "submitting" ? "Submitting..." : "Submit Ticket"}
                </button>
              </form>
            )}
          </div>
        </MaxWidthWrapper>

      </main>
  )
}
