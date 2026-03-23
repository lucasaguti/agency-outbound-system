import "./globals.css";
import { SessionProvider } from "@/providers/session-provider";

export const metadata = {
  title: "Agency Outbound Web Console",
  description: "Single consolidated web app for admin, operator, and client surfaces"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <SessionProvider>{children}</SessionProvider>
      </body>
    </html>
  );
}
