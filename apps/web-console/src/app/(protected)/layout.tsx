import { ApiProvider } from "@/providers/api-provider";
import { ConsoleShell } from "@/components/shell/console-shell";
import { ProtectedBoundary } from "@/components/auth/protected-boundary";

export default function ProtectedLayout({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedBoundary>
      <ApiProvider>
        <ConsoleShell>{children}</ConsoleShell>
      </ApiProvider>
    </ProtectedBoundary>
  );
}

