import "./globals.css";

export const metadata = {
  title: "Agency Outbound Web Console v2",
  description: "Thin-shell console for v2 foundation rollout"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
