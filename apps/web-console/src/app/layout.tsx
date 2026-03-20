import "./globals.css";
import { SessionProvider } from "@/components/providers/session-provider";
import { ConsoleShell } from "@/components/shell/console-shell";

export const metadata = {
  title: "Agency Outbound Web Console",
  description: "Single consolidated web app for admin, operator, and client surfaces"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <SessionProvider>
          <ConsoleShell>{children}</ConsoleShell>
        </SessionProvider>
      </body>
    </html>
  );
}
