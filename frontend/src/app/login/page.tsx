"use client";

import dynamic from "next/dynamic";

// Uses localStorage, so render only on the client.
const LoginForm = dynamic(() => import("@/components/LoginForm"), {
  ssr: false,
  loading: () => <div className="min-h-dvh bg-[#0b0f19]" />,
});

export default function LoginPage() {
  return <LoginForm />;
}
