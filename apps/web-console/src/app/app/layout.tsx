"use client";

import { Phase2Shell } from "./_components/phase2-shell";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <Phase2Shell>{children}</Phase2Shell>;
}

