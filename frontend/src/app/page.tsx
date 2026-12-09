"use client";

import dynamic from "next/dynamic";

// The timer reads localStorage, so render it only on the client to avoid hydration mismatches.
const TimerApp = dynamic(() => import("@/components/TimerApp"), {
  ssr: false,
  loading: () => <div className="min-h-dvh bg-[#0b0f19]" />,
});

export default function Home() {
  return <TimerApp />;
}
