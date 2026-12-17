"use client";

import StarAnimation from "@/components/Particles/StarCanvas";

export default function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-950 to-[#03091F] text-white p-8">
      <StarAnimation />
      <div className="relative">{children}</div>
    </main>
  );
}